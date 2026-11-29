---
name: commit
description: How to make git commits. Use whenever you are about to stage changes or run git commit, or the user says "commit", "commit this", "make commits", "save this in git". Conventional commits, one line each, in small logically grouped chunks.
---

# Committing

## 1. Look once

Get everything in one call:

```bash
bun ~/dotfiles/claude/plugins/core/scripts/commit-context.ts
```

It prints the branch, status, staged and unstaged stats, the diff, the recent log,
and the commit types and scopes this repo already uses.

## 2. Split into small, related commits

One commit = one logical change. Never commit everything in bulk.

- A refactor and the feature built on it are two commits.
- Formatting-only, dependency bumps, config and docs changes each get their own commit.
- Tests go in the same commit as the code they test.
- Generated files (lockfiles, snapshots) go with the change that produced them.
- If everything really is one change, one commit is fine.

Decide the grouping before staging anything.

## 3. Name the files of each commit

- Each commit lists its own paths. Never `git add -A`, `git add .`, `git add --all` or
  `git commit -a`; the plugin's hook blocks those.
- To split hunks of one file across commits, write just those hunks as a patch file in the
  scratchpad and pass it with `-p` (step 5). `git add -p` is interactive and will not work.

## 4. Message format

```
type(scope): subject
```

- One line, at most 72 characters, no body.
- Types: `feat` `fix` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore` `revert`.
  Add `!` before the colon for a breaking change: `feat(api)!: drop v1 routes`.
- Scope: reuse the scopes in this repo's history. Leave it out if none fits; don't invent
  a new scope for every commit.
- Subject: imperative, lowercase start, no trailing period. Say what changed, not how.
- The only allowed extra line is a `Co-Authored-By: Name <email>` trailer after a blank line.

Good: `fix(auth): refresh token before expiry`, `chore: bump vite to 8.1`
Bad: `Updated files.`, `feat: add login page and fix navbar and update deps`

## 5. Commit in one call

Use `commit.ts`, not hand-written `git add` / `git commit` lines. Each commit is
`-t type [-s scope] [-b] -m "subject" <files...> [-p hunks.patch]`, and commits are separated by `--`:

```bash
bun ~/dotfiles/claude/plugins/core/scripts/commit.ts \
  -t fix -s auth -m "refresh token before expiry" src/auth/token.ts src/auth/token.test.ts \
  -- -t chore -m "bump vite to 8.1" package.json pnpm-lock.yaml
```

- It checks every message and file first and commits nothing if anything is wrong.
- The index must be empty when it starts; it stages each commit's files itself.
- It prints the new log lines and whatever is still uncommitted.
- `--co-author "Name <email>"` adds the trailer, `--dry-run` shows the plan, `-C dir` targets another repo.
- If a git pre-commit hook fails, that commit's files are unstaged again and earlier commits stay.

Don't push unless asked.
