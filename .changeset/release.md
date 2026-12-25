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

## Self-hosted server

- **A project's terminal says what to improve once, with its fix** (`@plitzi/sdk-server`): a list at its foot — what it is,
  where, how often, what to change — in place of lines said again and again. Outside a terminal each is one line. Log
  lines carry the time; `--verbose` adds the trace.
- **The banner says the rest**: what `served as production` changes and the address to register with OAuth providers were
  loose lines under it. Each network address is on its own line.
- **WebAssembly is allowed with one word**: `security.contentSecurity: { 'script-src': ["'wasm-unsafe-eval'"] }` adds it to
  what the page's scripts may do. It used to turn them into a list, which stopped other scripts.
- **Fixed**: `UnsupportedWarning: The provided connection header is not valid` on every live stream over HTTPS; the
  addresses of a virtual machine or a container are neither offered to open nor missed in the certificate; `NODE_ENV is
unset` told whoever was developing with `devMode: false` to start in production.
- `serverLog.advise` (`@plitzi/sdk-kernel/log`) for a deployment's own.

## CLI

- **`plitzi doctor` reads the running server**: what it says to improve is under `server`, with its fix. Every error and
  warning of the doctor now has a `fix`.
- **A new project starts with nothing to improve**: the welcome space has its maintenance and unavailable pages, and every
  template a picture for its shared links (`public/assets/share.png`), to replace with your own.
- **`plitzi create --template catalog` starts again**: since 0.39.44 its copy left out `pages/standalone.ts`, which its
  space imports. A project made since then needs that file: create another and copy it.
- **A file the space names and the site does not have is said** (`site-file-missing`): `favicon`, `shareImage`, `seoImage`,
  an image, a video or a `.json` query naming what `public/` lacks — its capitals too, which macOS forgives and Linux does
  not. The project's author, its terminal and `plitzi verify` say it; `publicFiles` (`@plitzi/sdk-authoring/node`) reads
  the folder for a script of your own.
- **`plitzi doctor` follows the space's imports in a project with no server too**: a file one names and the project does
  not have is `import-unresolved`, as it was with a server.
- **`plitzi page check` and `verify` say how to fix what they found**, each code once under the pages (`fixes` with
  `--json`), and `plitzi explain <code>` the same.

## Builder

- **Sketches name each shortcut as the keyboard has it** (`@plitzi/plitzi-builder`): on Windows and Linux its menu,
  ⌘K, tooltips and confirmations say `Ctrl+Shift+G`, `Del` and `Ctrl+Z`, where they showed a Mac's `⇧⌘G`, `⌫` and `⌘Z`.
  Saving in the Data and Functions panels says `Ctrl+S` too. The keys themselves are the same.
