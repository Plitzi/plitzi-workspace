---
'@plitzi/cli': patch
---

`upgrade` says when the running server must restart, `check` pairs repeated elements, and a `video` honours reduced motion.

## Builder

- **The canvas and every preview paint the ground of the scheme they declare.** The frame's `body` was a fixed white
  under `.builder-iframe`'s `color: initial`, which follows the scheme: in a dark space, whatever set no colour of its
  own — Transform And Import's preview of a Markdown or plain HTML snippet, an element dropped before it is styled —
  drew white text on white. The frame now takes the browser's own ground and text for its scheme (`Canvas`,
  `CanvasText`), as a published page in that scheme does under a space that paints neither.

## CLI

- **`plitzi upgrade` and `plitzi doctor` say when the project's running server must restart.** A server started
  before an install keeps the old packages in memory: it drew its pages with them while the browser hydrated them with
  the new ones, and `page check` failed as if a fix were half done. The project's server now says at `/health` the
  version it runs (`Version`), and both commands set it beside the one installed: "the server on :3000 runs 0.39.33
  and 0.39.35 is installed: restart it" (`doctor`'s `server-runs-older`).
- **`page check`'s note on a hydration error pairs an element drawn more than once by its place.** Keyed by its id
  alone, a list's last row stood for every row and a table's header for its cells: texts that matched were said to
  differ. Repeated elements are paired first with first, a different count is said as such, and the note says that an
  attribute that differs (an id) is not a text and shows only in React's own diff.
- The README's `tmp/` no longer lists resized pictures: sdk-server keeps none since 0.39.35.

## Elements

- **A `video` with `autoPlay` stays still for a visitor who asked for less motion.** It started for everyone, while
  the carousel and the page's animations already honoured `prefers-reduced-motion`: a flow chained to `onVideoEnd` kept
  that visitor watching the whole clip. It now starts itself once the page is in the browser (muted, as before) —
  never from its markup's `autoplay`, which the browser obeys before anything can ask the visitor's preference — and
  for a visitor who asked for less motion it stays on its `poster` with its controls, and `onVideoEnd` runs at once, as
  the page's animations end at once. `reducedMotion: 'play'` starts it anyway, for a video that is the content itself
  (the builder's panel: "For visitors who ask for less motion", shown with Auto play). A published page's video
  therefore starts once the page hydrates.
