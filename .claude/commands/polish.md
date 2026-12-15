---
description: One craft pass — states, hierarchy, keyboard, details. Add "figma" to round-trip through Figma.
disable-model-invocation: true
---
Do a craft pass on the current screen. $ARGUMENTS

**Default:** Check, then fix: empty, loading and error states; visual hierarchy (one clear primary action); spacing rhythm; type scale; focus states and keyboard flow; copy that reads like a real product; and, for AI output, confidence and source cues plus easy edit and undo.
Make at most 5 changes. List them, run the app, and commit "polish: <what>".

**If the arguments include "figma"** (round trip, about 10 minutes in total):
1. **Push:** rebuild the current screen in a new Figma file in my drafts as editable layers, not a screenshot. Use the app's font, its colour tokens from `app/globals.css` as variables (Light and Dark, with code syntax `var(--token)`), and local components for anything repeated. Show the starting state of the screen with real seed data. Take one screenshot to check it matches the running app, then give me the frame link and stop.
2. **I edit in Figma** and paste the frame link back.
3. **Pull:** read the frame and diff it against what you pushed (text, colour bindings, spacing, sizes, visibility). List each change you found, and flag anything that looks accidental instead of applying it.
4. **Apply** only the intended changes, using existing tokens and components. A new colour becomes a new token in `globals.css` with a dark-mode value, which you flag as your guess. Don't touch behaviour that only lives in code (hover, keyboard, sticky, responsive).
5. Run the app, compare it with the Figma screenshot, and commit "polish: apply Figma edits (<what>)".
