# Sketches

A sketch is where ideas for a space are tried apart from it: pages of mockups made of the space's own elements and
tokens. Nothing on a sketch changes the space, and choosing a page for the space is the person's — never yours on your
own. Sketches live in the space, not in a project: read and write them over the MCP (`plitzi_sketches`,
`plitzi_sketch`; the operations are its guide's § Sketches), read them with `plitzi space sketch <id> [--page <page>]`.

- **Not the space**: a page the person asks for on their site is the space's (`plitzi_add_page`, `plitzi_apply`, or
  `src/space/` in a project); a sketch only when they ask for one — a mockup, an idea to try. The space's tools never
  read or write a sketch, and a sketch's write never reaches the space.
- **Read before writing**: a page in lines gives every layer and object with its `v`ersion; write against those
  versions, or the write is refused as stale. Give what you `add` an `id` of yours, and what a layer holds names it as
  `parentId` in the same write.
- **Drafts**: a page with `fidelity: 'wireframe'` (greys) or `'hand-drawn'` (pencil) is its structure alone — for a
  layout asked for before its design; switched to `design` it is the same layers and objects in the space's tokens. It
  converts as structure.
- **Light or dark**: `scheme: 'light' | 'dark'` draws one page in that scheme, every token as it is there; `null` (on
  `updatePage`) the canvas's again.
- **Sizes**: a button, link or field is at least 44px each way (`sketch-small-control`); words given a `fontSize` must
  fit their box (`sketch-text-overflow`).
- **Build as it should convert**: a layer for what belongs together; a `row`, `column` or `grid` layer for what sits side
  by side — a free layer of loose objects is laid out by guesswork when it becomes the space's. Use the space's tokens
  (`primary`), classes and components by name; real words, never `{{ }}`.
- **You are held to every check**: a write with a `sketch-*` problem is refused whole, each with what to write instead
  (`npx plitzi explain <code>`). A check of how a page reads (`sketch-covered`, `sketch-contrast`…) you break on purpose
  passes with an intent on that object: `intents: { 'sketch-covered': 'the headline sits on the photo' }`.
- **Pictures**: place the space's own media (`src`); a sketch's own pictures are the person's, and never reach the
  space — a converted page gets an empty image there, and `image-without-picture` holds publishing until it is set.
- **When the person chooses a page**: `plitzi_sketches { sketchId, pageId, convert }` gives it as an `addSpec` and the
  steps after it; lay out what it keeps `positioned` with `layouts`, as you see the page should adapt.
- **A page into a component**: the person decides — a new component, or one of the space's updated (the one a page was
  taken from, written back where it changed; any other has what it holds replaced). Mark it with `converted {
  pageId, componentId }` once it is written; a page made a page of the space says `spacePageId`.
