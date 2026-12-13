# RFC 0022 — Boards: explore a space's ideas before they are pages

- **Status:** Proposal, rewritten — under review; no work started
- **Author:** Plitzi
- **Date:** 2026-10-01 (revised 2026-10-06; rewritten 2026-12-13 from "sketch to page" to boards)
- **Scope:** the builder (`apps/builder`: the canvas, the board editor, choosing a board), a board format and its
  conversion to and from the space's schema (`packages/sdk-authoring`), the MCP (`apps/mcp`: an agent reading and
  writing boards), the screenshot service (the canvas's pictures), and `plitzi-sdk-server` (where boards are kept,
  metering, the plan's ceiling)

---

## 1. Summary

A space gets a **canvas of boards**, as a design tool has: an open, zoomable surface where ideas for the space are
composed freely and laid side by side — three takes on the home page, two on the pricing table, the sign-in at phone
width beside the desktop one. On a board things are **dragged anywhere, resized, layered over each other** until the
page looks as wanted: a headline over a picture, a badge tilted across a card's corner, a shape behind a button. Boards
are compared, commented on, kept or thrown away.

A board is **completely apart from the space**: whatever is done on it — a page taken onto it rewritten, a colour, a
class, a component, an image added — stays on the board. Nothing on the canvas is published, routed, counted as a page
or written in the space's change history, and nothing on it ever writes to the space. Exploring is free of risk;
throwing an idea away leaves no trace.

When one is right, a person **chooses it** and it is **converted into the space's schema**: a new page, or the content
of one that exists — the one way from the canvas into the space.

A board is written in a **text format made for agents**: HTML in Plitzi's vocabulary — a tag per element type, the
space's class names, `{{ }}` for data, a `<style>` for what the board tries on the space's design. An agent reads a
board at a glance and changes it with plain text edits, as it does a web page; and because every tag and attribute is
one of Plitzi's, converting it to the schema is a mapping, never a guess. Boards are made by people on the canvas and by
**agents** — Claude Code or any harness — through the MCP; Plitzi runs no model for this.

The model is Figma's frames, or an AI design tool's artboards — with one difference that matters: there, what is
chosen is a picture someone rebuilds; here, it is converted into the page.

## 2. Why, for Plitzi

- **There is no place to explore.** Today an idea is tried on the page itself — every attempt a change in the space's
  history, the live page one publish away from it — or on a branch, which is for changing the space, not for comparing
  five takes on one page side by side.
- **A page is built in flow; an idea is composed freely.** Containers, stacks and grids are how a page stays right at
  every width, and the wrong tool for "what if the photo bled under the headline". Boards give the free composition
  first, and the conversion turns it into a page.
- **Exploring is what agents do best.** Asking for three directions is one sentence; reading them is a glance at the
  canvas. The bottleneck today is where to put them — and a format agents read and write as easily as HTML.
- **It is the start of the work, where people decide whether to stay.** A first session that ends with four takes on
  their home page, one a click away from being the page, is the shortest way to show what Plitzi is.
- **It serves the plans that sell collaboration.** An agency shows a client three directions on one link, the client
  comments on the board they like (reviews, review links and comments exist — Team and Partner).

## 3. What exists already

| Piece | Where | What it gives this feature |
| --- | --- | --- |
| A tree kept beside the pages' | `SpaceComponent` (`sdk-shared` `types/SchemaTypes.ts`): a `flat` of its own, `rootId` | The precedent for something of the space that is not in `schema.flat` |
| Pages the site never serves by their address | `pageType` `maintenance`/`unavailable` and `enabled: false` skipped by `routes.ts`; `sitemapPaths` leaving special types out | Every place a board would have to be left out of, were it inside the space (§4.2: it is not) |
| HTML and Tailwind into the schema | `plitzi-sdk-server` `services/transformers/helpers/naturalToSchema` (`HtmlParser`, `CssParser`), to become the workspace's import engine (RFC 0024) | The parsing half of the board format: HTML and CSS into elements and classes |
| The schema out as authoring, and back | `sdk-authoring` `decompile` (`specFromSpace`, `specToSource`, `roundtrip.test.ts`, `compareSpaces`) | The precedent and the test pattern for a lossless round trip between the schema and a text form |
| Authoring's rules | `sdk-authoring` (lint, `AUTHORING_CODES`, did-you-mean refusals) | A converted board is held to the rules every page is; a board's text is refused with where and what to write |
| Editing on a page | the builder: `BuilderOverlay` (selection, `BuilderOverlayDrag`), `Elements` (`useDragElement`), the StyleInspector (`sdk-style/builder`), the element settings panels | The properties side of the board editor: the inspector, the settings, the elements to drop |
| A pan-and-zoom canvas | plitzi-ui's `TreeCanvas`, used by the builder's space map (`App/components/SpaceMap`) | The surface to start from |
| Authoring through the MCP; pictures | `apps/mcp` (`plitzi_apply`, `plitzi_look` and `look`), the screenshot service | Making a page from a chosen board; an agent seeing what a board draws; the canvas's thumbnails |
| Comments, reviews, review links | `apps/builder` `modules/Comments` (pins, mentions), `Reviews` (`ReviewLinks`); review links from Team (`workspaceCatalog.ts`) | Commenting on a board; showing a canvas to a client |

`plitzi_render` is not this: it draws a self-contained widget outside any space, for an agent to show something in a
chat. A board belongs to a space, uses its design and becomes its page.

## 4. The design

### 4.1 What a board is, and where one starts

A board is a **frame of layers** at a width (desktop, tablet or phone): elements placed freely or in stacks, over and
under each other, using the space's classes, tokens and components by name, plus what the board tries on the space's
design (§4.5). It has a title, a place on the canvas, notes, and where it came from.

A board starts:

- **empty**, to compose by hand;
- **from an existing page** — "Explore on the canvas" on a page copies it onto a new board (§4.6's conversion the other
  way), the page untouched; duplicate it to try several directions on the same page;
- **from another board** — duplicated, to branch an idea;
- **by an agent** — from a brief, a picture, a page or a board (§4.7).

### 4.2 Completely apart from the space

Boards are stored **beside the space, never inside its document**: their own record per space (the canvas, its boards
as text, its notes, their uploads). Nothing on a board reaches the space until a person chooses it:

| On a board | Where it lives | Reaches the space |
| --- | --- | --- |
| Its layers, text, structure | the board's text | only when the board is chosen and converted |
| A token's value, a class changed or added, an element's style | the board's `<style>` (§4.5) | only change by change, when chosen |
| A component changed on it (its definition, not one instance) | a copy of the component on the board | only when chosen, as a change of the component (or a new one) the person decides |
| An image, a file or a font added | the board's own uploads | moved into the space's media when the board is chosen, with what uses them |
| A page taken onto it | a copy; the page untouched | only by "replace a page" |
| Data, connectors, server actions, settings | read from the space, never written | never: wiring is done on the page once it is one |

So publishing never sees a board — not in the site, the sitemap, `llms.txt`, the space's JSON sent to visitors, nor a
page count of the plan; the space's history and undo know nothing of the canvas (each board has an undo of its own and
its last versions); discarding a board deletes a record.

