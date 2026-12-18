#!/usr/bin/env bun
// usage: bun audit.ts <repo-dir> <brief.md> <out-dir> [--timeout secs] [provider/model ...] — run read-only OpenCode auditors in parallel on one brief; each report goes to <out-dir>/<model>.md
// Default models: opencode-go/mimo-v2.6-pro and opencode-go/muse-ember-1.1 (override with AUDIT_MODELS="a b").
// The auditors run as OpenCode's read-only `plan` agent, so they can read and search the repo but not edit it.
// Exit: 0 all reports written, 1 bad usage, 2 at least one auditor failed (the rest are still written).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
let timeout = 1800;
const ti = args.indexOf("--timeout");
if (ti >= 0) (timeout = Number(args[ti + 1])), args.splice(ti, 2);
const [repo, brief, out, ...picked] = args;
if (!repo || !brief || !out || !timeout) {
  console.error("usage: bun audit.ts <repo-dir> <brief.md> <out-dir> [--timeout secs] [provider/model ...]");
  process.exit(1);
}
const models = picked.length
  ? picked
  : (process.env.AUDIT_MODELS ?? "opencode-go/mimo-v2.6-pro opencode-go/muse-ember-1.1").split(/\s+/).filter(Boolean);
const prompt = readFileSync(brief, "utf8");
mkdirSync(out, { recursive: true });

const why = (log: string, code: number | null, timedOut: boolean) =>
  timedOut ? "timeout"
  : /rate.?limit|quota|usage limit|429|too many requests/i.test(log) ? "quota"
  : /unauthori[sz]ed|401|not logged in|auth/i.test(log) && code !== 0 ? "auth"
  : /model.*(not found|unavailable|unknown)/i.test(log) ? "model unavailable"
  : code === 0 ? "" : `exit ${code}`;

const results = await Promise.all(
  models.map(async (model) => {
    const start = Date.now();
    const proc = Bun.spawn(
      ["opencode", "run", "--standalone", "--archived", "--agent", "plan", "--title", `audit ${model}`, "-m", model, prompt],
      { cwd: resolve(repo), stdout: "pipe", stderr: "pipe", timeout: timeout * 1000 },
    );
    const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
    await proc.exited;
    const secs = Math.round((Date.now() - start) / 1000);
    const failed = why(stdout + stderr, proc.exitCode, proc.signalCode === "SIGTERM" || secs >= timeout);
    const file = join(out, `${model.split("/").at(-1)}.md`);
    writeFileSync(file, failed ? `AUDIT FAILED: ${failed}\n\n${stdout}\n${stderr}` : stdout);
    return { model, secs, failed, file };
  }),
);

for (const r of results) console.log(`${r.failed ? "FAIL" : "ok  "} ${r.model} ${r.secs}s ${r.failed || ""} → ${r.file}`);
process.exit(results.some((r) => r.failed) ? 2 : 0);
