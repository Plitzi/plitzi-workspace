---
'@plitzi/cli': patch
---

## Builder

- **plitzi-ui 1.6.54: one even scale of sizes**: controls side by side are 26, 32 and 38px at `xs`, `sm` and `md`, the
  same in every one (a badge, a select, a colour picker stood 2 to 8px taller than the button or input beside them, and
  `md` fields spoke in 16px words); a list's rows, tabs and an accordion's headers step 24, 28, 32px; an alert has a
  field's room at its sides.
- **The header's controls are one height, 32px**: the search, the zoom and the issues button stood 28, 26 and 28px
  among 32px groups, with corners of their own.
- **`fontsFromCss`, `fallbackForFamily` and `FontCatalogLookup` are gone from `@plitzi/sdk-shared/style`**: they read
  the font families another tool's CSS names, for the retired importer — nothing else used them.
- **Transform And Import is retired**: the canvas header's button and its panel (`modules/Transformers`), and the
  server's `POST /utils/import` behind it, are gone. A page from elsewhere comes in through an agent: `page import` (an
  `.html` and the rules its classes draw), `tw()`, the `markdown` element, the Webflow MCP — the skill's
  `from-elsewhere.md`. Sketches draws its preview itself.
- **Following stops when the person moves on their own**: scrolling the canvas (a wheel, a finger, a key that moves the
  page), pressing in it, or opening another page took the canvas from under the follow, which pulled it back the moment
  whom it followed moved. Each of these now stops the following, as Escape and the bar's Stop do.

- **A plan's notice keeps its distance from the panel's edges**: in Connectors and Functions it sat flush against
  them, and in Connectors it took the section's height, pushing the list down. It is now inset as the panels' other
  notices are, and Connectors holds it above its page.
- **No catalog of Google fonts is no error**: the Fonts panel asked `/fonts/catalog` on every open and keystroke, and a
  deployment with no Google key answered 503 — a red line in the console each time. The server now answers that it has
  no catalog, and why (`no-api-key`, or `upstream-failed` for a key Google refuses); the panel says which, and asks no
  more while it is open.

- **A disclosure on the canvas opens for the work done in it**: every disclosure was drawn open while the space was
  edited, so a menu floating over the header hid the page under it the whole time — an agent at work anywhere else
  left it there. It is now drawn as saved, and open while what is selected is in it, or while the agent the person
  follows works in it. Pressed in the preview, a disclosure no longer closes as it opens.
- **One height in a row**: the header's plan pill and its Upgrade button, and a font's source beside its buttons (a
  neutral pill now, not a green check), stand as tall as each other.

- **Usages narrows and orders instead of scrolling**: its kinds are tabs with how many there are, what nothing uses a
  chip with its count (the note on what "unused" can know behind an info mark), and a list ordered by name or by how
  much each is used. Classes take the width they have rules at — desktop, tablet, mobile.

## Elements

- **A link to a section is current only while the page is at it**: a one-page menu's links all lead to the page shown,
  each to a section of its own (`hash`), and every one of them was `aria-current` and lit as `current`. A section the
  link names now has to be the one shown, as a query it names already had to.
- **A `text` is a `<span>`, with a `subType` for what its words are**: it was a `<div>` styled inline, so a sentence
  written the natural way — a `p` of a text, a link and a text — was closed out of its paragraph by the browser, and
  the page failed to hydrate. It is now a `span`, or the phrase tag its `subType` names: `strong`, `em`, `b`, `i`,
  `small`, `mark`, `code`, `kbd`, `samp`, `abbr`, `cite`, `q`, `dfn`, `del`, `ins`, `s`, `u`, `sub`, `sup` — offered in
  its settings as **Tag**. It looks the same; a stylesheet that targets `div.plitzi-component__text` no longer matches.

## Authoring

- **`image-without-alt` reads a `markdown`'s pictures**: one written `![](src)` says no words to a screen reader, and no
  check read the pictures a Markdown document draws. Said with the words it needs between the brackets
  (`markdownImages`, `@plitzi/sdk-shared/schema`, reads them as the renderer does, outside code).
- **`page-path-unknown` reads `internal` links**: a path written as one (`/signup`) is authored `mode: 'internal'`,
  which the router follows in place as a page's — the check read page mode alone, and never said a `/path` no page
  answers. The 404 page authoring adds leads home only when a page answers there; the `from-tailwind` recipe linked to
  a page it did not have.
- **`explain <element>` says what it is drawn with**: before any class of the space — a heading's margins, an `h1`'s
  size — since a page has no reset besides; read off each declaration's default style.
- **`id-taken` tells two names from one helper run twice**: two elements written by two lines of the code are two
  names alike — give one a name of its own, both lines named; one line run twice is still `scope()`. A refused second
  element no longer takes the first one's place in what fixes read the source by.
- **A page from elsewhere** (skill reference `from-elsewhere.md`): HTML and its stylesheets through `page import`'s
  `styles.json`, Tailwind through `tw()`, Markdown as a `markdown` element, Webflow's clipboard and MCP, other tools'
  breakpoints on Plitzi's three ranges, and no reset. The cheatsheet gains `markdown()` and `settings`; its pointer to
  the recipes is fixed; `efficiency.md`'s `elements` example takes `base`, as authoring does.
- **`tw()` v3 draws no border colour for `border-0`**.
- **`image-default-width`, a suggestion**: a picture no class gives a `width`, at any width, is drawn at an image's
  own — 140px wide, a thumbnail, whatever its `width` attribute says. Said with the fix (`width: '100%'`, a length, or
  `'auto'`). The skill's image examples and a recipe gave none; they now do.
