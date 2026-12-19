---
name: tidy-repo
description: Set up or tidy a repo's docs and ignore files - read README, AGENTS.md, CLAUDE.md and docs/, propose one clear layout (README for people, AGENTS.md for agents, docs/ for the rest), add the .gitignore entries the stack needs, and apply what the user approves. Safe to rerun. Use when the user invokes /tidy-repo or asks to set up, organize or tidy a repo's docs or gitignore.
argument-hint: "Optional: a part to focus on (docs, gitignore)"
disable-model-invocation: true
---

# Tidy repo

Bring a repo, new or old, to one layout that people and the other skills can rely on. Propose first, write only what the user approves, never delete content. Rerunning it on a tidy repo proposes nothing.

## 1. Take stock, in one batch

- **Docs:** README, AGENTS.md, CLAUDE.md, `docs/`, other `*.md` files outside dependency and build folders, GLOSSARY.md / GLOSSARY-MAP.md, `docs/adr/`. Note what each says, where two say the same thing, and what looks stale (commands that don't exist, removed files, old versions).
- **Stack:** lockfiles and manifests, `mise.toml` / `.tool-versions`, frameworks, build and cache output folders, `.env*` files, test and lint commands.
- **Ignores:** `.gitignore` (and nested ones), the global ignore (`git config --get core.excludesFile`, else `~/.config/git/ignore`), and tracked files that should be ignored (`git ls-files` matched against the stack's outputs and secrets: `.env`, build folders, `.DS_Store`, `*.local.*`).

## 2. The layout to aim for

- **README.md, for people:** what it is, who it's for, setup, run, test, deploy. Short; points into `docs/` for depth.
- **AGENTS.md, for agents:** the commands (install, dev, test, lint, build), code rules that aren't obvious from the code, where things live, and a `Landing: merge` or `Landing: pr` line when the user tells you which. Nothing a person needs that isn't in README.
- **CLAUDE.md:** `@AGENTS.md`, plus only what is Claude-specific.
- **docs/:** `adr/` and GLOSSARY.md as [grill-with-docs](../grill-with-docs/SKILL.md) keeps them (don't write ADRs or glossary terms here; suggest that skill), `plans/` for deliver, `board/` for the [board](../board/SKILL.md) skill, `audits/` for audit, and topic guides by name (`docs/deploy.md`). Create a folder only when something goes in it, or the user asks.
- **.gitignore:** what this stack generates (build, cache, coverage, logs), `.env` and `.env.*` with `!.env.example`, local editor and tool files. Leave out what the global ignore already covers. Keep entries grouped with a short comment per group.

A project's own conventions win: if it already keeps docs elsewhere on purpose (a `website/` docs site, a monorepo with per-package READMEs), tidy within that instead of moving it.

## 3. Propose

One message with the plan, grouped:

- **Move / rename:** `from → to`, with every link that will need updating.
- **Merge:** which sections go where; duplicates keep the more current text.
- **Stale:** each suspect line with why (`README.md:40: \`npm run dev\`, but the repo uses pnpm and has no dev script`). Fix only what you checked; ask about the rest.
- **New:** files to create, with a one-line outline each.
- **Ignore:** lines to add, and tracked files to untrack (`git rm --cached`, the file stays on disk). A tracked secret: say so plainly, and that untracking doesn't remove it from history.
- **Setup check:** whether install and test actually ran, if the user wants you to run them.

Ask whether `Landing` is merge or pr if AGENTS.md has none and the user uses deliver. Then wait for approval; the user may take only some groups.

## 4. Apply

- Use `git mv` for moves, so history follows. Update every link the move breaks, then grep for the old path to confirm none are left.
- Merges keep all content that is still true; nothing is dropped silently.
- Commit with the [commit](../commit/SKILL.md) skill, one commit per group (`chore: ignore build output`, `docs: move deploy notes to docs/deploy.md`), when the user has asked for commits.
- In a repo with `docs/board/`, don't create cards for this; it's one task.

## Done

Say what changed, what you checked (links grep, `git status` clean of ignored files, setup commands if run), and what you left for the user (stale lines they didn't confirm, secrets in history).
