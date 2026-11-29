#!/usr/bin/env bun
// PostToolUseFailure: note the failed call so the Stop hook can ask for a lesson.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pendingDir } from "../scripts/lib/lessons.ts";

try {
  const input = JSON.parse(await Bun.stdin.text());
  if (input.is_interrupt || !input.session_id) process.exit(0);
  const ti = input.tool_input ?? {};
  const call = String(ti.command ?? ti.file_path ?? ti.pattern ?? ti.url ?? JSON.stringify(ti));
  const err = input.error ?? input.tool_response?.error ?? input.tool_response ?? "";
  const entry = {
    t: Date.now(),
    tool: input.tool_name ?? "?",
    call: call.replace(/\s+/g, " ").slice(0, 160),
    error: (typeof err === "string" ? err : JSON.stringify(err)).replace(/\s+/g, " ").slice(0, 200),
  };
  mkdirSync(pendingDir(), { recursive: true });
  appendFileSync(join(pendingDir(), `${input.session_id}.jsonl`), JSON.stringify(entry) + "\n");
} catch {}
