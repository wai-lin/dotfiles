# Review before shipping

Use this for risky changes: shared or public interfaces, data migrations, auth and security, money, concurrency, deletes, or anything hard to roll back. Skip it for small local changes.

## Blast radius

Look past the diff for what else the change can break:

- every caller of a changed function, type, route, config key or env var (LSP findReferences first, grep for strings and config);
- serialized data and stored state written by the old code (files, databases, caches, URLs people bookmarked);
- other consumers: scripts, CI, other packages, docs that show the old behavior.

For the one fact the change's safety rests on ("no caller passes null", "the column is always set"), prove it by running real code or a query, not by reasoning.

## Fresh-eyes review

For the riskiest changes only, have one subagent with a fresh context review the diff: give it the goal, the diff, and what to hunt for (correctness, edge cases, security), and ask for findings with file:line and a concrete failing scenario. Verify each finding yourself before acting on it; drop the ones that don't hold up. One reviewer is enough: don't fan out several models or candidates unless the user asks.

## Self-check on the diff

- Nothing left over: debug output, commented-out code, stray files, TODOs you added.
- No new dependency, abstraction or option that wasn't needed.
- Names and structure match the surrounding code.
