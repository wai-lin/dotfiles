---
name: board
description: Track a repo's planned and running work as a kanban board of card files in docs/board/, keep it current while working, and report status from it. Use when the repo has docs/board/ and you plan, start, block or finish work there; when the user asks what's planned, what's in progress or for the latest status; or invokes /board.
argument-hint: "status | show | a card id | what to plan"
---

# Board

The board is `docs/board/` at the repo root: one markdown file per card, committed with the code, so every agent (Claude Code, OpenCode, conductor workers, sessions in other worktrees) sees the same work. `board.ts` reads and moves cards; write each card's Goal and Done-when yourself.

`board.ts` below is short for `bun ~/dotfiles/claude/plugins/core/scripts/board.ts`; write the full path in each command.

```bash
board.ts               # the board, column by column
board.ts status        # counts, what's doing/blocked/in review with its last log line, recently done
board.ts status <id>   # one card in full
board.ts new <id> "<title>" --goal "<why, 1-2 lines>" --done "<checkable result>" [--status backlog] [--plan docs/plans/x.md] [--owner who]
board.ts move <id> <status> ["note"] [--owner who]
board.ts note <id> "<what happened>"
```

Columns: `backlog` (wanted, not planned yet) → `todo` (planned, ready) → `doing` → `blocked` → `review` (built, waiting on verification or the user) → `done`.

## Cards

- **One card per slice of work** someone could pick up: a step of a plan, a bug, a conductor task. Not one per tool call or sub-step; those go on the task list.
- **id:** short kebab-case naming the work (`login-form`, `fix-token-refresh`). For a conductor task, the card id is the task id.
- **Goal:** one or two lines: what and why, in the project's glossary terms if it has one.
- **Done when:** a result you can check (a test passes, a page renders, a command prints X). Same bar as a lean-dev slice.
- Extra detail the next agent needs (files, constraints, links, decisions) goes in the card body under its own heading. Keep it short; the plan or spec holds the long form, linked with `--plan`.

## Keep it current, without being asked

In a repo with `docs/board/`:

- **Planning:** add a card per planned slice before you start building. Ideas that come up but aren't planned go to `backlog`.
- **Starting:** `move <id> doing --owner <you: session name, worker, or model>`.
- **Blocked:** `move <id> blocked "<what it waits on>"`. Moving back to doing clears it.
- **Built but not verified, or waiting on the user:** `review`.
- **Done:** only after it's verified, as lean-dev's Verify step says: `move <id> done "<proof or commit>"`.
- Anything worth knowing later (a dead end, a decision, a changed scope): `note`.

A board change is a docs change: commit it with the work it describes (core:commit, when the user asked for commits), or as `docs(board): ...` on its own. Parallel sessions each move only their own cards, so card files don't conflict.

A repo without `docs/board/` gets one only when the user asks for a board, or a plan is big enough to need it (several slices, or work spanning sessions): then ask once whether to start one.

## Status reports

When the user asks for status, run `board.ts status` and answer from it in a few lines: what's in progress and by whom, what's blocked and on what, what's waiting on them in review, and what finished recently. Lead with anything that needs the user. Read single cards (`board.ts status <id>`) only for the ones they ask about. If the board and the code disagree (a card says doing but its branch merged), say so and fix the card.
