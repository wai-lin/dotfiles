---
name: handoff
description: Write the current conversation into .claude/handoff.md so a fresh session (after /clear) can pick it up with /handover. Use when the user says "handoff", "hand this off", "write a handoff", "continue in a new session", or invokes /handoff.
argument-hint: "What the next session will focus on"
disable-model-invocation: true
---

# Handoff

Write a handoff so a fresh agent, with none of this conversation, can carry on without asking what you already know. If the user gave arguments, they describe what the next session is for: tailor the doc to that and leave out what it won't need.

## Where

Save it as `.claude/handoff.md` at the repo root (the current directory outside a repo), replacing any older one. It stays out of git through the global gitignore; never commit it. One handoff per repo: the next session reads it with [handover](../handover/SKILL.md) and deletes it.

## What goes in

Short sections, only the ones that have content:

- **Goal**: what the user wants, in their words where it matters.
- **State**: what is done and verified, what is done but not verified, what is not started. For git work: repo path, branch, uncommitted changes, unpushed commits.
- **Decisions**: what was settled and why, including approaches tried and dropped, so the next agent doesn't retry them.
- **Constraints**: user preferences and rules stated in this conversation that aren't already in CLAUDE.md, skills or memory.
- **Next steps**: in order, with the first one concrete enough to start on.
- **Open questions**: what still needs the user.
- **Suggested skills**: which skills the next agent should load, and when.

In a repo with `docs/board/`, first bring the cards up to date as the [board](../board/SKILL.md) skill says (move them, `note` what's half done), then let **State** and **Next steps** point to card ids and `board.ts status` instead of retelling them.

Point to anything already written down (files, specs, ADRs, issues, PRs, commits) by path, URL or hash. Don't copy their contents. Use `path:line` references rather than pasting code.

Redact secrets and personal data: API keys, tokens, passwords, emails, anything from `.env` or a secrets folder.

## Starting the next session

Usually: end by telling the user to run `/clear` and then `/handover`. On a fresh session the start-up hook also points to the file.

Only if the user asks for a separate session to start now:

- In the Claude desktop app, use the session tools (start a new session in this folder whose brief is "Run /core:handover").
- In a terminal: `claude --bg --name "<short descriptive name>" -- "/core:handover"`. It starts in the current directory; `claude agents` lists it.
