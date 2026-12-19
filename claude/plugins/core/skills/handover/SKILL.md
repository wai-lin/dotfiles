---
name: handover
description: Pick up work from the handoff a previous session left in .claude/handoff.md - read it, delete it, carry on. Use when the user invokes /handover, says "pick up the handoff" or "continue from the handoff", or a session starts with a note that .claude/handoff.md exists.
disable-model-invocation: true
---

# Handover

1. Read `.claude/handoff.md` at the repo root (the current directory outside a repo). None there: say so and stop.
2. Delete it right away (`rm .claude/handoff.md`), so it can't be picked up twice or go stale. Its content is now in this conversation.
3. Check its **State** against the repo before trusting it: `git status`, the branch, the last commits, and `board.ts status` when it points to cards. Say in a line anything that no longer matches.
4. Load the skills its **Suggested skills** names, restate the goal and the first next step in two or three sentences, and start on it. Ask first only if **Open questions** has something that blocks that step.
