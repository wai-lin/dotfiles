---
name: lean-refactor
description: Restructure existing code toward the user's code style (readable code, just enough abstraction, predictable files and folders) without changing behavior, or review code against that style. Use when the user asks to refactor, clean up or restructure code or folders, or to review code against their style, or invokes /lean-refactor.
argument-hint: "The files, folder or module to refactor or review"
---

# Lean refactor

Follow the [lean](../lean/SKILL.md) skill and its [style.md](../lean/style.md): read both first. style.md is the target; this skill is how to get there safely. A project's AGENTS.md or CLAUDE.md wins where it disagrees with style.md.

## Two modes

- **Review** ("review against my style", "what would you clean up"): read the code, check it against style.md, and list findings as `file:line: problem → fix`, most important first. Edit nothing. End with the order you'd do them in. In a repo with `docs/board/`, offer to add the findings the user wants kept as `backlog` cards ([board](../board/SKILL.md)).
- **Refactor**: the steps below.

## Before changing anything

1. **Scope.** Name what will move or change, and every place that reaches it: imports, callers, tests, config, docs, generated files. Use LSP findReferences for symbols; grep for paths and strings.
2. **Lock behavior in.** Run the existing tests and the project's check command, and note that they pass. If the code you'll move has no tests, first record what it does: a quick test at its public seam, or a captured output to diff against.
3. **Plan small steps**, each leaving the code working: rename, move, inline, extract, delete. Put them on the task list; in a repo with `docs/board/`, the refactor gets one card (not one per step), moved as the [board](../board/SKILL.md) skill says, with each verified step as a `note`.

## Each step

- Change structure only. A `refactor:` commit never changes behavior; if you find a bug, note it and fix it in its own `fix:` commit.
- When a file moves or is renamed, update every import and reference in the same step, and rerun any code generation the project uses.
- Delete before you add: dead code, unused exports, stale wrappers go first.
- Rerun the tests and checks after each step. Commit each verified step separately (with the [commit](../commit/SKILL.md) skill, when the user has asked for commits).

## During feature work

When building something (for example under [lean-dev](../lean-dev/SKILL.md)), clean up only the code the change touches, and commit that as `refactor:` before the `feat:` commit. Suggest larger cleanups in one line instead of doing them; in a repo with `docs/board/`, add each one the user wants kept as a `backlog` card.

## Done

Tests and checks pass as they did before, nothing references an old name or path, and the reply lists what moved or changed, how it was verified, and any cleanup left for later.
