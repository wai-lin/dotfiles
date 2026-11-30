# UI checklist

## Feedback

- Every action gives feedback: a toast, an inline message, or a visible change. Nothing happens silently.
- Buttons that start slow work show they're busy and can't be pressed twice.
- Only destructive or irreversible actions ask for confirmation, and the dialog names what will be lost ("Delete variant Red / XL?"). Everything else just happens; offer undo where it's cheap.

## Forms

- Every input has a visible label; placeholders are examples, not labels.
- Errors appear next to the field they concern, say how to fix it ("Use at least 8 characters"), and keep what the person typed.
- A refusal from the server shows inside the form that caused it.
- Use the right input type and autocomplete (`email`, `tel`, `numeric`) so phones show the right keyboard.
- Submitting with Enter works; the main button is clear.

## States

- Every list or data view has a loading, an empty and an error state. The empty state says what goes here and how to add the first one.
- Nothing jumps while loading: reserve space for images, async content and late-arriving text.

## Copy

- Plain language: short sentences, everyday words.
- Buttons say what they do, as a verb and object: "Save product", not "Submit" or "OK".
- Errors say what happened and what to do next, without blame or codes alone.

## Mobile

- Lay out for 375px first. No horizontal scroll at any width.
- Touch targets at least 44 by 44px, with space between them.
- The main action is within thumb reach on a phone.

## Accessibility (WCAG 2.2 AA)

- Semantic HTML first (`button`, `a`, `label`, `nav`, headings in order); ARIA only where HTML has no element for it.
- Every control works with the keyboard, in a sensible order, with a visible focus ring.
- Dialogs trap focus, close with Escape, and return focus to what opened them.
- Text contrast at least 4.5:1 (3:1 for large text and UI parts).
- Color is never the only signal: pair it with text or an icon.
- Images have useful `alt` text, or empty `alt` when decorative. Icon-only buttons have an accessible name.
- Respect `prefers-reduced-motion`: no essential information in animation.
