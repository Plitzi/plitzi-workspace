---
'@plitzi/cli': patch
---

## Redirects

- **A space sends its old addresses to where their pages are** (`settings.redirects`): `{ from, to, status? }`, `to` a
  page's id — which it follows when the page moves again —, an address or another site's. 302 unless `status: 301`;
  `/blog/{{slug}}` and `/old/*` take many at once, and the visitor's `?query` goes along. A page always wins over a
  redirect from its address. The server answers before drawing anything, and a link inside the site goes straight there.
- **Moving a page adds its redirect by itself**: its address, its folder, its folder's address or the home, in the
  builder and over the MCP, which say it as they do it, with the way to have none. A branch's are
  added as it is merged.
- **Builder**: Settings → Redirects lists them, adds, edits and removes them, and says what keeps one from working. The
  Pages panel marks each page that receives any. A page's address is saved with Enter or on leaving the field, no longer
  at each letter.
- **MCP**: `upsertRedirect` and `deleteRedirect`, and `redirect: 301 | 302 | false` on `upsertPage` and `upsertFolder`.
- **Authoring**: `redirects` on the space, kept by `push` and `pull`, and warned of when one goes nowhere, comes round,
  is written twice or is covered by a page. `plitzi space push` says which addresses it left with nothing leading on.

## Builder

- **Sketches name each shortcut as the keyboard has it** (`@plitzi/plitzi-builder`): on Windows and Linux its menu,
  ⌘K, tooltips and confirmations say `Ctrl+Shift+G`, `Del` and `Ctrl+Z`, where they showed a Mac's `⇧⌘G`, `⌫` and `⌘Z`.
  Saving in the Data and Functions panels says `Ctrl+S` too. The keys themselves are the same.
