# Minimum contracts

## Router intent

The host agent supplies one object on stdin to `scripts/route.mjs`; `--check` only checks the registry and registered files. For PowerShell and non-ASCII input, use a UTF-8 pipeline or a file fed to stdin with a tool that preserves UTF-8.

| Intent | Meaning |
| --- | --- |
| `none` / `unclear` | No UI work, or one clarification is needed before choosing a flow |
| `project-init` | Establish or refresh project design baseline |
| `tiny-ui` | Local visual or copy adjustment with no new behavior |
| `new-page` / `existing-ui` | Add a screen, or change existing page UI behavior/layout |
| `complex-ui` | Significant interacting states, keyboard flows, or recovery risk |
| `review-only` / `verify-only` | Read-only critique or verification without implementation |

`reason` must explain the task evidence, not repeat the label. `reviewEvidence` is optional only for `new-page` and `existing-ui`; it inserts a registered review step. Unknown inputs and arbitrary added workflows are rejected; unavailable Skill IDs cause a `blocked` response at the module boundary. Behavior is proposed via `ready`, `skip`, `clarify`, or `blocked`; this output does not invoke Skills.

```json
{ "intent": "existing-ui", "reason": "Add keyboard operation to the current selection UI", "reviewEvidence": "Focus must return to the initiating row" }
```

### Original Skill selection (v0.4)

Use one `focus` object with `kind` and a nonempty `evidence` string. `visual-baseline` selects the original UI UX Pro Max after initial discovery and before the design proposal. `design-research` selects it before implementation when the agent needs concrete UX, design-system or framework guidance not answered by current project standards. `visual-direction` selects Taste for a public landing/marketing surface. `visual-critique` selects Impeccable for deeper review. `motion-design` and `motion-critique` select the two original Emil Skills. A specialist review occupies the review slot instead of duplicating generic review; read-only review never adds implementation. Missing selected Skills block rather than falling back to a partial substitute. The `file` in an original workflow entry is the absolute path to its actual `SKILL.md`; `runtime` is its required tool. Core Skill paths are relative to the Hub runtime root.

```json
{"intent":"new-page","reason":"Add a form with multi-step validation","focus":{"kind":"design-research","evidence":"The project has not defined keyboard focus and error feedback for multi-step validation"}}
```

## Project assessment and proposal

`facts` maps topic names to `{ "state": "documented", "value": "...", "source": "README.md" }`, `{ "state": "confirmed", "value": "..." }`, or `{ "state": "unknown" }`. Missing topics are unknown. Documented facts require a repo-relative file; actual claims about those files are reviewed by the agent. Confirmed facts are user decisions, not guesses. No fact is needed on a topic that can be deferred. The four core topics are `positioning`, `audience`, `coreFlow`, `experience`. Conditional topics are `density`, `motion`, `devices`; set `needs` only for a topic with a material decision pending. `conflicts` maps a topic to a short description and reopens the question even if a fact previously existed; remove the conflict only once resolved.

A proposal is JSON with `schemaVersion: 1`, `mode: "read-only" | "write-proposed"`, `project` and `category` labels, the `assessment` object, `capabilities` as distinct `{ name, disposition: "reuse" | "prepare" | "defer", why }` items, `decisions` of `{ title, rule, why, source? }`, and `checks` as a nonempty list of observable checks. See the [Dashboard example](../examples/pilots/dashboard-proposal.json). The preview validates required facts and local sources, prints the proposal and exact destination files, and calculates a fingerprint binding the target and proposal content. A fingerprint is a stale-preview check, **not proof of user authorization**. The agent must obtain confirmation before applying. Existing `docs/uiux` blocks all creation in v0.1; partial writes are reported and never auto-cleaned. This is a local helper for a stable checkout, not a security boundary against a separate process actively replacing directories.
