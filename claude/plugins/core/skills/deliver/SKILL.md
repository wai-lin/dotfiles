---
name: deliver
description: Implement already-settled decisions as a landed change - plan them in ordered waves of steps with a proof each, build each step on the cheapest model that can do it (OpenCode Go workers in worktrees, Claude Sonnet for hard steps, or this session), verify every result, then merge to main or open a PR as the project's AGENTS.md says. `hands-off` keeps this session to planning and verifying. Use when the user invokes /deliver.
argument-hint: "[hands-off] <the idea, feature or fix to deliver>"
disable-model-invocation: true
---

# Deliver

One session runs the whole path: **plan → build → land → clean up**. It implements what is already decided: the user grills ideas separately, so the input is the decisions from an earlier grill (in this conversation, or in the glossary, ADRs or a spec the user points to) plus the request itself. If a decision the plan needs is still open, ask it together with the plan approval rather than running a grill. The user approves the plan once; after that, run to the end without stopping, except for a decision that is truly theirs (see "When to stop").

You are the tech lead: you plan, write specs, judge results, and keep the feature branch, the plan and the board. Most code is written elsewhere, by the cheapest model that can do the step. Never trust anyone's "done", yours included: only proof output and the diff you read.

## Modes

- **Default:** you may build steps yourself, with lean-dev.
- **Hands-off:** the arguments start with `hands-off`, or the session runs as the `core:lead` agent. You write plans, specs, feedback, docs and config, never code or tests: every step goes to a worker or subagent, even a one-line fix. Unless you run as `core:lead`, turn on the hook that enforces it: `mkdir -p .deliver && touch .deliver/hands-off` (removed in clean-up).

In hands-off mode, where another skill says to edit code, write a spec or feedback for a worker instead.

## Other skills, by phase

`core/` is `~/.claude/skills/core/skills/`. review and handoff are user-only: read their files and follow them.

- Replies: **core:lean**. Slicing and building: **core:lean-dev**. A cleanup the feature needs first: **core:lean-refactor**, planned as separate `refactor` steps in an earlier wave.
- Pages, components or layouts: **core:lean-ui** for the design calls, and its browser check (`core/lean-ui/checklist.md`) after the step lands.
- A step fails twice for a reason you can't see: `core/lean-dev/debug.md` before writing feedback.
- Commits: **core:commit**. Board cards: **core:board**.
- Context filling up or the run spans sessions: a handoff to `.claude/handoff.md` as `core/handoff/SKILL.md` says, with `D status` and the open steps; the user then runs `/clear` and `/handover`.

## 1. Plan

Turn the settled decisions into an ordered plan of **waves**. A wave is a set of steps that can run at the same time; each wave starts only once the one before it has landed on the feature branch.

