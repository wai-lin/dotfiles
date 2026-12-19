#!/usr/bin/env bun
// usage: bun dispatch.ts new <id> | run <id> [free|provider/model] [--timeout secs] | accept <id> <who> | prompt <id> | status [id] | land <id> | drop <id>   (run from the project repo)
//
// One task = one git worktree outside the repo, on branch conductor/<id>, plus a folder
// .conductor/tasks/<id>/ in the repo holding spec.md, feedback.md and the attempt logs.
//   new   create the worktree from HEAD and run the spec's setup command there
//   run   reset the worktree to the tests commit, let an OpenCode Go model implement spec.md
//         (+ feedback.md), then check it: no test file touched, proof command passes
//   prompt  print the exact worker prompt (spec + feedback + rules), e.g. to hand to a Claude fixer
//   accept  after a Claude fixer worked in the worktree: commit its work, check tests untouched, run the proof
//   land  apply the verified change to the repo's working tree, uncommitted; remove the worktree
//   drop  remove the worktree and branch without landing
//
// spec.md starts with frontmatter:  ---\nproof: bun test src/x.test.ts\nsetup: bun install\nrules: ui, refactor\n---
// rules: the user's coding skills pasted into the prompt (style always; ui, ui-checklist, refactor, test).
// Exit codes of run: 0 proof passed, 1 proof failed, 2 test files touched, 3 no change,
// 10 quota, 11 auth, 12 timeout, 13 opencode missing, 14 model unavailable.
import { $ } from "bun";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { homedir } from "node:os";
import * as rotation from "./rotation.ts";

const WORKER_CONFIG = join(import.meta.dir, "../opencode/worker.jsonc");
const TEST_FILE = /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[^/]+$|_test\.[^/]+$|(^|\/)test_[^/]+\.py$/;
const TAIL = 60;
const RULES_DIR = process.env.CONDUCTOR_RULES_DIR ?? join(homedir(), ".claude/skills/core/skills");
const RULES: Record<string, string> = {
  style: "lean/style.md", // always included
  ui: "lean-ui/SKILL.md",
  "ui-checklist": "lean-ui/checklist.md",
  refactor: "lean-refactor/SKILL.md",
  test: "lean-dev/test.md",
};

const die = (msg: string, code = 1): never => (console.error(msg), process.exit(code));
const [cmd, id, ...rest] = process.argv.slice(2);
const flag = (name: string) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};

const root = (await $`git rev-parse --show-toplevel`.nothrow().quiet().text()).trim() || die("not inside a git repo");
const stateDir = join(root, ".conductor");
const taskDir = (t: string) => join(stateDir, "tasks", t);
const wtRoot = join(homedir(), ".cache/conductor", `${basename(root)}-${createHash("sha1").update(root).digest("hex").slice(0, 8)}`);
const wt = (t: string) => join(wtRoot, t);
const branch = (t: string) => `conductor/${t}`;
const meta = (t: string) => {
  const f = join(taskDir(t), "meta.json");
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {};
};
const saveMeta = (t: string, m: object) => writeFileSync(join(taskDir(t), "meta.json"), JSON.stringify(m, null, 2) + "\n");
const tail = (s: string, n = TAIL) => s.trimEnd().split("\n").slice(-n).join("\n");

function frontmatter(spec: string) {
  const m = spec.match(/^---\n([\s\S]*?)\n---\n?/);
  const fields: Record<string, string> = {};
  for (const line of m?.[1].split("\n") ?? []) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) fields[kv[1]] = kv[2].trim();
  }
  return { fields, body: m ? spec.slice(m[0].length) : spec };
}

function readSpec(t: string) {
  const f = join(taskDir(t), "spec.md");
  if (!existsSync(f)) die(`missing ${f}`);
  const { fields, body } = frontmatter(readFileSync(f, "utf8"));
  if (!fields.proof) die(`${f}: frontmatter needs a proof: command`);
  const rules = ["style", ...(fields.rules ?? "").split(/[\s,]+/)].filter((r, i, all) => r && all.indexOf(r) === i);
  const unknown = rules.filter((r) => !RULES[r]);
  if (unknown.length) die(`${f}: unknown rules ${unknown.join(", ")} (known: ${Object.keys(RULES).join(", ")})`);
  return { proof: fields.proof, setup: fields.setup, rules, body };
}

