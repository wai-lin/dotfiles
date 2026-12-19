---
name: lean-dev
description: Lean development workflow for features, bug fixes and refactors - understand, slice, build, test, verify, ship - with the lean style on top. Use when the user asks to build a feature or fix a bug end to end, names lean-dev, or invokes /lean-dev.
argument-hint: "The feature, bug or change to work on"
---

# Lean dev

Follow the [lean](../lean/SKILL.md) skill for replies and code; read it first. This adds the workflow: the same loop every time, with each phase only as heavy as the task needs. A one-line fix runs the loop in a minute; a feature gets every phase.

## The loop

1. **Understand.** State the goal and the smallest change that meets it in one or two sentences. Look up facts yourself (code, config, docs, git history); ask only what needs the user's judgment. If the goal is vague or has open design choices, run the [grill](../grill/SKILL.md) skill first (or [grill-with-docs](../grill-with-docs/SKILL.md) when the repo keeps a glossary or ADRs).
2. **Slice.** For anything over one file or ~50 lines, split the work into thin vertical slices, each ending in a state you can check (a test passes, a command prints the right thing, a page renders). Put the slices on the task list, and in a repo with `docs/board/`, give each slice a card as the [board](../board/SKILL.md) skill says (or pick up the card it already has). Do the riskiest or most uncertain slice first.
3. **Build, one slice at a time.** Write and place code as the lean [style.md](../lean/style.md) says. For pages, components or layouts, also follow [lean-ui](../lean-ui/SKILL.md). Subtract before you add: clean up only the code the change touches, as [lean-refactor](../lean-refactor/SKILL.md) says, in a `refactor:` commit before the `feat:` one. When an API, flag or config key is unfamiliar, read the official docs or the installed source; don't build on memory.
4. **Test.** Read [test.md](test.md) when the slice has logic worth a test. Tests check behavior at a public seam, not internals.
5. **Verify.** Before calling a slice done, prove it on the real artifact: run it, read the actual output or value, read the diff. A green proxy (it compiles, a mock passed, "should work") is not proof. Say exactly what you ran and what you saw. On the board: `doing` when a slice starts, `blocked` with the reason if it stalls, `done` with the proof once verified, `review` if it waits on the user.
6. **Ship.** Commit each verified slice with the [commit](../commit/SKILL.md) skill, when the user has asked for commits. For a risky change, read [review.md](review.md) before committing.

Something broken or failing for an unclear reason → stop the loop and read [debug.md](debug.md).

## Rules that hold in every phase

- **Root causes.** Fix where the system first went wrong, not where the symptom showed. A guard is a fix only if the state it handles is legitimate.
- **Two strikes.** When two fixes resting on one assumption have both failed, write that assumption down and test it directly before a third fix.
- **Don't block on reversible work.** Pick the sensible default, say which in one line, and keep going. Ask only for decisions that are hard to undo or are the user's to make.
- **Repeated mistakes become structure.** When the same correction comes up twice, encode it (a type, a lint, a test, a script) or save it with `lesson.ts`.
- **Long work.** When context is filling up or the work spans sessions, write a handoff as [handoff](../handoff/SKILL.md) says (then `/clear` and `/handover`) rather than pressing on with a stale context.

## Done

The task is done when every slice is verified, nothing the change breaks is left unfixed (callers, tests, fixtures, config), and the closing reply says:

- what changed, in a line or two;
- how it was verified (commands run, output seen);
- what was not verified or was skipped, and any risk.
