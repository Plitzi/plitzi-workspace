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