The separation is one way, on purpose: the space's design and components reach a board (it looks as the page would),
nothing of a board reaches the space. A class or component the space removes later shows on the board as missing, and
choosing the board says so — a board is never repaired by changing the space.

### 4.3 The board's text: HTML in Plitzi's vocabulary

A board is one text document an agent reads at a glance and edits as a web page:

```html
<board title="Pricing — bold" width="1440" layout-of="main" from-page="pricing">
  <style>
    :board { --color-primary: #1e3a8a; }        /* a token tried on this board */
    .plan-card { border-radius: 24px; }         /* a class of the space, changed on this board */
    .hero-tag { rotate: -6deg; }                /* a class only this board has */
  </style>

  <container class="hero" layout="free" style="height: 640px">
    <image src="upload:hero.jpg" style="left: 0; top: 0; width: 1440px; height: 640px" alt="Team at work" />
    <heading level="1" class="display" style="left: 120px; top: 200px; width: 620px">Simple pricing</heading>
    <text class="hero-tag" style="left: 700px; top: 170px">New</text>
  </container>

  <container class="plan-grid" layout="row" style="gap: 24px">
    <component name="PlanCard" plan="Free" price="€0" />
    <component name="PlanCard" plan="Team" price="€49" />
  </container>
</board>
```

- **A tag is an element type** (`container`, `heading`, `image`, `list`, `disclosure`…), with that type's attributes
  under their own names; `<component name>` is an instance of a space's component. The vocabulary is generated from the
  element declarations, never typed out again, and `plitzi explain <type>` describes each.
- **`class`** names the space's classes (or the board's own); **`style`** is the element's own style, in CSS.
- **Layout says how children are placed**: `layout="free"` — each child at its `left`/`top`/`width`/`height`, layered
  in document order (later on top), overlapping as they are drawn; `layout="row"`/`"column"`/`"grid"` — a stack or grid
  with its gaps and alignment, as a page lays out. One board mixes both: a free hero over a stacked grid of cards.
