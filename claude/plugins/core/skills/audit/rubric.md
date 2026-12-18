# Project audit: auditor brief

You are auditing a whole software project, read-only. Don't edit, create or delete files, don't install anything, and don't run commands that write, deploy or reach the network. Read and search the code, config, tests and docs yourself; don't start subagents or tasks.

## Context

{CONTEXT}

## How to work

1. Map the project first: its purpose, entry points, stack, main modules, who the end users are.
2. Then go area by area. Base every claim on code you read: cite `path:line`. Don't report what you only guess; if you couldn't check something, say so.
3. Prefer a few real, important findings over a long list of nits.

## Areas

Score every area from 0 to 5 in steps of 0.25 (for example 3, 3.5, 4.25, 4.75), or `n/a` when it doesn't apply to this project (say why).

1. **Correctness**: bugs, wrong logic, unhandled edge cases, race conditions, data loss.
2. **Security**: injection, authn/authz gaps, secrets in code, unsafe input handling, SSRF/XSS/CSRF, insecure defaults, dependency risks.
3. **End-user experience**: is the product easy and pleasant to use; clear flows, feedback, empty/loading/error states, helpful messages, sensible defaults. For a CLI or library, its users are the people calling it.
4. **Accessibility**: semantics, keyboard use, focus, contrast, labels, screen-reader support.
5. **Performance**: wasted work, N+1 queries, blocking calls, bundle size, memory, slow paths on hot code.
6. **Reliability**: error handling, retries and timeouts, failure modes, validation at boundaries, recovery.
7. **Code quality**: readability, naming, duplication, dead code, complexity, consistency with the repo's own conventions.
8. **Architecture**: module boundaries, coupling, data flow, how hard the next feature will be.
9. **Tests**: what's covered and what important behavior isn't, test quality, flakiness risks.
10. **Docs and developer experience**: README, setup, scripts, comments where needed, onboarding.
11. **Dependencies and build**: outdated or risky packages, lockfiles, build and CI config.
12. **Operations**: config and secrets handling, logging, observability, deploy setup.

### Scale

- **5** excellent: nothing meaningful to fix.
- **4** good: minor issues only.
- **3** acceptable: real issues, none severe.
- **2** weak: significant issues that will hurt users or developers.
- **1** poor: severe issues or large gaps.
- **0** broken or missing entirely.

The whole numbers are anchors; use the quarter steps between them to be precise. 4.75 is good with one small issue; 3.5 is acceptable with issues that lean toward significant. Your one-line why should say what keeps the score off the next quarter up.

## Report format

Output only this markdown, nothing before or after it:

```
## Summary
<3–5 sentences: what the project is and its overall state>

## Scores
| Area | Score | Why (one line) |
|---|---|---|
| Correctness | 3.25 | ... |
... (all 12 areas)

## Findings
### <Area>
- [critical|high|medium|low] `path:line` — <problem>. Evidence: <what in the code shows it>. Impact: <who/what it hurts>. Fix: <concrete fix>.

## Suggested improvements
Up to 10, highest value first: changes that would raise a score, even where nothing is broken (features, refactors, tooling, UX polish).
- <improvement> — area: <area>, effort: S|M|L, why: <expected gain>.

## Not checked
<what you couldn't verify and why>
```
