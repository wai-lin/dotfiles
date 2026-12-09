---
name: grill-with-docs
description: Grill the user about a plan or design in a repo, and write the project's glossary and key decisions (ADRs) to disk as they settle. Use when the user says "grill with docs", wants to pin down a repo's domain language, asks to document an undocumented repo, or invokes /grill-with-docs.
argument-hint: "The change or area to grill"
---

# Grill with docs

Run the interview exactly as the [grill](../grill/SKILL.md) skill says: read it first. On top of that, sharpen the project's words and record them in the repo while you go.

## Before the first round

Look for `GLOSSARY.md` and `docs/adr/` at the repo root, or a `GLOSSARY-MAP.md` that lists several contexts, each with its own `GLOSSARY.md` (and maybe its own `docs/adr/`). Read what exists. Create files only when you have something to write.

Then restate the idea in your own words, as grill says, using the glossary's terms: where the user's words don't map onto a term, say so in the restatement rather than picking one silently.

## During the interview

- **Challenge against the glossary.** When the user's word conflicts with it, say so at once: "The glossary defines *cancellation* as X, but you mean Y. Which is it?"
- **Sharpen fuzzy words.** For a vague or overloaded term, propose one precise term: "By *account*, do you mean the **Customer** or the **User**?"
- **Check the code.** When the user says how something works, check the code agrees and raise any contradiction.
- **Write terms as they resolve,** one at a time, not in a batch at the end.

## GLOSSARY.md

```md
# {Context name}

{One or two sentences: what this context is and why it exists.}

## Language

**Invoice**:
A request for payment for an **Order**, sent to its **Customer** after delivery.
_Avoid_: bill, payment request
```

- One or two sentences per term, saying what it is, not what it does. Bold other glossary terms.
- Be opinionated: pick one word, list the rest under `_Avoid_`.
- Only terms specific to this project. No general programming concepts, no implementation details, no spec or notes. It is a glossary and nothing else.
- Group terms under subheadings when clusters emerge. In a multi-context repo, write to the context the topic belongs to, and ask if that's unclear.

## ADRs

Offer one only when a decision is all three:

1. **Hard to reverse**: changing it later costs real effort.
2. **Surprising without context**: a future reader would ask "why on earth this way?"
3. **A real trade-off**: there were genuine alternatives and a reason to pick this one.

Good candidates: architectural shape, lock-in technology choices, boundaries and explicit no's, deliberate deviations from the obvious path, constraints the code can't show, and alternatives whose rejection isn't obvious.

File: `docs/adr/NNNN-slug.md`, the next number after the highest one there.

```md
# {Short title of the decision}

{One to three sentences: the context, what was decided, and why.}
```

Add `Status`, `Considered options` or `Consequences` only when they add real value. Most sessions produce few ADRs or none.

## Done

As in grill: list every decision settled. Mark which went into the glossary or an ADR, and offer to write the rest wherever the user wants them (a plan, a spec, an issue), since otherwise they live only in this conversation.
