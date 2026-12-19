---
name: deliver
description: Implement already-settled decisions as a landed change - plan them in ordered waves with parallel steps marked, build each step with lean-dev (parallel steps in their own sessions and worktrees), then merge to main or open a PR as the project's AGENTS.md says. Use when the user invokes /deliver.
argument-hint: "The idea, feature or fix to deliver"
disable-model-invocation: true
---

# Deliver

One session runs the whole path: **plan → build → land**. It implements what is already decided: the user grills ideas separately, so the input is the decisions from an earlier grill (in this conversation, or in the glossary, ADRs or a spec the user points to) plus the request itself. If a decision the plan needs is still open, ask it together with the plan approval rather than running a grill. The user approves the plan once; after that, run to the end without stopping, except for a decision that is truly theirs (see "When to stop").

## 1. Plan

Turn the settled decisions into an ordered plan of **waves**. A wave is a set of steps that can run at the same time; each wave starts only once the one before it has landed on the feature branch.

- A **step** is a thin vertical slice, as [lean-dev](../lean-dev/SKILL.md) defines one: it ends in a state you can check, and it names the files or area it touches and what "done" looks like.
- Steps share a wave only if none needs another's result and none touches another's files. When in doubt, put them in separate waves.
- Riskiest or most uncertain work goes in the earliest wave.
- A last check (full tests, a run of the real app) belongs to the plan's final wave, not to every step.
- Every step gets a **model tier**, picked by how much thinking it needs (see "Models" below): `small`, `medium` or `large`.

Write the plan out like this, then put it on the task list:

```
Wave 1
  1. <step> [medium]: <files/area> → <done when>
Wave 2 (parallel)
  2. <step> [small]: ... → ...
  3. <step> [large]: ... → ...
Wave 3
  4. <final check>
Landing: merge | pr (from AGENTS.md)
```

Once approved, the plan lives in the repo as `docs/plans/<slug>.md`, so every session started from the feature branch already has it: no handoff, no paths outside the repo. Above the waves, give it a short **Context** section: the goal, the settled decisions (pointing to glossary terms and ADRs rather than repeating them), and constraints the code can't show. Each step also gets a card on the repo's work board, as the [board](../board/SKILL.md) skill says (`--plan docs/plans/<slug>.md`, card id beside the step in the plan); the cards, not the plan, carry each step's status.

**Landing rule.** Read the project's `AGENTS.md` for a `Landing: merge` or `Landing: pr` line. If there is none, ask the user which one, together with the plan approval, then write the line into `AGENTS.md` (create the file if needed). If `CLAUDE.md` doesn't already pull in `AGENTS.md`, add an `@AGENTS.md` line to it. These go in the first commit, with the plan file.

### Models

Pick each step's tier from the work itself, not from how long the step's text is:

| tier | for | runs on |
|---|---|---|
| `small` | mechanical: config, renames, boilerplate, docs, a small change with clear tests | a free OpenCode Go model: `bun ~/dotfiles/claude/plugins/conductor/scripts/rotation.ts next --free` |
| `medium` | a normal feature or fix across a few files | the next OpenCode Go model in the round robin: `bun ~/dotfiles/claude/plugins/conductor/scripts/rotation.ts next` |
| `large` | design or hard reasoning: tricky logic, concurrency, a new structure, an unclear bug | Claude Sonnet, effort high |

`rotation.ts next` prints a model and moves the round robin on, so parallel steps land on different models and rate limits; take a fresh one for every step and every retry. Subagents that only run tests or check a branch use Claude Haiku, effort medium. Never use Opus or any model not named here. A tier applies only to steps that run elsewhere; steps done in this session use this session's model.

Ask the user to approve the plan. Approval covers everything after it: creating branches, committing, starting sessions, merging their branches, and landing.

## 2. Build

Create the feature branch from an up-to-date main: `<prefix>/<slug>`, with the prefix the project already uses (else `feat/`, `fix/` or `refactor/`). Its first commit is the plan file (`docs: add plan for <slug>`). Then, wave by wave:

