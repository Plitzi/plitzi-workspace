---
'@plitzi/cli': patch
---

## Shared

- **Plitzi's mark, drawn again**: a P built from three pieces — the stem, and its bowl in two — for the three ways into
  one live document (the code, the builder, the agents), on the brand's violet. It replaces Font Awesome's stacked
  layers wherever the mark is drawn: the favicon of a space that names none, the builder's bar, a static deploy. Its
  geometry is exported (`PLITZI_MARK_PIECES`, `PLITZI_MARK_TONES`) with `plitziMarkSvg({ tile })` — the tile in any
  colour, `currentColor` to follow a page's scheme — and `plitziGlyphSvg({ ink })`, the P alone in one ink.
  `PLITZI_MARK_SVG` and `PLITZI_MARK_DATA_URL` keep their names.

## Elements

- **A link to a section of the page shown follows the reader**: an "On this page" or a one-page menu (`hash`) is
  current while its section is the one being read — the last whose top has passed a quarter of the window, or its
  `scroll-margin-top`, among two or more sections; the last on screen at a page's foot — announced as the reader's
  place (`aria-current="location"`), dressed by the same `current` state. It was never current, or only while the
  address named its section. One reader a document, measured once a frame on scroll; a section holding the others (the
  main content a skip link lands on) is never one of them, and until the browser has measured the page the address
  says it, as before.

