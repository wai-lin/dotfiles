#!/usr/bin/env bun
// UserPromptSubmit: a new turn starts, so reset the loop guard's counts.
import { rmSync } from "node:fs";
import { join } from "node:path";
import { stateDir } from "../scripts/lib/lessons.ts";

try {
  const { session_id } = JSON.parse(await Bun.stdin.text());
  if (session_id) rmSync(join(stateDir(), `${session_id}.json`), { force: true });
} catch {}
