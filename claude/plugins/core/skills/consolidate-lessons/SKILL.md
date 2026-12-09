---
name: consolidate-lessons
description: Clean up the saved lessons (lesson.ts): merge overlapping ones, sharpen vague ones, drop stale ones, and move misplaced ones between global and project scope, after the user approves the new list. Use when the user says "consolidate lessons", "clean up lessons", "prune lessons", when `lesson.ts add` says a scope is full, or on /consolidate-lessons.
argument-hint: "global, project, or all (default: global and this project)"
---

# Consolidate lessons

Every saved lesson is loaded into every session, so each one has to earn its place. Aim for fewer, sharper lessons that still prevent every mistake the old list prevented.

The script is `~/dotfiles/claude/plugins/core/scripts/lesson.ts`. Each scope holds at most 25.

## 1. Read

Run `bun lesson.ts list` (add `-C <dir>` for another project). For `all`, also read each file in the lessons store's `projects/` folder (the path is in the list header).

## 2. Judge each lesson

- **Merge** lessons about the same tool or mistake into one line. Keep every distinct "do Y, not Z": a merge that loses a rule is a deletion.
- **Sharpen** vague ones into the `when X, do Y, not Z` shape, with the exact command, flag or name.
- **Drop** a lesson when:
  - the mistake can't happen any more: a hook, script, lint, type or test now catches it, or the tool or API changed;
  - the tool is gone from this setup;
  - the repo's docs, CLAUDE.md or a skill already say it;
  - it's a one-off that no future session will hit.

  Check a stale suspicion before dropping (read the script, run `--help`, check the config); don't guess.
- **Move** a global lesson that only applies to one project into that project's scope, and a project lesson that applies everywhere into global.
- **Keep** the rest word for word.

## 3. Show, then wait

Show the user the result per scope:
- the new list, numbered;
- under it, each change with its reason: merged #3 + #7, dropped #5 (commit.ts now checks this), moved #9 to project `x`.

Then stop for their approval or edits. Never write before the user says yes.

## 4. Write

Write each scope in one step with `set`, one lesson per line on stdin:

```bash
bun ~/dotfiles/claude/plugins/core/scripts/lesson.ts set -g <<'EOF'
when X, do Y, not Z
...
EOF
```

Use `set` without `-g` for the current project, or `-C <dir>` for another one. `set` refuses to empty a scope: when every lesson in one moves out or is dropped, write the scopes that receive lessons first, then clear it with `lesson.ts rm <n...>` listing all its numbers. Finish with `lesson.ts list` and report the counts before and after.
