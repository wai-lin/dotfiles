# Worker loop

How a `small` or `medium` step gets built by OpenCode Go workers. `D` means `bun ~/.claude/skills/core/skills/deliver/scripts/dispatch.ts`, run from the project root on the feature branch.

Each task (one per step, same id) gets a git worktree outside the repo, made from `HEAD`, on branch `deliver/<id>`, and a folder `.deliver/tasks/<id>/` in the repo (git-excluded) holding `spec.md`, `feedback.md`, `meta.json` and the attempt logs.

## 1. Spec

Write `.deliver/tasks/<id>/spec.md`. The worker sees only this file, never the conversation or the plan:

```markdown
---
proof: bun test src/cart/total.test.ts
setup: bun install
rules: ui
---
## Goal
<one paragraph: what must be true when done>
## Files
- src/cart/total.ts (change), src/cart/index.ts (export only)
## Keep
<interfaces, signatures, behaviour that must not change>
## Don't
<files and areas not to touch, approaches to avoid>
## Notes
<facts the worker needs: where things live, conventions, gotchas you found>
```

`setup` runs once when the worktree is created (dependencies are not shared with the repo).

`rules` pastes the user's coding skills into the worker's prompt, because workers can't read Claude skills. The lean code style is always included. Add, comma-separated: `ui` (core:lean-ui; `ui-checklist` for the full UX and accessibility list), `refactor` (core:lean-refactor), `test` (lean-dev's testing guide, for a step whose job is a test setup).

`D prompt <id>` prints exactly what the worker will get; read it once for your first spec in a project.

## 2. Tests first

1. `D new <id>` creates the worktree and runs `setup`. Move the card to `doing`.
2. If the proof is a test that doesn't exist yet, spawn the `core:test-writer` subagent (Haiku) with the spec and the worktree path. It writes the tests there and commits them.
3. Review the tests against the spec: do they pin the goal and the edge cases, and do they fail now for the right reason? If not, send your notes for **one** revision. Still wrong → spawn `core:test-writer` again with `model: sonnet` and `effort: high` to redesign them.
4. Tests are the contract: any attempt that touches a test file fails automatically.

## 3. Run and verify

Up to 4 attempts of `D run <id>` (a `small` step: `D run <id> free` for the first two). With no model, `run` takes the next model from the round robin in `rotation.json` (free Go models first, then the cheap flash ones), skipping models this task already tried, so the work spreads over several rate limits. `D run <id> <provider/model>` forces one. `bun ~/.claude/skills/core/skills/deliver/scripts/rotation.ts show` prints the list and what is blocked.

`run` resets the worktree to the tests commit, runs the worker (10 min timeout, `--timeout` to change), rejects test-file changes, commits the attempt, runs the proof, and prints the diff stat and proof output. Always start it as a background command. Exit codes: 0 passed, 1 proof failed, 2 touched tests, 3 no change, 10 quota, 11 auth, 12 timeout, 13 opencode missing, 14 model unavailable.

Exit 0 is not done. Read the diff: `git -C <worktree> diff <base> HEAD` (the base is in `meta.json`). Check it does what the spec says, stays in its files, and doesn't game the proof (hard-coded answers, skipped checks, swallowed errors).

On a failure, diagnose it from the proof output and the attempt log, then write `.deliver/tasks/<id>/feedback.md`: what went wrong, the trimmed error, and what to do instead. Before attempt 3, also sharpen `spec.md`. Every failed attempt, crash or timeout counts.

- **Exit 10 (quota):** `run` already recorded it (a paid model blocks every paid model for 5 hours, a free one only itself for 15 minutes). Rerun `D run <id>`; it doesn't count as a try. "Every rotation model is blocked": stop, as SKILL.md's "When to stop" says.
- **Exit 11 or 13:** tell the user to sign in (`opencode auth login`, OpenCode Go) or install (`mise install opencode`).
- **Exit 14:** a model in the list was renamed or removed. Tell the user to refresh the list with `bun ~/.claude/skills/core/skills/deliver/scripts/bench.ts --write` (it tests every free or cheap Go model on a small task and rewrites `rotation.json`; `--list` shows the candidates without running anything).

## 4. Escalate

After 4 failed attempts, pick by the kind of failure:

- **mechanical** (wrong API, a config detail, a test detail the worker kept missing) → `core:fixer` with the default Haiku, effort medium;
- **design or reasoning** (wrong approach, tricky logic, unclear structure) → `core:fixer` with `model: sonnet` and `effort: high`.

Give it the worktree path, `D prompt <id>` (spec, feedback and the coding rules in one) and the last proof output. It gets **one** try; then run `D accept <id> fixer-haiku` (or `fixer-sonnet`): it commits the fixer's work, rejects test-file changes and runs the proof. Read the diff as above. Still failing: move the card to `blocked` and stop, as SKILL.md says (outside hands-off mode you may finish it here instead).

## 5. Land

`D land <id>` applies a verified task to the repo's working tree, uncommitted, and removes its worktree and branch. Commit exactly the files it lists with the commit skill, then move the card to `done` with the commit and the model that did it (`D status` lists the attempts). For UI, check it in the browser now, with lean-ui's checklist; problems become a new step.

If `land` conflicts, the worktree stays: `D drop <id>`, update the spec to the current tree, and start the task again.
