#!/usr/bin/env bun
// usage: bun commit-context.ts [repo-dir] [--max-lines N] — everything needed to plan commits in one call: branch, status, staged/unstaged stats, diff, recent log, and the repo's commit types/scopes
import { $ } from "bun";

const args = process.argv.slice(2);
const maxIdx = args.indexOf("--max-lines");
const maxLines = maxIdx >= 0 ? Number(args[maxIdx + 1]) : 400;
const dir = args.find((a, i) => !a.startsWith("--") && (maxIdx < 0 || i !== maxIdx + 1)) ?? ".";

const git = async (...a: string[]) => (await $`git -C ${dir} ${a}`.nothrow().quiet().text()).trimEnd();
const section = (title: string, body: string) => body && console.log(`## ${title}\n${body}\n`);

const [branch, status, staged, unstaged, log, subjects] = await Promise.all([
  git("branch", "--show-current"),
  git("status", "--short"),
  git("diff", "--cached", "--stat"),
  git("diff", "--stat"),
  git("log", "--oneline", "-15"),
  git("log", "--format=%s", "-200"),
]);

if (!status) {
  console.log(`branch: ${branch || "(detached)"}\nnothing to commit`);
  process.exit(0);
}

console.log(`branch: ${branch || "(detached)"}\n`);
section("status", status);
section("staged", staged);
section("unstaged", unstaged);

// every change (staged + unstaged) so commits can be planned, then previews of new files
const hasHead = (await $`git -C ${dir} rev-parse --verify -q HEAD`.nothrow().quiet()).exitCode === 0;
const tracked = await git("diff", hasHead ? "HEAD" : "--cached", "--no-color");
const out = tracked ? tracked.split("\n") : [];
const untracked = status.split("\n").filter((l) => l.startsWith("??")).map((l) => l.slice(3));
for (const f of untracked) {
  if (f.endsWith("/")) { out.push(`+++ new dir ${f}`); continue; }
  const text = await Bun.file(`${dir}/${f}`).text().catch(() => "");
  const body = text.replace(/\n$/, "").split("\n");
  out.push(`+++ new file ${f} (${body.length} lines)`, ...body.slice(0, 20).map((l) => "+" + l));
  if (body.length > 20) out.push("+...");
}
section(
  "diff (all changes vs HEAD, then untracked files)",
  out.length > maxLines
    ? out.slice(0, maxLines).join("\n") + `\n... ${out.length - maxLines} more lines (rerun with --max-lines N, or git diff HEAD -- <path>)`
    : out.join("\n"),
);

section("recent log", log);

// conventions this repo already uses
const types = new Map<string, number>();
const scopes = new Map<string, number>();
const all = subjects ? subjects.split("\n") : [];
let conventional = 0;
for (const s of all) {
  const m = s.match(/^(\w+)(?:\(([^)]+)\))?!?: /);
  if (!m) continue;
  conventional++;
  types.set(m[1], (types.get(m[1]) ?? 0) + 1);
  if (m[2]) scopes.set(m[2], (scopes.get(m[2]) ?? 0) + 1);
}
const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => `${k}(${n})`).join(" ") || "-";
section(
  "conventions",
  all.length
    ? `${conventional}/${all.length} recent commits are conventional\ntypes: ${top(types)}\nscopes: ${top(scopes)}`
    : "no commits yet",
);
