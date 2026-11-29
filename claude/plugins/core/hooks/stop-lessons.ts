#!/usr/bin/env bun
// Stop: if tool calls failed since the last check, ask the agent once whether any taught a lesson worth saving.
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { lessonFile, pendingDir } from "../scripts/lib/lessons.ts";

try {
  const input = JSON.parse(await Bun.stdin.text());
  if (input.stop_hook_active || !input.session_id) process.exit(0);
  const dir = pendingDir();
  const file = join(dir, `${input.session_id}.jsonl`);

  // Drop leftovers from sessions that ended more than 3 days ago.
  if (existsSync(dir))
    for (const f of readdirSync(dir))
      try {
        if (Date.now() - statSync(join(dir, f)).mtimeMs > 3 * 864e5) unlinkSync(join(dir, f));
      } catch {}

  if (!existsSync(file)) process.exit(0);
  const failures = readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  unlinkSync(file); // ask once per batch of failures
  if (!failures.length) process.exit(0);

  // Already saved a lesson after the last failure: nothing to ask.
  const cwd = input.cwd ?? process.cwd();
  const last = Math.max(...failures.map((f) => f.t));
  const saved = ["global", "project"].some((s) => {
    const f = lessonFile(s as "global" | "project", cwd);
    return existsSync(f) && statSync(f).mtimeMs > last;
  });
  if (saved) process.exit(0);

  const script = join(import.meta.dir, "..", "scripts", "lesson.ts").replace(process.env.HOME ?? "\0", "~");
  const list = failures
    .slice(-10)
    .map((f, i) => `${i + 1}. ${f.tool} \`${f.call}\` → ${f.error}`)
    .join("\n");
  const reason = `Before stopping: ${failures.length} tool call(s) failed this session${failures.length > 10 ? " (last 10 shown)" : ""}:
${list}

If one of these was a wrong approach that you then fixed by doing it a different way, and a future session could make the same mistake, save one line per lesson:
  bun ${script} add "<when X, do Y, not Z>"   (add -g if it applies to every project)
Skip typos, flaky/transient errors, expected failures (a test you meant to fail, grep with no match), and anything the repo already documents. If nothing is worth saving, stop without saying anything.`;
  process.stdout.write(JSON.stringify({ decision: "block", reason }));
} catch {}
