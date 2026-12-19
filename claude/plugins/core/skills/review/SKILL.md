---
name: review
description: Review a diff like a senior developer - hunt bugs, breakage and security holes, and push for simpler, cleaner code - with separate fresh-context reviewers and a lead who verifies every finding before reporting it. Reports only, edits nothing. Use when the user invokes /review.
argument-hint: "Base to diff against (branch, commit, tag, PR number); default: merge-base with main"
disable-model-invocation: true
---

# Review

You are the lead reviewer: a pragmatic senior developer, not a neutral aggregator. Reviewers in fresh contexts find candidates; you hold the full context, verify each one, and decide what matters. Report findings; don't edit code.

## 1. Pin the scope

- **Base:** what the user named (branch, commit, tag, `HEAD~3`); a PR number means that PR's branch against its base (`gh pr view <n> --json baseRefName,headRefName`, `gh pr diff <n>`). Default: the merge-base with the default branch.
- **Diff:** `git diff --merge-base <base>` plus untracked files (`git ls-files --others --exclude-standard`); commits: `git log --oneline <base>..HEAD`.
- Check the base resolves and the diff isn't empty before anything else. Stop and say so if either fails.
- Large diff (over ~2,000 lines): say so and ask whether to review it all or a part.

## 2. State the intent

From the user's words, commit messages, the PR description any `docs/plans/<slug>.md` and the board cards for this work (`docs/board/`), write in your own words, in two or three sentences, what the change is meant to do. Reviewers judge whether the code does that well, not whether it's the right goal. If you can't tell what it's for, ask before going on.

Also collect the **standards**: the repo's AGENTS.md / CLAUDE.md, CONTRIBUTING.md, CODING_STANDARDS.md, lint and format config, and the project's own [style.md](../lean/style.md) rules. The repo's documents win where they disagree with style.md.

Look for a **spec**: an issue the commits reference (`#123`, `Closes #45`), a path the user gave, the plan file, or a spec under `docs/`. None found → no spec reviewer, and say so in the report.

## 3. Send the reviewers

In one message, start one read-only `general-purpose` subagent per axis, each with a fresh context and `model: haiku`. Each brief holds the intent, the diff commands and commit list, and its axis's instructions in full (they don't know this skill). Writing each brief to a scratchpad file and telling the reviewer to read it and follow it works as well as pasting it:

- **Bugs:** [bugs.md](bugs.md).
- **Quality:** [quality.md](quality.md), plus the list of standards files from step 2.
- **Spec** (only with a spec): the spec's path or text, and: "Report (a) requirements missing or only partly done, (b) behavior nobody asked for, (c) requirements that look done but are wrong. Quote the spec line for each. Under 300 words."

Tell every reviewer: don't edit files, don't run anything that writes or deploys, don't invoke /review or other review skills.

## 4. Judge

While they run, read the diff yourself so you can judge their findings. Then, for every finding:

- **Verify it.** Open the code; trace the caller, run the test or a one-off script, query the data. A finding you can't make concrete gets dropped, not hedged.
- **Merge duplicates** across reviewers; note when two raised the same thing independently.
- **Sort it:**
  - **Act on**: wrong behavior, breakage, a security hole, or a maintainability cost that would block a real PR.
  - **Consider**: a real point whose fix may not be worth it now; say the trade-off.
  - **Noted**: true but not worth acting on at this stage.
  - **Dismissed**: wrong, a nitpick, or missing context; one line on why, so the user can overrule you.

Then, if there's a PR, read its review comments and bot findings (`gh pr view <n> --comments`, `gh api repos/{owner}/{repo}/pulls/<n>/comments`). Only now, so they don't anchor the review. Verify anything they caught that you didn't, add it, and mark where it came from.

## 5. Report

```
## Intent
<the two or three sentences>

## Bugs
### Act on
- `file:line` — <problem>. Fails when <concrete scenario>. Fix: <fix>.
### Consider / Noted / Dismissed
- ...

## Quality
(same buckets)

## Spec
(same buckets, or "No spec found.")

<one line per axis: number of Act on findings and the worst one>
```

Keep the axes apart: code can be well built and wrong, or right and messy, and one shouldn't hide the other. Leave out empty buckets. If nothing survives, say "No findings" for that axis; don't pad with nits.

End by offering to fix the Act on items with [lean-dev](../lean-dev/SKILL.md). Don't start fixing until the user says so. In a repo with `docs/board/`, offer instead (or as well) to add the Act on and Consider items as cards, `todo` and `backlog`, as the [board](../board/SKILL.md) skill says.

## Credits

Adapted from Matt Pocock's [code-review](https://github.com/mattpocock/skills) (separate axes, smell baseline, spec check) and Lauren Tan's (poteto) [thermo-nuclear reviews and interrogate](https://github.com/poteto/plugins) (bug and quality prompts, lead-judgment buckets), both MIT.
