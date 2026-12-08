---
name: ui-verify
description: Verify an implemented UI flow in a real browser using existing project tooling and observable behaviors, or clearly report what remains unverified. Use for new screens and behavior changes, not as a substitute for design.
---

Use approved local fixtures and the project's existing browser harness before adding tooling. Cover the user action and visible result, then relevant loading/empty/error recovery, keyboard/focus, and the viewport scope required by the project. Assert specific UI state or behavior; a screenshot or successful build alone is not interaction verification. Save evidence only in the authorized location. If browser execution is not authorized or tooling is unavailable, stop at the allowed static checks and list exact remaining browser cases. Do not start a server, call a live provider, change data, or edit a read-only target as a verification shortcut.
