#!/usr/bin/env bun
// PostToolUseFailure: note the failed call for the Stop hook, and redirect the agent
// once per turn when it keeps hitting the same failure (a rule-based loop guard, no model call).
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { ensureDir, isQuery, pendingDir, readJson, signature, stateDir, writePrivate } from "../scripts/lib/lessons.ts";

const SAME = 3; // same failure this many times in one turn
const TOTAL = 6; // or this many failures of any kind in one turn

type Turn = { counts: Record<string, number>; total: number; nudged: boolean };

try {
  const input = JSON.parse(await Bun.stdin.text());
  if (input.is_interrupt || !input.session_id) process.exit(0);
  const tool = String(input.tool_name ?? "?");
  const ti = input.tool_input ?? {};
  const call = String(ti.command ?? ti.file_path ?? ti.pattern ?? ti.url ?? JSON.stringify(ti));
  const raw = input.error ?? input.tool_response?.error ?? input.tool_response ?? "";
  const error = typeof raw === "string" ? raw : JSON.stringify(raw);
  const sig = signature(tool, call, error);
  const flat = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);

  const query = isQuery(tool, call);
  const entry = { t: Date.now(), tool, sig, query, call: flat(call, 160), error: flat(error, 200) };
  ensureDir(pendingDir());
  appendFileSync(join(pendingDir(), `${input.session_id}.jsonl`), JSON.stringify(entry) + "\n", { mode: 0o600 });

  // Loop guard.
  const stateFile = join(stateDir(), `${input.session_id}.json`);
  const turn = readJson<Turn>(stateFile, { counts: {}, total: 0, nudged: false });
  if (!query) {
    turn.total++;
    turn.counts[sig] = (turn.counts[sig] ?? 0) + 1;
  }
  let note = "";
  if (!turn.nudged && !query && turn.counts[sig] >= SAME)
    note = `This turn has now hit the same failure ${turn.counts[sig]} times (${tool} \`${entry.call}\` → ${entry.error}).`;
  else if (!turn.nudged && turn.total >= TOTAL) note = `${turn.total} tool calls have failed in this turn.`;
  if (note) turn.nudged = true;
  writePrivate(stateFile, JSON.stringify(turn));

  if (note)
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PostToolUseFailure",
          additionalContext: `${note} Stop retrying variations of the same thing. Read the whole error, check --help, the docs or the code it points at, and work out the cause before the next attempt. Then take a different approach, or ask the user if you are blocked. If you already know the cause and are working around it, carry on.`,
        },
      }),
    );
} catch {}
