---
'@plitzi/cli': patch
---

`plitzi space lint` says where a space is written longer than it needs, and `--fix` writes it shorter — kept only where
the space authors to the same documents.

## CLI

- **Four new codes in `plitzi space lint`**, each fixable: `longhand-css` (the longhands one shorthand writes, spelled
  one by one in its order), `longer-style-shape` (`{ css: rules }` or `{ desktop: rules }` alone), `main-attribute-in-bind`
  (an element's `content`, `src` or `href` bound in `bind` where `from` and `as` say it) and `plain-bind-array` (the
  array where the map `{ attribute: source }` says it).
- **`repeated-elements`** says where the same element tree — eight lines or more — is written again with other words:
  one function that takes what differs writes the same elements. No fix: naming it is the author's.
- **`plitzi space lint --fix`** writes the fixes findings carry, pass after pass, formatted as the project formats. The
  documents the space authors to are read in a fresh process before and after, and must be identical: otherwise every
  file goes back and each is tried alone; a file whose fixes would change the space is named and left as it was. A
  report says which findings are `fixable`.
- **`plitzi plugin add` and the welcome template write comments that say why**, in a line: the declaration is data the
  build reads, the panel only the builder loads, `className` the runtime's — no line restating what the next one does.
  The authoring skill's review checklist asks the same of every comment a space carries.

## Authoring

- **`shorthandFolds(rules)`, `longerStyleShape(spec)` and `shorterBindings(element, bindings)`** say how a rule set, a
  style and an element's bindings are written shortest with the document the same — each proven against the expansion
  and the binding order authoring writes with. `MAIN_ATTRIBUTES` is exported: the attribute `from` binds per type.
- **The decompiler writes the shortest form** (`plitzi create --from`): an element's main attribute as `from`/`as`, and
  every shorthand `shorthandFolds` proves — the borders' sides, `inset`, `overflow` and a `calc()` among them.
- **The welcome template writes its plugin's host with plain `css`**, and its theme with shorthands.
