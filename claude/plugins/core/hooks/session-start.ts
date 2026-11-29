#!/usr/bin/env bun
// SessionStart: add the tool-batching rule and the list of reusable scripts to context.
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

const root = realpathSync(process.env.CLAUDE_PLUGIN_ROOT ?? join(import.meta.dir, ".."));
const dir = join(root, "scripts"); // ~/dotfiles/claude/plugins/core/scripts
const home = process.env.HOME ?? "";
const shown = home && dir.startsWith(home) ? "~" + dir.slice(home.length) : dir;

let scripts: string[] = [];
try {
  scripts = readdirSync(dir)
    .filter((f) => /\.(ts|js|py)$/.test(f))
    .sort()
    .map((f) => {
      const usage = readFileSync(join(dir, f), "utf8").match(/^\s*(?:\/\/|#)\s*usage:\s*(.+)$/im)?.[1] ?? "";
      return `- ${f}${usage ? ` — ${usage}` : ""}`;
    });
} catch {}

const context = `## Tool-call batching
Fewer round trips: don't make one call, read it, think, then make the next when the next step doesn't depend on judging the result.
- Independent calls (reads, searches, status checks): send them together in one message as parallel tool calls.
- A dependent chain that needs no decision between steps: write one script and run it once.
  - Bun + TypeScript by default (\`Bun.$\` for shell commands, \`.nothrow().quiet()\` to collect output).
  - Python when its libraries fit better: \`uv run --script\` with PEP 723 inline dependencies.
  - Print compact, labelled output so one result is enough to decide the next step.
- Keep separate calls when the next step depends on reading the previous result, or a step is destructive or needs confirmation.
- One-off scripts go in the session scratchpad (or $TMPDIR), never in dotfiles.
- Reusable scripts live in ${shown}/ (language- or framework-specific ones in that plugin's own scripts/, e.g. ~/dotfiles/claude/plugins/<lang>/scripts/). Check the list below before writing a new one. Promote a script only when it is clearly reusable across projects: first line after the shebang is a \`// usage:\` (or \`# usage:\`) comment, inputs come from args, no hardcoded paths.

Scripts in ${shown}/:
${scripts.length ? scripts.join("\n") : "(none yet)"}`;

process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }));
