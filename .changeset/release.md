---
'@plitzi/cli': patch
---

A page's line height is a ratio.

## A text given another size keeps its line in step

- **The page's `line-height` is `calc(16 / 14)`**, not `16px`. A length is inherited as it is: every text given a larger
  size and no line height of its own sat on a 16px line, its glyphs taller than the line, and cut off wherever its box
  hid what overflows — a salon's name in a header, with an ellipsis, lost the foot of its letters. The page's own 14px
  text keeps the 16px line it always had; a smaller text's line closes up and a larger one's opens with it. A space
  that sets its own line height anywhere it matters is unchanged.
