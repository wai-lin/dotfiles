# Testing

## When to write a test

- Write one for new logic that branches, parses, computes money or time, touches security, or fixes a bug that could come back.
- Skip it for glue, config and markup, and for code whose only test would restate the implementation. Say in one line that you skipped it.
- Test-first (red, then green) when the user asks for TDD, or when a bug has a cheap local reproduction: write the failing test, watch it fail for the right reason, then fix.

## Where tests go

Test at a **seam**: the public boundary where behavior is observable (a function's exports, an HTTP endpoint, a CLI's stdout, a rendered page). Name the seams before writing tests; for a feature with several, say which you'll cover and what each catches. Never reach past the seam into internals.

## What a good test is

- It asserts what a user of the code can observe, so it fails when behavior breaks and keeps passing through a refactor.
- Its name reads as a statement of behavior: "rejects an expired token", not "test validateToken 2".
- It uses the project's existing test runner, helpers and fixtures. No new test dependency for one test.
- It mocks only what crosses a boundary you don't own (network, clock, randomness, third-party APIs), never your own collaborators.

## Anti-patterns

- Asserting on private state, call counts of internal functions, or snapshot dumps nobody reads.
- A test changed to pass instead of the code being fixed. If the test was wrong, say why.
- Deleting or skipping a failing test to get green.
