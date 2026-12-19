#!/usr/bin/env bun
// PreToolUse guard for deliver's hands-off mode: the main session may edit plans, specs, docs and
// config, never code. Active when the main thread runs as the lead agent (claude --agent core:lead)
// or when .deliver/hands-off exists in the project (/deliver hands-off). Subagents (agent_id set) are free.
import { existsSync } from "node:fs";
import { join } from "node:path";

const input = await Bun.stdin.json();
const { tool_name, tool_input = {}, agent_id, agent_type = "", cwd = process.cwd() } = input;

const leadMain = /(^|:)lead$/.test(agent_type);
const marked = existsSync(join(process.env.CLAUDE_PROJECT_DIR ?? cwd, ".deliver/hands-off"));
if (agent_id || !(leadMain || marked)) process.exit(0);

const ALLOWED = /\.(md|mdx|txt|json|jsonc|ya?ml|toml|ini|env\.example|gitignore)$|(^|\/)\.deliver\//i;
const deny = (why: string) => {
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: `hands-off mode: ${why}. Write a spec in .deliver/tasks/<id>/spec.md and dispatch it to a worker, or spawn the core:test-writer / core:fixer subagent.`,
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
