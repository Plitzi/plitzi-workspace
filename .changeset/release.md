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
