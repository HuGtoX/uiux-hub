---
name: uiux-emil-animate
description: Design an explicitly requested interaction transition, entry or feedback animation using Emil Kowalski's bundled recipes. Choose a purposeful, interruptible, reduced-motion-friendly implementation within the existing stack.
---

Start from what the transition communicates. If instant feedback is clearer, recommend no motion and explain why. Otherwise use the project timing/easing tokens first, and read the applicable recipe in [Emil's motion recipes](references/upstream/recipes.md). Pick the cheapest existing tool (often CSS), the trigger and end state, an easing appropriate to direction, and how it behaves on repeated or interrupted input. Avoid hiding essential feedback behind motion.

Produce a brief motion specification or implement it only if authorized. Include reduced-motion behavior, keyboard/focus continuity, and at least one observable check for interruption or repeat actions. Do not add Motion or a component library by default; the reference demonstrates options, not dependencies to install.
