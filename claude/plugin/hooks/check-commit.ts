#!/usr/bin/env bun
// PreToolUse(Bash): enforce small, explicitly staged commits with one-line conventional messages.
// Denies with a reason so the agent fixes the command itself. Anything it can't parse is allowed.

// Rules shared with ~/dotfiles/claude/scripts/commit.ts (this plugin dir is ~/dotfiles/claude/plugin).
import { problems } from "../../scripts/lib/conventional.ts";

const GIT = String.raw`\bgit\s+(?:-C\s+\S+\s+|-c\s+\S+\s+)*`;
const BULK_ADD = new RegExp(GIT + String.raw`add\b[^;&|\n]*?\s(?:-A|--all|\.)(?=\s|$|[;&|])`);
const COMMIT = new RegExp(GIT + "commit\\b", "g");

function deny(reason: string): never {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
    }),
  );
  process.exit(0);
}

function unquote(s: string): string {
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1);
  if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).replace(/\\(["\\$`])/g, "$1");
  return s;
}

// Message of one `git commit ...` segment, or null when it can't be read statically.
function messageOf(seg: string): string | null {
  const heredoc = seg.match(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n([\s\S]*?)\n[ \t]*\2\b/);
  if (heredoc) return heredoc[3];
  const parts: string[] = [];
  const re = /(?:^|\s)(?:-[a-zA-Z]*m|--message)(?:=|\s+)("(?:[^"\\]|\\.)*"|'[^']*'|[^\s;&|]+)/g;
  for (const m of seg.matchAll(re)) {
    const v = unquote(m[1]);
    if (v.includes("$(") || v.includes("`")) return null;
    parts.push(v);
  }
  return parts.length ? parts.join("\n\n") : null;
}

const input = JSON.parse(await Bun.stdin.text());
const cmd: string = input?.tool_input?.command ?? "";
if (!/\bgit\b/.test(cmd)) process.exit(0);

if (BULK_ADD.test(cmd))
  deny("Commit in small, related chunks: stage explicit paths (git add <files>) for one logical change at a time instead of git add -A / . / --all.");

const starts = [...cmd.matchAll(COMMIT)].map((m) => m.index!);
for (let i = 0; i < starts.length; i++) {
  const seg = cmd.slice(starts[i], starts[i + 1] ?? cmd.length);
  const head = seg.split(/["'<;&|\n]/)[0]; // flags before the message / next command
  if (/\s(?:--all|-(?!-)[a-zA-Z]*a[a-zA-Z]*)(?=\s|$)/.test(head + " "))
    deny("Don't use git commit -a/--all. Stage explicit paths for one logical change, then commit.");
  const msg = messageOf(seg);
  if (msg === null) continue;
  const p = problems(msg);
  if (p.length) deny(`Commit message "${msg.trim().split("\n")[0]}" rejected: ${p.join("; ")}. Example: fix(auth): refresh token before expiry`);
}
