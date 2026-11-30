# Code style

How code should read and be laid out, in any project. A project's own AGENTS.md or CLAUDE.md wins where it disagrees. Framework idioms (Effect services and layers, React hooks, a router's file conventions) are followed as the framework intends; these rules stop you adding your own layers on top of them.

## Readability

- **Ternaries**: one flat ternary choosing between two simple values is fine. Nested ternaries, and ternaries that run actions, become `if`/`else`.

  ```ts
  const label = count === 1 ? "variant" : "variants"; // fine

  // not: const list = v === undefined ? [] : typeof v === "string" ? [v] : v;
  if (value === undefined) return [];
  if (typeof value === "string") return [value];
  return value;
  ```

- **Early returns** over nested `if`s: handle the refusals and edge cases first, then the main path, unindented.
- **Name compound conditions** before using them: `const canEdit = isOwner && !product.locked;`.
- **No clever one-liners**: no `reduce` that builds objects when a loop reads plainer, no `&&` or `||` for control flow, no `!!` or bit tricks. If a reader has to decode it, write it out.
- **Split a function when it does two jobs**, not when it passes a line count.

## Abstraction

Add an abstraction only at a real boundary (database, network, external API, the framework) or when the same logic appears a third time. Never add:

- an interface or abstract class with one implementation;
- a factory, builder or registry for one type;
- a wrapper that only passes calls through;
- a class hierarchy, option or extension point "for later".

Depth over layers: a module with a small interface hiding real work beats several thin layers. Inline a one-caller helper when the name adds nothing the code doesn't already say.

## Files and folders

A reader should guess where something lives before opening a file. Unless the project says otherwise, use this layout:

```
app/ (or src/app/)   entry, routes, jobs: wiring only, no logic or markup
modules/<feature>/   one folder per feature
  <feature>.ts       the feature's main logic
  <concept>.ts       a second concept you'd look for on its own (variants.ts)
  views.ts           rendering only; calls the logic
  client/            browser code, when there is some
  *.test.ts          next to the file it tests
lib/<area>/          code shared by features; never imports modules/
docs/                long explanations, mirroring the code folders
```

- **Names**: kebab-case, saying what the file holds (`address.ts`, `delete-expired-sessions.ts`). Never `utils`, `helpers`, `common`, `misc`, `shared` or a catch-all `types.ts`.
- **Barrels**: an `index.ts` that re-exports is allowed only as the public entry of a library in `lib/` (like `lib/ui/index.ts`). Features import the exact file.
- **Splitting**: split a file at its second concept; past ~300 lines, check whether it holds two. Make a subfolder only once it would hold three or more files. Keep nesting to three levels under `modules/` or `lib/`. These are guides, not hard limits.
- **Same shape everywhere**: every feature folder uses the same file names for the same roles, so knowing one folder means knowing them all.

## Comments

- Plain language: short sentences, everyday words, active voice.
- Each file starts with a short header saying what it does, and what it leaves to other files when that isn't obvious.
- Comments explain why (a constraint, a trade-off, a gotcha), not what the code already says.
- When a comment isn't enough, write a file in `docs/` that mirrors the code's folders, and point to it from the code with a `read further: docs/...` comment.