- **One step:** do it here with lean-dev, committing with the [commit](../commit/SKILL.md) skill.
- **Several steps:** do one here and give each other step its own session in its own worktree, started from the feature branch tip (commit first), on its tier's model:
  - **`small` / `medium`:** create the worktree yourself (`git worktree add <path> -b <branch>` from the feature branch), then run the step there as a background Bash command: `opencode run --standalone --auto -m <model> --title "<slug> step N" "<brief>"`. If it fails on a usage limit, run `bun ~/dotfiles/claude/plugins/conductor/scripts/rotation.ts quota <model>` and start it again on the next model; that doesn't count as a try. Exit 10 from `next` (every model blocked): ask the user before moving the step to Claude.
  - **`large`:** in the Claude desktop app, a session (fresh context, worktree on, `model: sonnet`, effort high); in Claude Code outside the app, a background subagent with worktree isolation, `model: sonnet` and `effort: high`; in OpenCode, the worktree as above and `claude -p --model sonnet --effort high "<brief>"` run in it.

  Run **at most 2 step sessions or subagents at once**; the step done here doesn't count. If a wave has more steps, queue the rest and start the next one each time one finishes. The brief stays short, since the plan is already in their checkout: "Do step N of `docs/plans/<slug>.md`. Use /core:lean-dev, commit on your own branch with /core:commit, don't push, don't touch other steps' files, the plan file or the board."
- **A failed step:** if its branch doesn't do what the step says, or its checks fail, give it one more try one tier up (`small` → `medium` → `large`, a fresh model each time), with a note on what went wrong. If it still fails at `large`, do it here or apply "When to stop".
- **Closing the wave:** when every session reports back, read each one's branch diff, don't trust the report. Merge each branch into the feature branch, run the tests, and fix anything the merge broke before the next wave starts.

Only this session edits the plan file and the board, so parallel branches never conflict on them. Move each step's card as it starts (`doing`, owner the session's name), blocks and lands (`done` with the merge commit), and commit the board with the wave's merge. If the plan changes, change the file first. Keep the task list in step with it: one entry per step, with the session's name on steps running elsewhere.

## 3. Land

With the final check passed and the feature branch clean:

- **`Landing: merge`:** update main, merge the feature branch into it, and run the tests on main. If main tracks a remote, push it.
- **`Landing: pr`:** push the feature branch and open a PR to main with `gh pr create`: a title in commit style and a body saying what changed, how it was verified, and what wasn't. In the desktop app, bind the PR with the PR tools and offer Auto-fix. Never merge the PR yourself.

## 4. Clean up

Once everything is merged, remove what the run left behind. Check each item is merged before removing it (`git branch --merged`), and never force-delete unmerged work: list it instead.

- **Plan status:** first, bring the plan file up to date: each step `done (<commit>)` or `dropped (<why>)`, the landing (the merge commit on main, or the PR link), and anything deferred. Commit it (`docs: update plan for <slug>`), so the history keeps the final state.
- **Plan file:** then delete it (`docs: remove plan for <slug>`) unless work is still left to track, such as deferred steps or a follow-up wave; what lasts belongs in the glossary, the ADRs or the code. With `Landing: merge`, both commits go on main and are pushed with it. With `Landing: pr`, don't wait for the merge: push both to the PR branch right after opening the PR, so the plan never reaches main. If you keep it, say why and where it is.
- **Step sessions:** archive every session this run started. In a terminal, stop any background agents still running.
- **Worktrees:** remove each step's worktree (`git worktree remove <path>`, then `git worktree prune`).
- **Step branches:** delete them locally (`git branch -d`), and on the remote if any were pushed.
- **Feature branch:** with `Landing: merge`, delete it locally and on the remote. With `Landing: pr`, keep it until the PR is merged, then delete it locally (GitHub can delete the remote one) and switch back to an up-to-date main.

## When to stop

Stop and ask only when:

- a step shows the plan is wrong (a settled decision no longer holds, or the work is much bigger than planned): say what changed and propose the new plan;
- a merge conflict needs a product decision, not just a mechanical fix;
- the two-strikes rule from lean-dev fires and the fix needs the user's call.

Anything reversible: pick the sensible default, say it in one line, and keep going.

## Done

Close with: what landed and where (the merge commit on main, or the PR link), how it was verified, what wasn't verified, and what clean-up removed. Name anything still left open (a PR waiting for review, an unmerged branch) and what removes it.
