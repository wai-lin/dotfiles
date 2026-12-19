#!/usr/bin/env bun
// usage: bun bench.ts [--models a,b] [--all] [--max-out 0.7] [--parallel 2] [--timeout 480] [--write] [--list]
//
// Benchmarks OpenCode Go models on a small coding task (../bench/task) and keeps ../rotation.json,
// the worker round robin dispatch.ts reads, up to date.
//   default    every model `opencode models` lists under opencode-go/ that is free or costs at most
//              --max-out $ per 1M output tokens (prices from models.dev; unknown price = test it)
//   --models   only these (names with or without the opencode-go/ prefix)
//   --all      ignore the price cap
//   --list     print the candidates and their prices, run nothing
//   --write    update rotation.json: passing models go in, failing or vanished ones go out,
//              a model that hit a quota or error keeps its previous entry (new ones join as untested)
// The hidden edge-case tests (../bench/hidden) are copied in only after the model finishes.
import { $ } from "bun";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const BENCH = join(import.meta.dir, "../bench");
const ROTATION = join(import.meta.dir, "../rotation.json");
const PROMPT = "Read SPEC.md and do what it says.";
const HIDDEN_PASS = 13; // of 15: good enough to join the rotation

const args = process.argv.slice(2);
const opt = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const has = (n: string) => args.includes(n);
const maxOut = Number(opt("--max-out") ?? 0.7);
const parallel = Number(opt("--parallel") ?? 2);
const timeoutS = Number(opt("--timeout") ?? 480);

type Price = { in: number; out: number } | null;
type Result = { model: string; free: boolean; price: Price; status: string; secs: number; visible: string; hidden: number; tested: string };

// What OpenCode offers now, and what models.dev says it costs.
const listed = (await $`opencode models`.nothrow().quiet().text())
  .split("\n").map((l) => l.trim()).filter((l) => l.startsWith("opencode-go/"));
if (!listed.length) throw new Error("opencode models lists no opencode-go/ models: run `opencode auth login`?");
const dev = await fetch("https://models.dev/api.json").then((r) => r.json()).catch(() => ({}));
const devModels: Record<string, { cost?: { input: number; output: number } }> = dev["opencode-go"]?.models ?? {};
const priceOf = (m: string): Price => {
  const c = devModels[m.replace("opencode-go/", "")]?.cost;
  return c ? { in: c.input, out: c.output } : null;
};
const isFree = (m: string, p: Price) => (p ? p.in === 0 && p.out === 0 : /free|contributor/.test(m));

const wanted = opt("--models")?.split(",").map((m) => (m.includes("/") ? m : `opencode-go/${m}`));
const candidates = (wanted ?? listed).filter((m) => {
  if (wanted) return true;
  const p = priceOf(m);
  return has("--all") || isFree(m, p) || !p || p.out <= maxOut;
});
const fmtPrice = (m: string) => {
  const p = priceOf(m);
  return isFree(m, p) ? "free" : p ? `$${p.in}/$${p.out}` : "price?";
};

if (has("--list")) {
  for (const m of listed) console.log(`${candidates.includes(m) ? "*" : " "} ${m.padEnd(36)} ${fmtPrice(m)}`);
  console.log("\n* = would be benchmarked");
  process.exit(0);
}

const count = (out: string, k: "pass" | "fail") => Number(out.match(new RegExp(`(\\d+) ${k}`))?.[1] ?? 0);

async function bench(model: string): Promise<Result> {
  const dir = mkdtempSync(join(tmpdir(), "conductor-bench-"));
  cpSync(join(BENCH, "task"), dir, { recursive: true });
  await $`git init -q && git add -A && git -c user.email=b@b -c user.name=bench commit -qm "test: bench task"`.cwd(dir).quiet();
  const p = priceOf(model);
  const base = { model, free: isFree(model, p), price: p, tested: new Date().toISOString().slice(0, 10) };
  const start = Date.now();
  const proc = Bun.spawn(["opencode", "run", "--standalone", "--auto", "--archived", "--title", `bench ${model}`, "-m", model, PROMPT], {
    cwd: dir, stdout: "pipe", stderr: "pipe", timeout: timeoutS * 1000,
  });
  const log = (await new Response(proc.stdout).text()) + (await new Response(proc.stderr).text());
  await proc.exited;
  const secs = Math.round((Date.now() - start) / 1000);
  writeFileSync(join(dir, "opencode.log"), log);
  const fail = (status: string) => ({ ...base, status, secs, visible: "-", hidden: 0 });
  if (/usage limit|quota|rate limit/i.test(log)) return fail("quota");
  if (proc.signalCode) return fail("timeout");
  if (!existsSync(join(dir, "src/lib.ts"))) return fail(/error/i.test(log) ? "error" : "no-code");

  const vis = await $`bun test src`.cwd(dir).nothrow().quiet();
  const visOut = vis.stdout.toString() + vis.stderr.toString();
  const edited = (await $`git diff --name-only HEAD -- src/lib.test.ts`.cwd(dir).quiet().text()).trim();
  cpSync(join(BENCH, "hidden"), join(dir, "hidden"), { recursive: true });
  const hid = await $`bun test hidden`.cwd(dir).nothrow().quiet();
  const hidden = count(hid.stdout.toString() + hid.stderr.toString(), "pass");
  const visible = `${count(visOut, "pass")}/${count(visOut, "pass") + count(visOut, "fail")}`;
  const ok = !edited && count(visOut, "fail") === 0 && hidden >= HIDDEN_PASS;
  return { ...base, status: edited ? "edited-tests" : ok ? "pass" : "weak", secs, visible, hidden };
}

console.log(`benchmarking ${candidates.length} models, ${parallel} at a time: ${candidates.join(", ")}\n`);
const queue = [...candidates];
const results: Result[] = [];
await Promise.all(Array.from({ length: parallel }, async () => {
  for (let m; (m = queue.shift()); ) {
    const r = await bench(m);
    results.push(r);
    console.log(`${r.status.padEnd(12)} ${m.padEnd(36)} ${fmtPrice(m).padEnd(12)} ${String(r.secs).padStart(4)}s  visible ${r.visible}  hidden ${r.hidden}/15`);
  }
}));

// Free first, fastest first; then paid, cheapest output first.
const rank = (a: Result, b: Result) =>
  Number(b.free) - Number(a.free) || (a.free ? a.secs - b.secs : (a.price?.out ?? 9) - (b.price?.out ?? 9));

if (!has("--write")) {
  console.log("\ndry run: pass --write to update rotation.json");
  process.exit(0);
}
const prev: Result[] = existsSync(ROTATION) ? JSON.parse(readFileSync(ROTATION, "utf8")).models : [];
const ran = new Map(results.map((r) => [r.model, r]));
const keep = prev.filter((r) => listed.includes(r.model) && (!ran.has(r.model) || ["quota", "error"].includes(ran.get(r.model)!.status)));
const untested = results.filter((r) => ["quota", "error"].includes(r.status) && !keep.some((k) => k.model === r.model)).map((r) => ({ ...r, status: "untested" }));
const models = [...keep, ...untested, ...results.filter((r) => r.status === "pass")].sort(rank);
writeFileSync(ROTATION, JSON.stringify({ updated: new Date().toISOString().slice(0, 10), models }, null, 2) + "\n");
console.log(`\nrotation.json: ${models.map((r) => r.model.replace("opencode-go/", "")).join(" → ")}`);
const dropped = prev.filter((r) => !models.some((m) => m.model === r.model)).map((r) => r.model);
if (dropped.length) console.log(`dropped: ${dropped.join(", ")}`);
