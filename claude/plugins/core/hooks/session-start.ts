#!/usr/bin/env bun
// SessionStart: add the tool-batching rule and the list of reusable scripts to context.
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { LESSON_CAP, lessonFile, projectKey, readLessons } from "../scripts/lib/lessons.ts";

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

let cwd = process.cwd();
try {
  cwd = JSON.parse(await Bun.stdin.text()).cwd ?? cwd;
} catch {}
// All of them, numbered as lesson.ts counts them: lesson.ts caps each scope, so the list stays small without hiding old lessons.
const section = (title: string, lessons: string[]) =>
  lessons.length ? `\n${title}:\n${lessons.map((l, i) => `${i + 1}. ${l}`).join("\n")}` : "";
const lessons =
  section("All projects", readLessons(lessonFile("global", cwd))) +
  section(`This project (${projectKey(cwd)})`, readLessons(lessonFile("project", cwd)));

// The repo's work board (core:board), when it has one: the rule and the current status.
const gitRoot = (await Bun.$`git -C ${cwd} rev-parse --show-toplevel`.nothrow().quiet().text()).trim();
let board = "";
if (gitRoot && existsSync(join(gitRoot, "docs/board"))) {
  const out = (await Bun.$`${process.execPath} ${join(dir, "board.ts")} -C ${gitRoot} status`.nothrow().quiet().text()).trim().split("\n");
  board = `\n\n## Work board\nThis repo tracks its work as cards in docs/board/. Follow the core:board skill: keep the cards current as you plan, start, block and finish work, and answer status questions from \`bun ${shown}/board.ts status\`. Current board:\n${out.slice(0, 30).join("\n")}${out.length > 30 ? "\n…" : ""}`;
}

// A handoff left by /handoff (core:handoff) before /clear: point to /handover.
const handoffFile = join(gitRoot || cwd, ".claude/handoff.md");
const handoff = existsSync(handoffFile)
  ? `\n\n## Handoff waiting\nA previous session left ${handoffFile}. If the user's first message isn't about something else, tell them in one line and suggest /core:handover (it reads the file and deletes it). Don't read it yourself before they agree.`
  : "";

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
${scripts.length ? scripts.join("\n") : "(none yet)"}

## Code navigation: LSP before grep
When the LSP tool is available and a language server covers the file, use it for code symbols instead of grep/glob plus reading files to find matches:
- Where is X defined → goToDefinition. Who uses X → findReferences. What is X / its type → hover.
- Find a symbol by name → workspaceSymbol. Outline a file → documentSymbol (instead of reading the whole file).
- Implementations of an interface → goToImplementation. Callers/callees → prepareCallHierarchy, then incomingCalls / outgoingCalls.
- Rename or signature change: findReferences once, then send every Edit together in one message. Don't grep, then read each file, then edit one at a time.
- Trust LSP results; don't grep again to double-check them.
Use grep/glob when there is no LSP tool or server for the language, or the target isn't a code symbol: string literals, comments, docs, config keys, file names, or text in generated/untyped code that LSP can't see.

## Lessons from past mistakes
When you did something the wrong way and then found the right way (wrong command, flag, API, file or approach, or the user corrected you), and a future session could repeat it, save one line right away: \`bun ${shown}/lesson.ts add "<when X, do Y, not Z>"\` (-g if it applies to every project). Skip typos, flaky errors and things the repo already documents. If a lesson below already covers it, sharpen that one with \`lesson.ts replace [-g] <n> "<lesson>"\` instead of adding another. Each scope holds at most ${LESSON_CAP}; when it's full, \`add\` says how to make room. Follow the lessons below; if one turns out wrong or stale, remove it with \`lesson.ts rm [-g] <n>\`. The numbers below are from when this session started; another session may have changed them since, so run \`lesson.ts list\` right before a replace or rm.${lessons || "\n(none saved yet)"}${board}${handoff}`;

process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }));