- A **step** is a thin vertical slice, as lean-dev defines one, ideally under ~150 changed lines. It names an id (`kebab-case`), the files or area it touches, and its **proof**: a command whose exit code says done (a test, type check, build, lint, a script's output). If you can't name a proof, the step is too vague: split or sharpen it. UI steps may add a browser check you do yourself.
- If the repo has no test runner and steps need one, the first step sets it up; its proof is a sample test passing.
- Steps share a wave only if none needs another's result and none touches another's files. When in doubt, separate waves. Riskiest work goes earliest.
- A last check (full tests, a run of the real app) is the plan's final wave, not part of every step.
- Every step gets a **tier**, picked by how much thinking the work needs, not by how long its text is:

| tier | for | runs on |
|---|---|---|
| `small` | mechanical: config, renames, boilerplate, docs, a small change with clear tests | a free OpenCode Go worker (`D run <id> free`) |
| `medium` | a normal feature or fix across a few files | the next OpenCode Go worker in the round robin (`D run <id>`) |
| `large` | design or hard reasoning: tricky logic, concurrency, a new structure, an unclear bug | Claude Sonnet, effort high |
| `here` | small enough that a spec costs more than the change (not in hands-off mode) | this session |

Subagents that write tests, check a branch or fix a mechanical failure use Claude Haiku, effort medium. Never use Opus or any model not named here.

Write the plan out like this:

```
Wave 1
  1. <id> [medium]: <files/area> → proof: <command>
Wave 2 (parallel)
  2. <id> [small]: ... → proof: ...
  3. <id> [large]: ... → proof: ...
Wave 3
  4. <final check>
Landing: merge | pr (from AGENTS.md)
```

Once approved, the plan lives in the repo as `docs/plans/<slug>.md`, with a short **Context** section above the waves: the goal, the settled decisions (pointing to glossary terms and ADRs rather than repeating them), and constraints the code can't show. Each step gets a card on the repo's work board as the board skill says (card id = step id, `--plan docs/plans/<slug>.md`); the cards, not the plan, carry each step's status.

**Landing rule.** Read the project's `AGENTS.md` for a `Landing: merge` or `Landing: pr` line. If there is none, ask which one together with the plan approval, then write the line into `AGENTS.md` (create it if needed), and add an `@AGENTS.md` line to `CLAUDE.md` if it doesn't pull it in. These go in the first commit, with the plan file.

Ask the user to approve the plan: workers spend quota. Approval covers everything after it: creating branches, committing, starting workers and sessions, merging their work, and landing.

## 2. Build

Create the feature branch from an up-to-date main: `<prefix>/<slug>`, with the prefix the project already uses (else `feat/`, `fix/` or `refactor/`). Its first commit is the plan file (`docs: add plan for <slug>`). Then, wave by wave, each step by its tier:

- **`small` / `medium`:** the worker loop in [workers.md](workers.md): spec, tests first, `D run` until the proof passes, read the diff, escalate if it keeps failing, then `D land` it into the feature branch and commit it there with the commit skill.
- **`large`:** in the Claude desktop app, a session (fresh context, worktree on, `model: sonnet`, effort high); in Claude Code outside the app, a background subagent with worktree isolation, `model: sonnet` and `effort: high`; in OpenCode, a worktree from the feature branch and `claude -p --model sonnet --effort high "<brief>"` run in it. The brief stays short, since the plan is in their checkout: "Do step N of `docs/plans/<slug>.md`; its proof is `<command>`. Use /core:lean-dev, commit on your own branch with /core:commit, don't push, don't touch other steps' files, the plan file or the board." When it reports back, read its branch diff, run the proof, and merge the branch into the feature branch.
- **`here`:** do it with lean-dev and commit it with the commit skill.

Run **at most 2 workers, sessions or subagents at once** (test-writers and fixers count; a step done here doesn't). Queue the rest of a wave and start the next each time one finishes. Start every `D run` as a background command and wait for its notification; don't poll.

**A failed step.** `small`/`medium`: escalate as workers.md says. `large`: if its branch doesn't do what the step says or its proof fails, give it one more try with a note on what went wrong; then do it here, or in hands-off mode apply "When to stop".

**Closing the wave.** Once every step of the wave has landed, run the tests on the feature branch and fix anything the combination broke (in hands-off mode, as a new step) before the next wave starts.

Only this session edits the plan file and the board. Move each step's card as it starts (`doing`, owner the worker model or session name), blocks (`blocked` with the reason) and lands (`done` with the commit and the model that did it), and commit the board with the step. If the plan changes, change the file first. Keep the task list in step with it.

## 3. Land

With the final check passed, review the feature branch's diff against main as `core/review/SKILL.md` says; its fixes become new steps (findings that are the user's call go in the report). Then, with the feature branch clean:

- **`Landing: merge`:** update main, merge the feature branch into it, and run the tests on main. If main tracks a remote, push it.
- **`Landing: pr`:** push the feature branch and open a PR to main with `gh pr create`: a title in commit style and a body saying what changed, how it was verified, and what wasn't. In the desktop app, bind the PR with the PR tools and offer Auto-fix. Never merge the PR yourself.

## 4. Clean up

Once everything is merged, remove what the run left behind. Check each branch is merged before removing it (`git branch --merged`), and never force-delete unmerged work: list it instead.

- **Plan status:** first bring the plan file up to date: each step `done (<commit>, <model>)` or `dropped (<why>)`, the landing (the merge commit on main, or the PR link), and anything deferred. Commit it (`docs: update plan for <slug>`).
- **Plan file:** then delete it (`docs: remove plan for <slug>`) unless work is still left to track; what lasts belongs in the glossary, the ADRs or the code. With `Landing: merge`, both commits go on main and are pushed with it. With `Landing: pr`, push both to the PR branch right after opening the PR, so the plan never reaches main. If you keep it, say why and where.
- **Workers:** `D status` must show every task closed; `D drop <id>` any left open. Remove `.deliver/hands-off` if you created it. `.deliver/tasks/` keeps the specs and logs; it is git-excluded, so leave it or delete it.
- **Step sessions:** archive every session this run started. In a terminal, stop any background agents still running.
- **Worktrees and branches:** remove each `large` step's worktree (`git worktree remove <path>`, then `git worktree prune`) and delete its branch locally (`git branch -d`), and on the remote if it was pushed.
- **Feature branch:** with `Landing: merge`, delete it locally and on the remote. With `Landing: pr`, keep it until the PR is merged, then delete it locally and switch back to an up-to-date main.

## When to stop

Stop and ask only when:

- a step shows the plan is wrong (a settled decision no longer holds, or the work is much bigger than planned): say what changed and propose the new plan;
- a step is still failing after its last escalation: say what was tried and your diagnosis;
- every rotation model is blocked by quota: say which steps are done and which are left, that the limits reset on their own, and how to resume (`D status`, then the first open step). Never move steps to Claude models without asking;
- a merge conflict needs a product decision, not just a mechanical fix;
- the two-strikes rule from lean-dev fires and the fix needs the user's call.

Anything reversible: pick the sensible default, say it in one line, and keep going.

## Done

Close with: what landed and where (the merge commit on main, or the PR link), which model built each step, how it was verified, what wasn't verified, what was escalated, review findings left open, and what clean-up removed. Name anything still open (a PR waiting for review, an unmerged branch) and what removes it.
