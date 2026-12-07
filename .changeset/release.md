---
'@plitzi/cli': patch
---

sdk-server resizes no picture any more: `images`, `/_plitzi/img` and the image element's `sizes` and `resize` are gone.

## Server

- **`images` is gone from `createServer`'s options, and `/_plitzi/img` with it.** The server fetched, resized and kept
  pictures of the hosts it was given, with `sharp`. Plitzi never served it, and a deployment that wants pictures
  resized does it better before them: ask the picture's host for the size it is drawn at (`w=` on most image hosts), or
  put an image CDN in front. `SSRImagesConfig` and `sharp` (an optional peer) went with it. **To do:** remove `images`
  from `src/config/serverOptions.ts`, and `sharp` from the project if nothing else uses it — `plitzi upgrade
  migrations` names each place.

## Elements

- **A `blockHtml`'s scripts run once, may wait for consent, and say when the page's policy stops them.** A third
  party's snippet — a tag, a widget — ran twice: once as the browser read the page's HTML, again when the block,
  hydrating, inserted its `<script>`s to make them run (a tag counted every visit twice). The block now draws its
  markup without its scripts, on the server and in the browser, and runs each once when it is on the page, in the
  order written (`async`/`defer` at once), never in the builder. `consent` (`analytics`, `marketing`, `preferences`)
  holds them until the visitor allows that kind of cookie in the site's `cookieConsent`, as `embed` and `video` wait. A
  domain whose script policy is enforced runs none of them — that is what it is for — and the block says so in the
  console and on itself (`data-plitzi-scripts="blocked-by-policy"`, `"waiting-consent"` while it waits). The builder's
  panel has the consent select.

- **The `image` element takes no `sizes` nor `resize`.** Both were read only by that resizing: an image draws its own
  `src`, with no `srcset`. The builder's image panel has no Sizes field. **To do:** remove both from `image(…)` in a
  project's source (`plitzi upgrade migrations` names each); a stored space that holds them is told by its lint.

## Workspace

- The desktop app (`apps/desktop`) is removed: frozen until the web product has traction, it moved with every change
  it consumed. The guides are in English alone (`docs/es` and `README.es.md` removed).

## Builder

- **Transform And Import reads every format the server does, and inserts what sdk-authoring wrote.** It asks
  `POST /utils/import` (plitzi-sdk-server) instead of `/utils/transform-to-schema`: the picker lists the server's
  formats (`GET /utils/import/providers` — HTML, HTML + Tailwind, HTML + Bootstrap, Markdown, Webflow) after "Detect
  the format", the preview draws the snippet sdk-authoring wrote, what was left behind and what the linter says are
  shown under it before anything is inserted, and the families its style names are added to the space's fonts.
