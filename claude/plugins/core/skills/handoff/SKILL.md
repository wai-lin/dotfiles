---
name: handoff
description: Write the current conversation into a handoff document a fresh session can pick up, and optionally start that session. Use when the user says "handoff", "hand this off", "write a handoff", "continue in a new session", or invokes /handoff.
argument-hint: "What the next session will focus on"
disable-model-invocation: true
---

# Handoff

Write a handoff so a fresh agent, with none of this conversation, can carry on without asking what you already know. If the user gave arguments, they describe what the next session is for: tailor the doc to that and leave out what it won't need.

## Where

Save it outside the repo: the session scratchpad if there is one, else `$TMPDIR` (or `/tmp`), as `handoff-<short-slug>.md`. Give the user its full absolute path.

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

Only if the user asks for it to start now:

- In the Claude desktop app, use the session tools (start a new session with the doc as its brief).
- In a terminal: `claude --bg --name "<short descriptive name>" -- "$(cat <handoff file>)"`. Reading the file keeps the shell from expanding backticks or `$` in it. It starts in the current directory; `claude agents` lists it.

Otherwise, end with the path and a one-line command to start from it.
