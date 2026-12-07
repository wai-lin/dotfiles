#!/usr/bin/env bun
// Stop: if tool calls failed since the last check, ask the agent once whether any taught a lesson
// worth saving. Failures that also happened in earlier sessions of this project are flagged.
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { historyFile, lessonFile, pendingDir, readJson, stateDir, writePrivate } from "../scripts/lib/lessons.ts";

type Failure = { t: number; tool: string; sig?: string; query?: boolean; call: string; error: string };
type History = Record<string, { sessions: string[]; last: number }>;
const MAX_SIGS = 300; // history entries kept per project
const MAX_SESSIONS = 20; // sessions remembered per signature

try {
  const input = JSON.parse(await Bun.stdin.text());
  if (input.stop_hook_active || !input.session_id) process.exit(0);
  const sid = String(input.session_id);
  const cwd = input.cwd ?? process.cwd();

  // Drop leftovers from sessions that ended more than 3 days ago.
  for (const dir of [pendingDir(), stateDir()])
    if (existsSync(dir))
      for (const f of readdirSync(dir))
        try {
          if (Date.now() - statSync(join(dir, f)).mtimeMs > 3 * 864e5) unlinkSync(join(dir, f));
        } catch {}

  const file = join(pendingDir(), `${sid}.jsonl`);
  if (!existsSync(file)) process.exit(0);
  const all: Failure[] = readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  unlinkSync(file); // ask once per batch of failures
  const failures = all.filter((f) => !f.query); // no-match greps and the like are answers, not mistakes
  if (!failures.length) process.exit(0);

  // Group by signature, and record each in the project's history.
  const groups = new Map<string, { f: Failure; n: number }>();
  for (const f of failures) {
    const key = f.sig ?? `${f.tool}|${f.call}`;
    const g = groups.get(key);
    g ? (g.n++, (g.f = f)) : groups.set(key, { f, n: 1 });
  }
  const hfile = historyFile(cwd);
  const history = readJson<History>(hfile, {});
  const earlier = new Map<string, number>();
  for (const key of groups.keys()) {
    const h = (history[key] ??= { sessions: [], last: 0 });
    earlier.set(key, h.sessions.filter((s) => s !== sid).length);
    if (!h.sessions.includes(sid)) h.sessions = [...h.sessions, sid].slice(-MAX_SESSIONS);
    h.last = Date.now();
  }
  const kept = Object.entries(history).sort((a, b) => b[1].last - a[1].last).slice(0, MAX_SIGS);
  writePrivate(hfile, JSON.stringify(Object.fromEntries(kept)));

  // Already saved a lesson after the last failure: nothing to ask.
  const last = Math.max(...failures.map((f) => f.t));
  const saved = (["global", "project"] as const).some((s) => {
    const f = lessonFile(s, cwd);
    return existsSync(f) && statSync(f).mtimeMs > last;
  });
  if (saved) process.exit(0);

  const script = join(import.meta.dir, "..", "scripts", "lesson.ts").replace(process.env.HOME ?? "\0", "~");
  const shown = [...groups.entries()].slice(-10);
  const list = shown
    .map(([key, { f, n }], i) => {
      const seen = earlier.get(key) ?? 0;
      const tags = [n > 1 ? `${n}× this session` : "", seen ? `also in ${seen} earlier session${seen > 1 ? "s" : ""}` : ""].filter(Boolean);
      return `${i + 1}. ${f.tool} \`${f.call}\` → ${f.error}${tags.length ? ` [${tags.join(", ")}]` : ""}`;
    })
    .join("\n");
  const recurring = shown.some(([key]) => (earlier.get(key) ?? 0) > 0);
  const reason = `Before stopping: ${failures.length} tool call(s) failed since the last check${groups.size > 10 ? " (last 10 kinds shown)" : ""}:
${list}
${recurring ? "\nA failure seen in earlier sessions is a mistake sessions keep repeating here: save a lesson for it if you found the fix.\n" : ""}
If one of these was a wrong approach that you then fixed by doing it a different way, and a future session could make the same mistake, save one line per lesson:
  bun ${script} add "<when X, do Y, not Z>"   (add -g if it applies to every project)
If a saved lesson already covers it, sharpen that one with \`lesson.ts replace [-g] <n> "<lesson>"\` instead of adding another.
Skip typos, flaky/transient errors, expected failures (a test you meant to fail), and anything the repo already documents. If nothing is worth saving, stop without saying anything.`;
  process.stdout.write(JSON.stringify({ decision: "block", reason }));
} catch {}
