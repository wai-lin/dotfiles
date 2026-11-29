// Shared commit-message rules: used by commit.ts and the core plugin's check-commit hook.
export const TYPES = ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"];
export const MAX = 72;
const SUBJECT = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9._/-]+\\))?!?: \\S.*$`);
const TRAILER = /^Co-Authored-By: .+ <[^>]+>$/i;

/** Problems with a full commit message; empty when it is valid. */
export function problems(msg: string): string[] {
  const lines = msg.trim().split("\n").map((l) => l.trimEnd());
  const subject = lines[0] ?? "";
  const out: string[] = [];
  if (!SUBJECT.test(subject))
    out.push(`subject must be "type(scope): subject" with type one of ${TYPES.join(", ")} and a lowercase scope`);
  if (subject.length > MAX) out.push(`subject is ${subject.length} chars, max ${MAX}`);
  if (subject.endsWith(".")) out.push("no trailing period");
  if (lines.slice(1).some((l) => l.trim() && !TRAILER.test(l.trim())))
    out.push("no body: the only extra line allowed is a Co-Authored-By trailer");
  return out;
}
