---
'@plitzi/cli': patch
---

## Shared

- **Plitzi's icon is named by its drawing**: the tab of a space that names no icon points at
  `/_plitzi/favicon.svg?v=<fingerprint>` (`DEFAULT_FAVICON`), the fingerprint of the mark's own drawing
  (`PLITZI_MARK_VERSION`). A new mark is a new address: after the mark was drawn again, a CDN's edge and the browsers
  kept showing the old one for a day under the address it always had. `DEFAULT_FAVICON_PATH` is the address alone.

## Server

- **The icon under its fingerprint is kept for good** (`Cache-Control: public, max-age=31536000, immutable`); asked
  without it, or by an older one — a page cached from before — it is today's drawing, kept for a day as before.

## Agents (MCP guide, skills)

- **What agents are taught caught up with the last releases**:
  - a link to a section of the page shown is `aria-current="location"` while that section is read;
  - a batch is refused for what it breaks anywhere, and every element it writes is checked, a tree's children however
    deep;
  - `styleSelector` and `styleVariant` bindings land only at their own targets;
  - standard CSS the style inspector does not edit goes in `customCss`, under the class;
  - a schema variable holds what its type does (`5`, never `"5"`, for `number`);
  - a picture no class gives a width is drawn 140px wide (`image-default-width`);
  - a Markdown picture names what it shows (`![…]`);
  - suggestions are the agent's call: take one that tidies, ask before one that reshapes.
- **Authoring codes**: `first-image-not-prioritized` and `images-not-lazy` say they look in the block a page opens
  with; `repeated-shape` says the same sections on mostly the same pages come as one suggestion.

## Builder

- The motion summary names the header's wand as what holds the motion still, not a pause glyph.
