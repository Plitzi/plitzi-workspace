---
'@plitzi/cli': patch
---

## Server

- **The platform's maintenance is drawn as the server answers it**, its message and its end said: its 503 says
  `X-Plitzi-Maintenance: platform`, and a page's offline worker no longer draws over it the copy it kept of the space's
  own page — which came without its stylesheets, the body's margin first. Drawn for a server gone, that copy keeps its
  look: its stylesheets are the worker's kept ones while a proxy answers 502, 503 or 504 in the server's place.

## Authoring

- **A colour is an object of its schemes**: `StyleVariables['color']` is `Record<string, StyleThemeValue>` —
  `{ default, light?, dark? }` — so a bare `"#3e6a39"` no longer type-checks. A document that holds one is reported
  (`color-variable-not-object`) and fixed as its `default` by `fixSpace` — `plitzi space fix`, the builder's Fix
  issues — with the same CSS. `colorVariable` and `asColorVariable` (`@plitzi/sdk-shared/style`) write one; a tenant's
  brand and a sketch's tries are written so. `ELEMENT_FIXABLE_CODES`: the fixes an editor makes in passing.

## MCP

- **`upsertStyleVariable` refuses a bare colour**, saying the object to write — the guide taught that a value "may be
  one string", and agents wrote colours the builder could not show. The guide says the shape now.

- **`plitzi_branches`**: an agent lists the space's branches with their latest changes, compares one with the draft,
  makes one, brings it up to what the draft changed since, merges it once a review approves it as it is, and removes
  it — through the platform's own rules, refusals answered as data with a `code`. It could only work on a branch a
  person had made before.
- **A dry run's look draws the batch's own classes**: `plitzi_apply` with `dryRun` and `look` drew a new element
  without the class the same batch made — the page draws the compiled stylesheet (`style.cache`), and the preview kept
  the stored one. It is compiled from the batch's style now, as a save compiles it.
- `authoring.branches` is a group now: `open` (what it was — the open branches an agent's `branch` is checked
  against) beside `list`, `compare`, `create`, `update`, `merge` and `remove`. A host that gave it as a function gives
  `{ open }` and the rest.

## Builder

- **A runtime waiting for its code says why**: Runtime → Environments reads "Waiting to start" and says whether Plitzi
  is under maintenance, the environment is, or the platform is out of reach — since when, and how many times it asked —
  where it read "Starting" for as long as it waited.

- **A colour variable written once for every theme shows its swatch**: Variables → Style drew a colour only when it had
  a value per theme, so one an agent wrote as `"#3e6a39"` showed nothing until its form saved it again — and the form
  opened it empty, so saving it lost the colour. Both read it as its default now, and Fix issues keeps it as one.

## Shared

- `SpaceRuntimeEnvironment.waitingFor` (`SpaceRuntimeWaiting`): why a runtime starting waits for its code, as it said
  when it last asked; asked for by `SpaceRuntimeQuery`.

- `BranchOutcome` and `BranchRefusal` (`@plitzi/sdk-shared/branches`): a branch made, updated, merged or removed — or
  refused, with why.
