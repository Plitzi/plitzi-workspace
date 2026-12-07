---
'@plitzi/cli': patch
---

The builder's frames paint the ground of the space's scheme, so a dark space's unstyled text is no longer white on white.

## Builder

- **The canvas and every preview paint the ground of the scheme they declare.** The frame's `body` was a fixed white
  under `.builder-iframe`'s `color: initial`, which follows the scheme: in a dark space, whatever set no colour of its
  own — Transform And Import's preview of a Markdown or plain HTML snippet, an element dropped before it is styled —
  drew white text on white. The frame now takes the browser's own ground and text for its scheme (`Canvas`,
  `CanvasText`), as a published page in that scheme does under a space that paints neither.

## CLI

- The README's `tmp/` no longer lists resized pictures: sdk-server keeps none since 0.39.35.