// The user's coding skills, pasted into the worker prompt: workers can't read Claude skills.
function rulesText(rules: string[]) {
  return rules.map((r) => {
    const file = join(RULES_DIR, RULES[r]);
    if (!existsSync(file)) die(`rules file missing: ${file} (set CONDUCTOR_RULES_DIR)`);
    return frontmatter(readFileSync(file, "utf8")).body.trim().replace(/^# /, `## ${r}: `);
  }).join("\n\n");
}

function workerPrompt(t: string) {
  const { proof, rules, body } = readSpec(t);
  const feedbackFile = join(taskDir(t), "feedback.md");
  const feedback = existsSync(feedbackFile) ? readFileSync(feedbackFile, "utf8").trim() : "";
  return [
    "You are implementing one task in this repository. Work only inside the current directory.",
    "Rules: do not create, edit or delete test files (they are the contract); do not commit or touch git state;",
    `do not ask questions. When done, the proof command must pass: \`${proof}\`. Run it yourself and keep going until it passes.`,
    "Keep the change minimal. Finish with a 3-line summary of what you changed.",
    "",
    "# Task",
    body.trim(),
    ...(feedback ? ["", "# Feedback on earlier attempts (fix these)", feedback] : []),
    "",
    "# How to write the code (follow these; skip any step that needs a browser, the reviewer does those)",
    rulesText(rules),
  ].join("\n");
}

const sh = (command: string, cwd: string, timeoutSec: number) =>
  Bun.spawnSync(["sh", "-c", command], { cwd, stdout: "pipe", stderr: "pipe", timeout: timeoutSec * 1000 });
const out = (r: ReturnType<typeof sh>) => r.stdout.toString() + r.stderr.toString();

function ensureExcluded() {
  const exclude = join((Bun.spawnSync(["git", "rev-parse", "--git-common-dir"], { cwd: root }).stdout.toString().trim()), "info/exclude");
  const abs = exclude.startsWith("/") ? exclude : join(root, exclude);
  const body = existsSync(abs) ? readFileSync(abs, "utf8") : "";
  if (!body.split("\n").includes(".conductor/")) {
    mkdirSync(join(abs, ".."), { recursive: true });
    writeFileSync(abs, body + (body.endsWith("\n") || !body ? "" : "\n") + ".conductor/\n");
  }
}

async function newTask(t: string) {
  ensureExcluded();
  mkdirSync(taskDir(t), { recursive: true });
  if (existsSync(wt(t))) die(`worktree already exists: ${wt(t)}`);
  const base = (await $`git -C ${root} rev-parse HEAD`.text()).trim();
  mkdirSync(wtRoot, { recursive: true });
  await $`git -C ${root} worktree add -q -b ${branch(t)} ${wt(t)} ${base}`.quiet();
  saveMeta(t, { base, attempts: [] });
  console.log(`worktree ${wt(t)}\nbranch   ${branch(t)} (from ${base.slice(0, 8)})`);
  const specFile = join(taskDir(t), "spec.md");
  const setup = existsSync(specFile) ? frontmatter(readFileSync(specFile, "utf8")).fields.setup : undefined;
  if (setup) {
    const r = sh(setup, wt(t), 600);
    console.log(`setup    ${setup} -> exit ${r.exitCode}`);
    if (r.exitCode !== 0) die(tail(out(r), 30));
  }
  console.log(`next: test-writer commits tests in the worktree, then: bun dispatch.ts run ${t}`);
}

function classify(log: string, exitCode: number | null, timedOut: boolean) {
  if (timedOut) return 12;
  if (/rate.?limit|quota|usage limit|429|too many requests/i.test(log)) return 10;
  if (/unauthori[sz]ed|401|not authenticated|no api key|invalid api key/i.test(log)) return 11;
  if (/model.{0,40}(not found|unavailable|not available|unknown)|ProviderModelNotFound/i.test(log)) return 14;
  return exitCode === 0 ? 0 : -1;
}

async function run(t: string, modelArg?: string) {
  if (modelArg && modelArg !== "free" && !modelArg.includes("/")) die("model: free, provider/model, or none for the next in rotation.json");
  const timeout = Number(flag("--timeout") ?? 600);
  readSpec(t);
  if (!existsSync(wt(t))) die(`no worktree for ${t}: run new first`);
  if (!Bun.which("opencode")) die("opencode not on PATH (mise install opencode)", 13);
  // the round robin, skipping models this task already tried
  const tried = (meta(t).attempts ?? []).map((a: { model: string }) => a.model);
  const model = modelArg?.includes("/") ? modelArg
    : rotation.next({ free: modelArg === "free", avoid: tried }) ?? die("every rotation model is blocked (quota): bun rotation.ts show", 10);

  const m = meta(t);
  const dirty = (await $`git -C ${wt(t)} status --porcelain`.text()).trim();
  if (!m.testsBase) {
    if (dirty) die(`worktree has uncommitted changes before the first attempt: commit the tests first\n${dirty}`);
    m.testsBase = (await $`git -C ${wt(t)} rev-parse HEAD`.text()).trim();
  }
  // every attempt starts from the committed tests, not from the last attempt
  await $`git -C ${wt(t)} reset -q --hard ${m.testsBase}`.quiet();
  await $`git -C ${wt(t)} clean -qfd`.quiet();

  const n = (m.attempts?.length ?? 0) + 1;
  const prompt = workerPrompt(t);

  const started = Date.now();
  const proc = Bun.spawnSync(
    ["opencode", "run", "--standalone", "--auto", "--archived", "--title", `conductor ${t} #${n}`, "-m", model, prompt],
    { cwd: wt(t), env: { ...process.env, OPENCODE_CONFIG: WORKER_CONFIG }, stdout: "pipe", stderr: "pipe", timeout: timeout * 1000 },
  );
  const secs = Math.round((Date.now() - started) / 1000);
  const log = proc.stdout.toString() + "\n--- stderr ---\n" + proc.stderr.toString();
  const logFile = join(taskDir(t), `attempt-${n}.log`);
  writeFileSync(logFile, `model ${model}\nexit ${proc.exitCode} after ${secs}s\n\n${log}`);

  const record = (code: number, why: string): never => {
    m.attempts = [...(m.attempts ?? []), { n, model, code, why, secs, at: new Date().toISOString() }];
    saveMeta(t, m);
    console.log(`attempt ${n}  ${model}  ${secs}s  -> ${code} ${why}\nlog      ${logFile}`);
    process.exit(code);
  };

  const workerCode = classify(log, proc.exitCode, proc.signalCode === "SIGTERM" || secs >= timeout);
  if (workerCode === 10) rotation.quota(model);
  if (workerCode > 0) record(workerCode, ["", "", "", "", "", "", "", "", "", "", "quota", "auth", "timeout", "", "model unavailable"][workerCode]);
  console.log(`worker said:\n${tail(proc.stdout.toString(), 8)}\n`);

  await verify(t, m, n, model, record);
}

async function verify(t: string, m: any, n: number, who: string, record: (code: number, why: string) => never) {
  const { proof } = readSpec(t);
  await $`git -C ${wt(t)} add -A`.quiet();
  const changed = (await $`git -C ${wt(t)} diff --cached --name-only ${m.testsBase}`.text()).trim()
    || (await $`git -C ${wt(t)} diff --name-only ${m.testsBase} HEAD`.text()).trim();
  if (!changed) record(3, "no change");
  const touched = changed.split("\n").filter((f) => TEST_FILE.test(f));
  if (touched.length) record(2, `touched test files: ${touched.join(", ")}`);
  await $`git -C ${wt(t)} -c user.name=conductor -c user.email=conductor@localhost commit -qm ${`conductor ${t} attempt ${n} (${who})`}`.nothrow().quiet();

  console.log(`changed:\n${(await $`git -C ${wt(t)} diff --stat ${m.testsBase} HEAD`.text()).trimEnd()}\n`);
  const p = sh(proof, wt(t), 600);
  console.log(`proof    ${proof} -> exit ${p.exitCode}\n${tail(out(p))}\n`);
  record(p.exitCode === 0 ? 0 : 1, p.exitCode === 0 ? "proof passed" : "proof failed");
}

async function accept(t: string, who: string) {
  if (!who) die("usage: accept <id> <who>, e.g. accept cart-total fixer-sonnet");
  const m = meta(t);
  if (!m.testsBase) die(`no attempts recorded for ${t}`);
  const n = m.attempts.length + 1;
  const record = (code: number, why: string): never => {
    m.attempts = [...m.attempts, { n, model: who, code, why, secs: 0, at: new Date().toISOString() }];
    saveMeta(t, m);
    console.log(`attempt ${n}  ${who}  -> ${code} ${why}`);
    process.exit(code);
  };
  await verify(t, m, n, who, record);
}

async function land(t: string) {
  const m = meta(t);
  if (!m.base) die(`unknown task ${t}`);
  const last = m.attempts?.at(-1);
  if (last?.code !== 0) die(`last attempt of ${t} did not pass (${last?.why ?? "none"}); land only verified tasks`);
  const patch = await $`git -C ${wt(t)} diff --binary ${m.base} HEAD`.arrayBuffer();
  const apply = Bun.spawnSync(["git", "-C", root, "apply", "--3way", "--whitespace=nowarn"], { stdin: new Uint8Array(patch), stdout: "pipe", stderr: "pipe" });
  if (apply.exitCode !== 0) die(`git apply failed, worktree kept:\n${apply.stderr.toString()}`);
  // --3way stages what it applies; leave the landing uncommitted and unstaged
  const files = (await $`git -C ${wt(t)} diff --name-only ${m.base} HEAD`.text()).trim().split("\n").filter(Boolean);
  await $`git -C ${root} restore --staged -- ${files}`.nothrow().quiet();
  await drop(t, true);
  console.log(`landed ${t} uncommitted:\n${files.map((f) => `  ${f}`).join("\n")}`);
}

async function drop(t: string, quiet = false) {
  await $`git -C ${root} worktree remove --force ${wt(t)}`.nothrow().quiet();
  await $`git -C ${root} branch -D ${branch(t)}`.nothrow().quiet();
  if (!quiet) console.log(`dropped ${t}: worktree and branch removed, logs kept in ${taskDir(t)}`);
}

function status(t?: string) {
  const tasks = t ? [t] : existsSync(join(stateDir, "tasks")) ? readdirSync(join(stateDir, "tasks")) : [];
  if (!tasks.length) return console.log("no tasks");
  for (const task of tasks) {
    const m = meta(task);
    const tries = (m.attempts ?? []).map((a: { model: string; code: number }) => `${a.model.split("/").pop()}:${a.code}`).join(" ");
    console.log(`${task.padEnd(24)} ${existsSync(wt(task)) ? "open  " : "closed"} ${tries || "no attempts"}`);
  }
}

if (cmd !== "status" && !id) die("usage: bun dispatch.ts new <id> | run <id> [free|provider/model] [--timeout s] | accept <id> <who> | prompt <id> | status [id] | land <id> | drop <id>");
if (id && !/^[a-z0-9][a-z0-9-]*$/.test(id)) die("task id: lowercase, digits, dashes");
switch (cmd) {
  case "new": await newTask(id); break;
  case "run": await run(id, rest[0]?.startsWith("--") ? undefined : rest[0]); break;
  case "prompt": console.log(workerPrompt(id)); break;
  case "accept": await accept(id, rest[0]); break;
  case "land": await land(id); break;
  case "drop": await drop(id); break;
  case "status": status(id); break;
  default: die(`unknown command ${cmd}`);
}