- **`tw()` reads Tailwind v3**: `createTw({ version: 3 })` reads classes written for v3 — most found on the web — as
  written: its renamed classes (`bg-gradient-to-r`, `flex-grow`, `overflow-ellipsis`), the ones v4 moved a step down a
  scale (`shadow-sm`, `rounded-sm`, `blur-sm`, `ring`, `outline-none`) and its `gray-200` border where no colour is
  given; its separate opacity classes are refused with the colour-with-opacity v4 writes. On a v4 page (the default) a
  v3-only name is refused naming its v4 name and the option.
- **`pages-of-one-shape`: records written as pages**: three pages or more of one folder with one structure, only their
  words, pictures and links different — ten posts written as ten pages — are said once, of them all: one page at
  `posts/:slug` reading its record from one data file (`notFound` for an address no record has, a `seoTitle` that says
  the record), the skill's `detail-page` recipe; a `pageFamily` for pages an author writes each in its own words. Pages
  of the top level, a family's pages and pages that take the record from the address are left alone. Authoring, the
  MCP after each batch, the CLI's lint and the builder's Space Issues say it alike; the MCP guide's Data section and the
  skill say it in a line.

- **What an agent meant, said and fixed**: an `anchor` written among an element's attributes is said to be the
  element's own, a link to it names where it was written, and its fix moves it there instead of dropping it; an HTML
  attribute's name an element reads under its own (`loading` → an image's `loadMode`) is named and renamed; a link to
  a heading written with its number (`#1-the-plan`) names the anchor the page carries (`the-plan`), and its fix points
  it there.

- **The picture a visitor waits for is looked for where they look first**: `first-image-not-prioritized` took the
  first large picture anywhere on the page — on a page whose hero is words alone, a team's photo seven sections down,
  told to load before everything. It is now looked for in the block the page opens with (past the wrappers around the
  page); with none there, it says nothing, and every picture of the page is one to load lazily.

- **An empty `alt` on a copy is said as a copy**: a marquee's second run of logos, written `alt: ''` to be skipped,
  was told it had "no `alt`" — seventeen times. An unnamed picture that shows the same `src` as a named one on its page
  is now said to be its copy, and its fix makes it `decorative: true`; any other is told that HTML's `alt=""` is
  `decorative: true` here.

- **The same sections on many pages are said once**: twelve service pages written with the same six sections came
  back as one `repeated-shape` per section — 68 on one space, all one thing to do. Shapes copied once a page on mostly
  the same pages are now one suggestion naming the pages and the sections: one kind of page, written once with its
  records as data (`detail-page`) or as a `pageFamily`.

## CLI

- **`page import` keeps the custom properties the page reads**: a framework's `:root` declares its whole palette, and
  every one of them was a token — Bootstrap's landing gave 43 colours, now 11. Those no rule applied to the page reads
  (its states and parts counted, and what each read property reads in turn) are left out and listed in `IMPORT.md`;
  with a stylesheet of another origin, whose rules the page cannot read, all are kept.
- **`page import` reads a file, and the rules a page's classes draw**: `plitzi page import ./landing.html` measures an
  `.html` of this machine — markup an agent was handed, saved — served from its folder on 127.0.0.1 while it is
  measured. Every import writes `styles.json` beside the outline: each set of classes the markup writes
  (`a.btn.btn-primary`; an element with none under the nearest that has some), with the rules the browser computed for
  it — a framework's or a reset's, whatever they came from — as `styles(name, rules)` takes them: the widest width
  whole, the narrower ones as what they change, the states its stylesheets give it with their `var()`s resolved, and
  what every element is drawn with once (`everywhere`). Sizes read as written (`50%`, `auto`), never the pixels they
  came to; a stylesheet of another origin is said as unread. A reset the page makes (a list's `padding-left: 0`) is said
  too, being what the browser would not draw by itself. What an agent writing a Bootstrap or Webflow page again wrote
  from memory before. Chromium's `flow-start`/`flow-end` are written `flex-start`/`flex-end`, in the outline too.

## MCP

- **What a batch breaks elsewhere is refused**: a section's anchor renamed or removed, a page deleted — a link the
  batch never touched left pointing at nothing — is refused with the element it broke ("Your change breaks element
  …"). What an untouched element already had wrong is still not held against the batch.

- **A tree written whole is checked whole**: `plitzi_apply` held a batch to what its ops named, and an element written
  with its `children` named only its root — a page of sixty elements written under one `upsertElement` was saved with
  47 problems (anchors as props, links to anchors that were not there) the Space check found after. Every ref an op
  writes, however deep in `children`, and every element the batch makes — a repeat's rows, a spec's tree — is now held
  to the linter, and refused as any other. An element the batch changes without naming it is still not held to its
  old problems. The guide asks for `plitzi://issues` again before saying the work is done.

- **Suggestions are the agent's call, and a reshape is asked first**: `plitzi_apply` answers `suggestionsNote` beside its
  `suggestions` — none is what the person asked; one that only tidies what the batch wrote is taken on the way, one that
  reshapes their space (pages into one page with data, blocks into a component or a layout, anything removed) is said,
  with what it changes and saves, and asked about once what they asked is done. One note, authoring's
  (`SUGGESTIONS_NOTE`), said alike by the CLI: `npm run author` prints it after its suggestions (`[suggestions]`, and
  `suggestionsNote` in `--json`), `plitzi space lint` after its report. The MCP guide, the CLI and authoring skills say
  the same; a `plitzi run`, with nobody to ask, still takes them.
