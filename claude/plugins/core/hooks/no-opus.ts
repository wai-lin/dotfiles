#!/usr/bin/env bun
// PreToolUse (Agent): deny subagents on Opus. Opus runs only in sessions the user starts by hand;
// subagents use Haiku (default) or Sonnet at high effort for design work.
let model = "";
try {
  model = String(JSON.parse(await Bun.stdin.text()).tool_input?.model ?? "");
} catch {}
if (/opus/i.test(model)) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: "Opus subagents are off. Use model: haiku, or model: sonnet with effort: high for design work.",
    },
  }));
}