- **`{{ }}`** binds data as on a page (`{{ plans }}`, `{{ row.item.name }}`); interactions are named flows in a block
  of their own, as the MCP writes them.
- **`<style>`** is the board's design layer (§4.5): token values under `:board`, class rules, nothing else (no
  selectors into elements, no scripts).

The format is a projection of the schema, held to it the way authoring is: **parsing and printing are deterministic,
and a round trip is lossless** — every element type and attribute printed and parsed back to the same schema, one test
per type (as `roundtrip.test.ts` holds authoring's). A board's text is stored printed: an agent's write is parsed,
checked and printed again, so every board reads the same way. An unknown tag, attribute or class is refused where it is
written, with the fix (did-you-mean), as authoring's refusals are.

### 4.4 The canvas and the board editor

The canvas is in the builder, beside the pages: pan, zoom, boards as frames with their title, a phone board beside its
desktop one, **notes** to group and explain ("Three directions for the pricing page — the second keeps the table").

Editing a board is **direct, as in a design tool**:

- **Enter a board** (double-click, or Enter): it is live and editable where it sits; **Escape** steps back out, the
  canvas keeping its zoom and place.
- **Select, drag, resize, rotate**: in a free area, an element goes where it is dropped, over or under others, with
  smart guides and snapping to edges, centres and the spacing of its neighbours; handles to resize; shift to keep
  proportions. In a stack, dragging reorders, with the drop line showing where.
- **Layers**: a layers panel (the tree, with the order as drawn), bring forward and send back, group, hide and lock;
  select through to what is under, alt-drag to duplicate.
- **Change it at hand**: a small floating bar on the selection for what is changed most — fill, colour, type, radius,
  shadow, opacity, the text itself (edited in place) — with the space's tokens first; the builder's StyleInspector and
  settings in the side panel for everything else.
- **Elements and components** dragged in from the builder's panels; pictures dropped from the desktop become uploads of
  the board.
- **Undo, redo, and the keyboard** a designer expects: copy, paste, duplicate, delete, arrows to nudge (shift: 10px),
  zoom to fit, zoom to the selection.

A board is drawn by **converting it to the schema on the fly** — the same conversion choosing uses (§4.6) — and
rendering that with the space's design and the board's `<style>` over it, so what a board shows is what the page will
be. Off the entered board, the canvas shows **pictures** (the screenshot service, redrawn when the board or the space's
design changes): many pictures and one live board, never ten live pages. Data is read-only and server actions are
refused with the reason: a board shows, never writes.

### 4.5 Trying a design without changing the space's

A colour, a font or a class changed on a board changes **that board only** — written in its `<style>`, never in the
space's classes or tokens, which every page uses. Each board says what it tries ("2 tokens and 1 class differ from the
space"); comparing two boards, or a board with the page it was taken from, shows the differences in content and in
design.

When a board is chosen, its design changes are listed one by one and the person decides for each: **for the whole
space** (the token or class changes everywhere it is used, which the list says), **for this page only** (kept as the
page's own style), or **not at all**.

### 4.6 Converting a chosen board into a page

The conversion is a mapping, not an interpretation: each tag becomes its element, each class its class, each `{{ }}`
its binding — the board's tree is the page's.

Layout is the one thing to decide, because free placement is right at one width and a page must be right at every
width:

- **Stacks and grids** convert as they are: containers laid out the same way, responsive like any page.
- **Free areas** convert faithfully, as a container positioned relatively with its children placed absolutely — the
  board exactly, at the board's width. Before the page is written, the person sees it at phone and tablet width
  beside the board, with every free area that does not adapt marked, and for each one chooses:
  - **keep it free** — right for a decoration, a hero composed over a picture, overlaid layers;
  - **make it flow** — the converter turns it into stacks by the layers' alignment (rows of what shares a top,
    columns of what shares a left, the gaps between them), shown before it is applied;
  - **leave it to an agent** — the board is handed to the person's agent with what to make responsive, and its result
    arrives as a new board to compare.
- A phone board made for the same page is used as that page's phone layout where its layers match the desktop's.

Then **make it a page** (slug, title and layout asked for, one change in the space's history naming the board, into
main or a branch to go through review) or **replace a page** (its address, SEO and settings kept; if the page changed
since the board was taken from it, the person sees what changed on each side and chooses — never a silent overwrite).
The written page is checked as any write: an element, class or component the space no longer has is refused with what
to fix, never half-applied.

The other way, **a page onto a board**, is the same mapping reversed: containers stay stacks and grids, absolutely
placed children become a free area, and the board reads as the page is built.

### 4.7 How an agent works with boards

Through the MCP, reading and writing the board's text as it reads and edits a file:

- `plitzi://boards/{env}` lists the canvas: each board with its title, width, notes, where it came from, what design it
  tries, and a picture; `plitzi://boards/{env}/{id}` is a board's whole text.
- Writing a board is a whole text or exact replacements in it (old text → new text, as an editor's tool), refused
  with where and what to write when the result does not parse or a class, tag or attribute is not the space's; the
  answer carries the board printed and, asked for, its picture at desktop and phone widths (`look`).
- "Three takes" is three boards in one call, each with a note saying what it tries, grouped under the request.
- A picture, a brief, a page or another board as the starting point is the agent's to read; the guide says how to
  compose with the space's own classes, tokens and components rather than new ones, and when to use stacks and when
  free areas.
- A person's hand edits and an agent's land on the same text: a write made against an older version of the board is
  refused, as a stale write to the space is.

An agent never chooses: making, changing and grouping boards is its; converting one into the space is a person's, as a
review is approved by a person and never by an agent today.

### 4.8 Sharing a canvas

The canvas is shared with whoever can edit the space, edited together (each person's selection shown); comments pin to
a board or an element on it. A **review link** (Team and Partner) shows a canvas, or a group of it, to someone outside —
a client — who comments and says which one they prefer; the person decides.

## 5. Decisions

| # | Question | Proposed |
| --- | --- | --- |
| D1 | Where boards live | Beside the space, never in its document; nothing on a board writes to the space until a person chooses it (§4.2) |
| D2 | The board's format | HTML in Plitzi's vocabulary (§4.3): read and edited as text by agents, converted to the schema by mapping |
| D3 | How things are placed | Freely (layered, overlapping) or in stacks and grids, mixed on one board |
| D4 | How it is edited | Directly on the canvas, as a design tool: drag, resize, layers, guides, a floating bar; the builder's inspector beside |
| D5 | Free areas when converted | Faithful (absolute in a relative container), each shown at phone width and kept, made to flow or left to an agent — the person decides |
| D6 | A colour or class changed on a board | The board's `<style>`; the space's design is written only change by change when chosen (§4.5) |
| D7 | Where a board starts | Empty, from an existing page (a copy), from another board, or by an agent |
| D8 | Who chooses | A person, always |
| D9 | What a board may run | Shown live; writes and server actions refused |
| D10 | Plans | Boards on every plan, with a ceiling per space (a `plan` column: few on Free); review links of a canvas with the rest of review links (Team) |
| D11 | Metering | A board's pictures and renders are what it costs Plitzi; counted per space against the plan, the model being the agent's |
| D12 | Branches | Boards belong to the space, not to a branch; a chosen board is written into the environment open (main or a branch) |

## 6. Phases

1. **The format and the conversion**: the board's text, its parser and printer from the element declarations, the
   round trip held by tests for every element type, the conversion both ways (stacks; free areas kept faithful), the
   store beside the space. Nothing visible yet — but agents can already read pages as boards and write boards through
   the MCP, and every later phase stands on it.
2. **The canvas and the editor**: boards on the canvas with pictures and one live board; direct editing (free and
   stacked placement, layers, guides, the floating bar, the inspector, undo); the board's `<style>` and choosing its
   changes; notes; make a page, replace a page; discard; the plan's ceiling.
3. **Converting well**: the phone and tablet check before writing, "make it flow" by alignment, the agent's pass,
   phone boards as a page's phone layout.
4. **Together**: comparing boards, comments on a board, review links of a canvas, editing a canvas together; blocks
   repeated across boards offered as components, ticked by the person, never made silently.

## 7. Open questions

- **How far "make it flow" goes by rule**: rows and columns by alignment are reliable; nested and overlapping groups
  are not. Where rules stop and the agent's pass starts is to be measured on real boards, not guessed.
- **One board per width, or one board with a layout per width**: Figma keeps a frame per device; a page has one tree
  with styles per breakpoint. Proposed: a board per width, matched to the page's breakpoints when converted — to be
  tried.
- **A board's layout**: a board inside a layout of the space shows its header and footer as they are now (the board is
  about its own content).
- **Boards of pages that need data or a signed-in visitor**: drawn with the builder's preview data and visitor, as the
  builder draws a page today.
- **How many boards a canvas holds well**: a limit per canvas for the store and the MCP's listing, measured.
- **The format beyond boards**: the same text could be how the MCP shows any page to an agent — to decide once boards
  have proved it.
- **Exporting a project** (`plitzi create --from`): does a project carry its canvas? Proposed: no — boards are
  exploration in the space, and a project is the space as code.
