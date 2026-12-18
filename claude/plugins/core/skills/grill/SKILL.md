---
name: grill
description: Interview the user relentlessly about a plan, design or idea until you share one understanding of it. Use when the user asks to be grilled or to stress-test a plan, or invokes /grill.
argument-hint: "The plan or idea to grill"
---

# Grill

Interview the user until you both hold the same understanding of the plan. Don't build anything until they confirm you're there.

## Start in your own words

Before the first round, look up the facts the idea touches, then restate in your own words, in two or three sentences, what you think the user wants and what problem it solves for them. Don't echo their phrasing: a restatement only catches a misunderstanding if it shows your reading. Mark the parts you guessed. Ask them to correct it, and build the first round on their answer.

## The design tree

Every decision branches into the decisions that hang off it. The **frontier** is every open decision whose prerequisites are already settled: the questions you can ask now without guessing at answers you haven't heard.

Work in rounds. Each round asks the whole frontier, then waits. Each answer settles a branch and pushes the frontier outward. A question that depends on another question in the same round waits for a later round.

## Facts are yours, decisions are theirs

Never ask the user for something you can look up: code, config, docs, installed tools, git history. Before each round, find those facts yourself, batching the reads and searches into as few calls as you can. Only ask what needs their judgment or knowledge you can't reach.

When a fact you found contradicts what the user said, raise it as a question: "You said X, but `path:line` does Y. Which is right?"

## Asking a round

Give every question your recommended answer, worded so "yes" accepts it.

If the round has at most 4 questions and each has 2 to 4 clear options, ask with AskUserQuestion: recommended option first, its label ending in "(Recommended)". Otherwise write the round as text:

```
**Q1. <title>**: <question, with the options if there are any>
➡️ <recommended answer>

**Q2. <title>**: ...
➡️ ...
```

Keep each question short. Push on what is vague, what could break, edge cases, and what the plan quietly assumes. Invent a concrete scenario when an abstract answer hides a boundary.

## Done

The interview ends when the frontier is empty: every branch visited, nothing silently assumed. Then write one compact list of every decision settled, so nothing lives only in scattered answers, and ask the user to confirm it before you act on it. In a repo with `docs/board/`, offer to add the work the decisions call for as cards (`todo` if it's ready to build, `backlog` if it's for later), as the [board](../board/SKILL.md) skill says.
