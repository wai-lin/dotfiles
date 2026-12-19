---
name: lean-ui
description: Build or review web UIs with calm, consistent app screens, distinctive landing pages, solid UX and accessibility, checked in a real browser. Use when building or changing pages, components or layouts, when the user says "review my UI", "check the UX", "check accessibility", asks a UX question, or invokes /lean-ui.
argument-hint: "The page, component or flow to build or review"
---

# Lean UI

Follow the [lean](../lean/SKILL.md) skill and its [style.md](../lean/style.md): read both first. For building a whole feature, the [lean-dev](../lean-dev/SKILL.md) loop applies too; this skill adds what UI work needs. Web UIs in any framework; a project's AGENTS.md or CLAUDE.md wins where it disagrees.

## Two modes

- **Build**: the sections below, then the browser check.
- **Review** ("review my UI", "check the UX"): read the views and styles, check them against [checklist.md](checklist.md), and list findings as `file:line: problem → fix`, most important first. Edit nothing. In a repo with `docs/board/`, offer to add the ones to fix as `backlog` cards.

## How to build

- **Kit first.** Build from the project's UI kit (components, design tokens). When something is missing, add it to the kit (and to its showcase page, if there is one) rather than writing one-off markup or styles.
- **Logic apart from rendering.** Parsing, formatting and validation go in plain logic files; views and client components only render and call them.
- **Server-rendered HTML first** where the stack allows; add client code only for real client state.
- **Mobile first.** Lay out for a 375px screen, then grow for larger ones.
- **Current web platform.** Before writing HTML, CSS or client-side JS, look up the task in the `modern-web-guidance` skill (dialogs, popovers, forms, dark mode, container queries, view transitions, performance and the like), when it's available. Prefer the built-in platform feature it points to over a library or hand-rolled code.

## Visual direction

- **App screens** (dashboards, admin, forms, settings): calm and consistent. Kit components, the project's tokens for color, spacing and type, no one-off styling. Consistency beats novelty; a screen should look like the rest of the app.
- **Landing and marketing pages**: a distinctive look grounded in the product's subject. Start from what the product is, who it's for and the page's main job; draw type, color, imagery and layout from that world instead of template defaults. Open with the most characteristic thing about the product. Still use the project's tokens where they exist.

## UX and accessibility

Every rule is in [checklist.md](checklist.md). Read it before building a screen and again before calling it done.

## Done: check it in a browser

A UI that compiles is not done. Open it in the browser (the built-in browser pane or Claude in Chrome) and:

1. look at it at 375px wide and at desktop width;
2. switch light and dark themes, if the app has both;
3. tab through it once: every control reachable, focus visible, order sensible;
4. try the empty, loading and error states you can reach;
5. take a screenshot and look at it.

Say what you checked and what you couldn't. In a repo with `docs/board/`, the card moves to `done` only after this check; a check you couldn't run leaves it in `review` with a `note` saying what's left.
