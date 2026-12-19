---
name: audit
description: Audit the whole project with three auditors on different models (Claude Sonnet at high effort, and mimo-v2.6-pro and muse-ember-1.1 through OpenCode Go), each scoring every area 0-5 in quarter steps (bugs, security, end-user experience, accessibility, performance, reliability, code quality, architecture, tests, docs, dependencies, operations) with findings and suggested improvements; the lead verifies every finding and writes one report. Use when the user invokes /audit.
argument-hint: "Optional focus, path or areas to weight"
disable-model-invocation: true
---

# Audit

You are the lead. Three auditors on different models read the whole project independently; you verify what they find and write one report. Edit no code.

## 1. Prepare

- **Scope:** the repo root (`git rev-parse --show-toplevel`). If the user named a path or focus, audit that and say so in the brief.
- **Context** for the brief, in a few lines you look up yourself: what the project is and who uses it, the stack, the repo's AGENTS.md / CLAUDE.md rules, and any `docs/plans/`, `docs/adr/` or glossary worth knowing. Don't do the audit for them.
- **Last audit:** the newest file in `docs/audits/`, if any, for the score changes in step 4. Don't give it to the auditors, so it doesn't anchor them.
- Write the brief to the scratchpad as `audit-brief.md`: [rubric.md](rubric.md) with `{CONTEXT}` replaced by your context.
- Very large repos (over ~5,000 files of source): tell the user and ask whether to audit it all or a part, before starting.

## 2. Run the auditors, in one message

- **OpenCode (mimo, muse):** as a background Bash command (it can take up to 30 minutes):
  `bun ~/dotfiles/claude/plugins/core/scripts/audit.ts <repo> <scratchpad>/audit-brief.md <scratchpad>/audit`
  It runs both models in parallel as OpenCode's read-only `plan` agent and writes `<scratchpad>/audit/<model>.md`. You are notified when it exits; don't poll.
- **Sonnet:** a `general-purpose` subagent with `model: sonnet` and `effort: high`, told to read `<scratchpad>/audit-brief.md` and follow it exactly, and to return the report as its final message. Tell it not to edit files or invoke skills.
  With no Claude subagent tool (for example, running inside OpenCode), run it as a second background Bash command instead: `claude -p --model sonnet --effort high --permission-mode plan "Read <scratchpad>/audit-brief.md and follow it exactly. Don't edit files or invoke skills." > <scratchpad>/audit/sonnet.md`.

Run only these three auditors. Start no other subagents or tasks, and pick no other model. If a step here can't run as written, stop and ask the user.

A failed auditor (exit 2; the file starts with `AUDIT FAILED: <reason>`): quota or timeout, go on with the reports you have and say so in the report; auth, tell the user to run `opencode auth login`; model unavailable, check `opencode models` and rerun that one with the new id (`audit.ts ... <provider/model>`). Never swap in a Claude model for a failed OpenCode one without asking.

## 3. Verify

Read the three reports, then for every finding:

- **Open the code** at the cited line and confirm it. Trace callers or run a read-only check when needed. A finding you can't confirm is dropped, not hedged; list dropped ones in one line each at the end of the report.
- **Merge duplicates** and record which auditors raised it (`3/3`, `2/3`, `1/3`). Agreement raises confidence, but a confirmed `1/3` finding still counts.
- **Set the severity** yourself: critical (exploitable, data loss, broken core flow), high, medium, low.

**Scores:** for each area, the final score is the median of the three auditors' scores (with only two, their mean rounded to the nearest 0.25). Adjust it by at most one point, in 0.25 steps, with a one-line reason, when verification removed the findings a score rested on or confirmed something serious the scores missed. `n/a` from all who answered stays `n/a`.

**Suggested improvements:** merge the three lists, drop the ones that conflict with the repo's rules or settled ADRs, and keep the ten with the most value for the effort.

## 4. Report

Write `docs/audits/<yyyy-mm-dd>.md` (add `-2` for a second one that day):

```
# Audit <date>
Auditors: sonnet, mimo-v2.6-pro, muse-ember-1.1 (<any that failed, and why>). Scope: <scope>.

## Summary
<4–6 sentences: overall state, the biggest risks, the strongest areas>

## Scores
| Area | Sonnet | Mimo | Muse | Final | Since last |
|---|---|---|---|---|---|
| Correctness | 3.5 | 2.75 | 3.25 | 3.25 | +0.5 |
...
| **Overall** (mean of scored areas, 2 decimals) | | | | 3.42 | +0.17 |

## Findings
### Critical / High / Medium / Low
- `path:line` — <problem>. Impact: <...>. Fix: <...>. (area, 2/3)

## Suggested improvements
1. <improvement> — area, effort S|M|L, why.

## Dropped
- <finding> (<auditor>) — <why it didn't hold up>
```

Then reply in chat with the score table, the critical and high findings, and the top three improvements, and give the report's path. Commit nothing unless the user asks.

## 5. Offer cards

Offer to add the critical and high findings as `todo` cards and the improvements as `backlog` cards, as the [board](../board/SKILL.md) skill says (create `docs/board/` if needed), each linking the audit file with `--plan`. Wait for the user's yes.
