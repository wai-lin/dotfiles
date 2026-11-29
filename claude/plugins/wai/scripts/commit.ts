#!/usr/bin/env bun
// usage: bun commit.ts [-C dir] [--dry-run] [--co-author "Name <email>"] -t type [-s scope] [-b] -m "subject" <files...> [-p hunks.patch] [-- <next commit>...] — stage and make one or more small conventional commits in one call; checks everything before committing anything
import { $ } from "bun";
import { resolve } from "node:path";
import { problems, TYPES } from "./lib/conventional.ts";

const HELP = `bun commit.ts [global] <commit> [-- <commit> ...]

commit:  -t, --type <type>       ${TYPES.join(" ")}
         -s, --scope <scope>     optional, lowercase
         -b, --breaking          adds "!"
         -m, --message <text>    subject (or a full "type(scope): subject" without -t)
         -p, --patch <file>      stage only these hunks (git apply --cached), repeatable
         <files...>              paths staged whole (new, modified or deleted)
global:  -C <dir>                repo dir (file paths are relative to it)
         --co-author "N <e>"     add a Co-Authored-By trailer to every commit
         --dry-run               validate and print the plan, commit nothing

example: bun commit.ts -t fix -s auth -m "refresh token before expiry" src/auth/token.ts src/auth/token.test.ts \\
           -- -t chore -m "bump vite to 8.1" package.json pnpm-lock.yaml`;

type Group = { type?: string; scope?: string; breaking: boolean; subject?: string; files: string[]; patches: string[] };
const blank = (): Group => ({ breaking: false, files: [], patches: [] });
const fail = (msg: string): never => {
  console.error(`commit.ts: ${msg}\n${done.length ? `Stopped. Already committed: ${done.join(", ")}` : "Nothing was committed."}`);
  process.exit(1);
};
const done: string[] = [];

// ---- parse
let dir = ".", dry = false, coAuthor = "";
const groups: Group[] = [];
let g = blank();
const argv = process.argv.slice(2);
if (!argv.length || argv.includes("-h") || argv.includes("--help")) (console.log(HELP), process.exit(0));
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const val = () => argv[++i] ?? fail(`${a} needs a value`);
  switch (a) {
    case "--": groups.push(g); g = blank(); break;
    case "-C": dir = val(); break;
    case "--dry-run": dry = true; break;
    case "--co-author": coAuthor = val(); break;
    case "-t": case "--type": g.type = val(); break;
    case "-s": case "--scope": g.scope = val(); break;
    case "-b": case "--breaking": g.breaking = true; break;
    case "-m": case "--message": g.subject = val(); break;
    case "-p": case "--patch": g.patches.push(val()); break;
    default:
      if (a.startsWith("-")) fail(`unknown option ${a} (see --help)`);
      g.files.push(a);
  }
}
groups.push(g);
const commits = groups.filter((c) => c.subject || c.type || c.files.length || c.patches.length);
if (!commits.length) fail("no commits given (see --help)");

const git = (...a: string[]) => $`git -C ${dir} ${a}`.nothrow().quiet();

// ---- validate everything before touching the index
const messages = commits.map((c, n) => {
  const label = `commit ${n + 1}`;
  if (!c.subject) fail(`${label}: missing -m`);
  if (!c.files.length && !c.patches.length) fail(`${label}: no files or patches`);
  const subject = c.type ? `${c.type}${c.scope ? `(${c.scope})` : ""}${c.breaking ? "!" : ""}: ${c.subject}` : c.subject!;
  const msg = coAuthor ? `${subject}\n\nCo-Authored-By: ${coAuthor}` : subject;
  const p = problems(msg);
  if (p.length) fail(`${label} "${subject}": ${p.join("; ")}`);
  return msg;
});

const seen = new Map<string, number>();
for (const [n, c] of commits.entries())
  for (const f of c.files) {
    if (seen.has(f)) fail(`${f} is in commit ${seen.get(f)! + 1} and ${n + 1}; split hunks with -p instead`);
    seen.set(f, n);
  }

if ((await git("rev-parse", "--git-dir")).exitCode) fail(`${dir} is not a git repo`);
const staged = (await git("diff", "--cached", "--name-only")).text().trim();
if (staged) fail(`the index already has staged changes (${staged.split("\n").join(", ")}); include them in a commit here or run git restore --staged first`);
for (const f of seen.keys())
  if (!(await git("status", "--porcelain", "--", f)).text().trim()) fail(`no changes in ${f}`);
for (const p of commits.flatMap((c) => c.patches))
  if (!(await Bun.file(p).exists())) fail(`patch not found: ${p}`);

if (dry) {
  commits.forEach((c, n) => console.log(`${messages[n]}\n  ${[...c.files, ...c.patches.map((p) => `patch:${p}`)].join(" ")}`));
  console.log("\n(dry run, nothing committed)");
  process.exit(0);
}

// ---- commit, one group at a time
for (const [n, c] of commits.entries()) {
  if (c.files.length) {
    const r = await git("add", "--", ...c.files);
    if (r.exitCode) fail(`git add failed for commit ${n + 1}: ${r.stderr.toString().trim()}`);
  }
  for (const p of c.patches) {
    // patch path is relative to cwd, not -C; --recount tolerates hand-edited hunk headers,
    // the retry accepts zero-context (git diff -U0) hunks
    let r = await git("apply", "--cached", "--recount", resolve(p));
    if (r.exitCode) r = await git("apply", "--cached", "--recount", "--unidiff-zero", resolve(p));
    if (r.exitCode) { await git("restore", "--staged", "."); fail(`patch ${p} doesn't apply: ${r.stderr.toString().trim()}`); }
  }
  const r = await git("commit", "-q", "-m", messages[n]);
  if (r.exitCode) {
    await git("restore", "--staged", ".");
    fail(`commit ${n + 1} failed (changes unstaged again): ${(r.stderr.toString() + r.stdout.toString()).trim()}`);
  }
  done.push(messages[n].split("\n")[0]);
}

console.log((await git("log", "--oneline", `-${commits.length}`)).text().trimEnd());
const left = (await git("status", "--short")).text().trimEnd();
console.log(left ? `\nstill uncommitted:\n${left}` : "\nworking tree clean");
