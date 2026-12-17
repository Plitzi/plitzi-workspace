---
'@plitzi/cli': patch
---

## Authoring

- **A class switched from data is refused where it cannot land**: a binding running `styleSelector` outside
  `initialState` at `styleSelectors.<key>` (`style-selector-target`), and a `style` binding onto something that is no
  CSS property (`binding-style-target-unknown`). Both were saved, styled nothing and wrote `style="base:…"` into the
  page. The class is switched in `initialState` at `to: 'styleSelectors.base'`; `styleSelector`'s description and the
  MCP guide say what `to` each category takes.

## Builder

- **A binding written by an agent opens and saves in the builder**: one with no condition (as the MCP, authoring and
  a binding saved untouched here write it) took the builder down at its condition step — the form put an empty object
  in its place, which the query builder could not draw. A condition with no rule is not written either.
- **A transformer is offered only where it lands**: `styleSelector` in `initialState` at a slot's class
  (`styleSelectors.<key>`), never on a CSS property — the same rule authoring refuses it by (`transformerFits`,
  `@plitzi/sdk-shared/dataSource`). One a binding already runs stays listed, to be seen and changed.

