---
name: ui-implement
description: Implement a scoped frontend UI change with the project's existing components, tokens and interaction contracts. Use for small visual changes or after an approved design, not for a read-only review.
---

Locate the closest existing implementation and styling rules before editing. Prefer an existing token or local variant over introducing a competing value or changing a shared primitive just to fix one consumer. Preserve user work, business behavior, and supported platforms. Do not install dependencies or rewrite shared design conventions to complete a small UI task without explicit agreement.

For behavior changes, handle states and focus within existing component contracts. Run the lowest-cost check that can catch a regression. If implementing an approved page or flow, keep its acceptance checks available to `ui-verify`. If the task is tiny, don't add an unnecessary design or audit phase; still report applicable checks and remaining limits.
