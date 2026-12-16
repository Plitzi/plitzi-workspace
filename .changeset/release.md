---
'@plitzi/cli': patch
---

## Server

- **The platform's maintenance is drawn as the server answers it**, its message and its end said: its 503 says
  `X-Plitzi-Maintenance: platform`, and a page's offline worker no longer draws over it the copy it kept of the space's
  own page — which came without its stylesheets, the body's margin first. Drawn for a server gone, that copy keeps its
  look: its stylesheets are the worker's kept ones while a proxy answers 502, 503 or 504 in the server's place.

## Authoring

- **Style variables are held to the shapes the page reads**: a category that is none (`colors`), a name no `var(--…)`
  reads (`--gap`, `card gap`), or a value that is no CSS value (a number, empty, a scheme other than default, light
  and dark) is refused — `style-variable-category`, `style-variable-name`, `style-variable-value` — on the space's
  variables and on each selector's own. One rule (`styleVariableProblems`, `@plitzi/sdk-shared/style`) for authoring,
  the MCP and the platform's store. `StyleVariableValue` is text or text per scheme: a number no longer type-checks,
  and `STYLE_VARIABLE_CATEGORIES` is exported.

- **A space variable of a type that is none, or holding a value its type does not, breaks the document**:
  `INVALID_VARIABLE_TYPE` and `VARIABLE_VALUE_TYPE` (`validateSchema`), held at every save. `SCHEMA_VARIABLE_TYPES`,
  `isSchemaVariableType` and `schemaVariableValueKind` (`@plitzi/sdk-shared`) are the one list of types and what each
  holds.

- **A colour is an object of its schemes**: `StyleVariables['color']` is `Record<string, StyleThemeValue>` —
  `{ default, light?, dark? }` — so a bare `"#3e6a39"` no longer type-checks. A document that holds one is reported
  (`color-variable-not-object`) and fixed as its `default` by `fixSpace` — `plitzi space fix`, the builder's Fix
  issues — with the same CSS. `colorVariable` and `asColorVariable` (`@plitzi/sdk-shared/style`) write one; a tenant's
  brand and a sketch's tries are written so. `ELEMENT_FIXABLE_CODES`: the fixes an editor makes in passing.
  `colorVariablesAsObjects` (`@plitzi/sdk-shared/style`): a space's variables with every colour as an object, and the
  names of those that were bare — what a store holds itself to as it writes.

## MCP

- **`upsertStyleVariable` refuses a name with its `--` and a value that is no CSS value** (a number, empty, a scheme
  other than default, light and dark), naming the shape to write; the guide says it.
- **`upsertVariable` refuses a type that is none, and a value or sub-value its type does not hold** (`5`, not
  `"5"`; `true`, not `"true"`), naming the shape to write.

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

- **Switches and checkboxes in forms show and keep their field's state** (`@plitzi/plitzi-ui` 1.6.52): a style
  variable's "Per theme", and a schema variable of type switch or checkbox, opened with what they hold and saved it.
  A schema variable's switch or checkbox is drawn at its own size: given the row's width, its track was 0 px wide.
- **An edit comes back to the builder that made it no more**: the builder's id among a space's sessions is there from
  its first render. Made after it, the live stream was opened under an older id and every edit was handed back to its
  own builder — a space variable added was listed twice until the page was loaded again.
- **A runtime waiting for its code says why**: Runtime → Environments reads "Waiting to start" and says whether Plitzi
  is under maintenance, the environment is, or the platform is out of reach — since when, and how many times it asked —
  where it read "Starting" for as long as it waited.

- **A colour variable written once for every theme shows its swatch**: Variables → Style drew a colour only when it had
  a value per theme, so one an agent wrote as `"#3e6a39"` showed nothing until its form saved it again — and the form
  opened it empty, so saving it lost the colour. Both read it as its default now, and Fix issues keeps it as one.

- **Working on a branch, the sidebar marks where its work is**: a dot on each panel that holds something the branch
  changes — Pages and Layers for its elements, Variables for its tokens and variables, Advanced style for its classes,
  Assets for its fonts, Server for its code, Settings — read again as the space changes.
- **Branches: each point of the graph opens to what happened there** — what that change changed, a line each, or
  every change a folded row or a merge stands for — the lanes pushed down with it. On a branch's card, **See changes**
  opens the list of what it changes in place, and **Compare** sets it beside the draft (See changes did that before).
- **A comparison lists what the branch changes**: "What it changes", beside the elements it outlines — in the
  preview's Compare and in a comparison of its own tab — so the styles and variables that outline nothing are said too.

- **Every style variable shows and keeps what it holds**: a shadow, spacing or custom value per scheme (a deeper
  shadow in the dark) drew nothing in Variables → Style and opened empty, so saving it lost it — it is drawn per theme
  and edited so ("Per theme"); a colour kept as its default alone saves without inventing light and dark.
- **A space variable is saved as its type holds it**: the form edited every value as text and saved `"5"` for a
  number and a switch's state as text — refused under 3 characters too. Each is saved as a number, a boolean or text,
  its sub-values with it.

## Shared

- **`SpaceAddVariable` sends a variable's value as JSON** (`$value: Json`), as `SpaceUpdateVariable` did: a number or a
  switch's state is sent as it is, which a `String` refused. A server answering the builder's documents takes `Json`
  for `SpaceAddVariable`'s `value` and for `SpaceVariable`'s and its sub-values' `value`.

- `SpaceRuntimeEnvironment.waitingFor` (`SpaceRuntimeWaiting`): why a runtime starting waits for its code, as it said
  when it last asked; asked for by `SpaceRuntimeQuery`.

- `BranchOutcome` and `BranchRefusal` (`@plitzi/sdk-shared/branches`): a branch made, updated, merged or removed — or
  refused, with why.
- `BranchChange.lines` (each change of a branch, what it changed — `BRANCH_CHANGE_LINES_MOST`) and
  `BranchComparison.kinds` (what kinds of the space a branch changes), asked for by `SpaceBranchesQuery` and
  `SpaceBranchCompareQuery`.
