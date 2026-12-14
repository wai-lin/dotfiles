#!/usr/bin/env bun
// PreToolUse guard for conductor mode: the main session may edit plans, specs, docs and config,
// never code. Active when the main thread runs as the conductor agent (claude --agent conductor)
// or when .conductor/active exists in the project (/conductor). Subagents (agent_id set) are free.
import { existsSync } from "node:fs";
import { join } from "node:path";

const input = await Bun.stdin.json();
const { tool_name, tool_input = {}, agent_id, agent_type = "", cwd = process.cwd() } = input;

const conductorMain = /(^|:)conductor$/.test(agent_type);
const marked = existsSync(join(process.env.CLAUDE_PROJECT_DIR ?? cwd, ".conductor/active"));
if (agent_id || !(conductorMain || marked)) process.exit(0);

const ALLOWED = /\.(md|mdx|txt|json|jsonc|ya?ml|toml|ini|env\.example|gitignore)$|(^|\/)\.conductor\//i;
const deny = (why: string) => {
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: `conductor mode: ${why}. Write a spec in .conductor/tasks/<id>/spec.md and dispatch it to a worker, or spawn the conductor:test-writer / conductor:fixer subagent.`,
    },
  }));
  process.exit(0);
};

if (tool_name === "Bash") {
  const c: string = tool_input.command ?? "";
  // obvious in-place code edits from the shell; reading and running stay allowed
  const codeFile = String.raw`[\w./-]+\.(?!md\b|mdx\b|txt\b|json\b|jsonc\b|ya?ml\b|toml\b|log\b)[a-z]{1,5}\b`;
  if (/\b(sed|perl)\s+(-\w*i|-pi)/.test(c) || new RegExp(String.raw`(>|>>|\btee\s+(-a\s+)?)\s*${codeFile}`).test(c))
    deny("the main session does not edit code from the shell");
  process.exit(0);
}

const path: string = tool_input.file_path ?? tool_input.notebook_path ?? "";
if (path && !ALLOWED.test(path)) deny(`${path} is code`);
