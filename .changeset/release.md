---
'@plitzi/cli': patch
---

## Authoring

- **`styleVariant` is refused where its variants never land** (`style-variant-target`), as `styleSelector` is
  (`style-selector-target`): only `initialState` at `styleVariant` holds them — what `variantFrom` writes. The builder
  no longer offers it on any other target either.
