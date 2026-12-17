---
'@plitzi/cli': patch
---

## Authoring

- **A class switched from data is refused where it cannot land**: a binding running `styleSelector` outside
  `initialState` at `styleSelectors.<key>` (`style-selector-target`), and a `style` binding onto something that is no
  CSS property (`binding-style-target-unknown`). Both were saved, styled nothing and wrote `style="base:…"` into the
  page. The class is switched in `initialState` at `to: 'styleSelectors.base'`; `styleSelector`'s description and the
  MCP guide say what `to` each category takes.
