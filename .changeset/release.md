---
'@plitzi/cli': patch
---

## Server

- **The Google Fonts mirror reads `&amp;` as `&`**: a crawler that reads a page's head without decoding it (Facebook's
  link previews) asked `/_plitzi/fonts/google/css2?family=…&amp;family=…` and was answered 400; it now gets the page's
  own stylesheet, the same one kept once.
