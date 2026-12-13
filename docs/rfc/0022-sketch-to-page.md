# RFC 0022 — Boards: explore a space's ideas before they are pages

- **Status:** Proposal, rewritten — under review; no work started
- **Author:** Plitzi
- **Date:** 2026-10-01 (revised 2026-10-06; rewritten 2026-12-13 from "sketch to page" to boards)
- **Scope:** the builder (`apps/builder`: the canvas of boards, editing on it, choosing one), the MCP (`apps/mcp`: an
  agent making and changing boards), `sdk-shared` (what a board is), the page server's preview and the screenshot
  service (how a board is drawn), and `plitzi-sdk-server` (where boards are kept, metering, the plan's ceiling)

---

## 1. Summary

A space gets a **canvas of boards**: an open, zoomable surface where ideas for the space are laid out side by side —
three takes on the home page, two on the pricing table, the sign-in at phone width beside the desktop one — changed
by hand right there on the canvas, compared, commented on, kept or thrown away. When one is right, it becomes part of
the space: a new page, or the content of one that exists.

A board is **written in the space's own format** — real elements, the space's classes, colour tokens and components —
so choosing one moves it in as it is: nothing is converted, redrawn or lost. A board can start empty, from a brief or a
picture, or **from a page the space already has**, to try another direction on it. And a board is **kept apart from
the space**, completely: whatever is done on a board — a page taken onto it rewritten, a colour, a class, a component,
an image added — stays on the board. Nothing on the canvas is published, routed, listed in the sitemap, counted as a
page or written in the space's change history, and nothing on it ever writes to the space. The one way from the canvas
into the space is a person choosing a board (§4.7). Exploring is free of risk; throwing an idea away leaves no trace.

Working on the canvas is **direct**, as in a design tool: enter a board, select an element, drag it to another place,
change its colour, spacing or text from a panel at hand, step back out to compare — the builder's own editing,
brought onto the canvas. Boards are also made and changed by **agents**: a person asks their own agent — Claude Code or
any harness — for "three versions of the pricing page", and the agent makes them through the MCP. Plitzi runs no model
for this.

The model is a design canvas (Figma's frames, an AI design tool's artboards), with one difference that matters: there,
what is chosen is a picture someone rebuilds; here, it is the page.

## 2. Why, for Plitzi

- **There is no place to explore.** Today an idea is tried on the page itself — every attempt a change in the space's
  history, every abandoned one undone by hand, the live page one publish away from it — or on a branch, which is for
  changing the space, not for comparing five takes on one page side by side.
- **Exploring is what agents do best.** Asking for three directions is one sentence; reading them is a glance at the
  canvas. The bottleneck today is where to put them.
- **And what people do by hand.** "What if the hero were on the left, in the darker blue?" is a drag and a colour on a
  copy, judged beside the original — never a risk to the page.
- **It is the start of the work, where people decide whether to stay.** A first session that ends with four takes on
  their home page, one a click away from being the page, is the shortest way to show what Plitzi is.
- **It serves the plans that sell collaboration.** An agency shows a client three directions on one link, the client
  comments on the board they like (reviews, review links and comments exist — Team and Partner).

## 3. What exists already

| Piece | Where | What it gives this feature |
| --- | --- | --- |
| A tree kept beside the pages' | `SpaceComponent` (`sdk-shared` `types/SchemaTypes.ts`): a `flat` of its own, `rootId`, ids one namespace with the pages' | The shape of a board: a page's tree that is not in `schema.flat` |
| Pages the site never serves by their address | `pageType` `maintenance`/`unavailable` and `enabled: false` skipped by `routes.ts`; `sitemapPaths` leaving special types out | The precedent — and every place a board would have to be left out of, were it inside the space |
| Editing a page on its canvas | the builder: `BuilderOverlay` (selection, drag and drop over the page, `BuilderOverlayDrag`), `Elements` (`useDragElement`), the StyleInspector (`sdk-style/builder`), the element settings panels | Editing a board in place: the same selection, drops, inspector and settings |
| A pan-and-zoom canvas | plitzi-ui's `TreeCanvas`, used by the builder's space map (`App/components/SpaceMap`) | The surface to start from |
| Authoring through the MCP | `apps/mcp` (`plitzi_apply`: pages, elements, components, styles, bindings; `dryRun`; environments such as `branch:<name>`) | The operations a board is made with, validated and refused with the fix in the message |
| Pictures of what is being made | `plitzi_look` and `plitzi_apply`'s `look`, the screenshot service | What an agent compares its board with; the canvas's thumbnails |
| `sdk-authoring` + lint | `packages/sdk-authoring` | A board is held to the rules every page is |
| Comments, reviews, review links, handover | `apps/builder` `modules/Comments` (pins, mentions), `Reviews` (`ReviewLinks`), `Handover`; review links from Team (`workspaceCatalog.ts`) | Commenting on a board; showing a canvas to a client |
| An agent's picture as input | the agent's own vision | A whiteboard photo, a screenshot or an export as a starting point, with no pipeline of Plitzi's |

`plitzi_render` is not this: it draws a self-contained widget outside any space, for an agent to show something in a
chat. A board belongs to a space and is written in its format.

## 4. The design

### 4.1 What a board is, and where one starts

A board is **one page's worth of the space, not yet in it**: a tree of elements (a `flat` and its root, as a component
has), its title, where it sits on the canvas (`x`, `y`, its width — desktop, tablet or phone — and an optional group),
the design changes it tries (§4.5), and where it came from. Its elements use the space's classes, variables and
components by reference: a board drawn today with the space's `primary` colour shows tomorrow's `primary`, unless the
board itself tries another.

A board starts:

- **empty**, to build by hand on the canvas;
- **from an existing page** — "Explore on the canvas" on a page (in the pages list, or from the page open in the
  builder) copies its tree, its layout and its settings into a new board linked to it, the page untouched. Duplicate
  that board to try several directions on the same page; each remembers the page and the version it was taken from;
- **from another board** — duplicated, to branch an idea;
- **by an agent** — from a brief, a picture, a page or a board (§4.6).

Two kinds, the second later:

- **A page board** — a whole page: header to footer, inside a layout of the space or none.
- **A section board** (phase 2) — a part of a page: three takes on a hero, to go into a container of a page.

### 4.2 Kept apart from the space

Boards are stored **beside the space, not inside its document**: their own record per space (the canvas, its boards,
its notes), never in `schema.flat`, never in the published snapshot. So, by construction:

- publishing never sees a board — not in the site, the sitemap, `llms.txt`, the space's JSON sent to visitors, nor a
  page count of the plan;
- the space's change history and the builder's undo of its pages know nothing of the canvas; each board has an undo
  of its own and a short history (its last versions, to step back after an agent's change);
- discarding a board deletes a record — nothing to undo in the space.

**Nothing reaches the space from a board.** Whatever a board needs that the space does not have, or has otherwise, is
the board's own:

| On a board | Where it lives | Reaches the space |
| --- | --- | --- |
| Its elements, text, structure | the board's tree | only when the board is chosen |
| A token's value, a class changed or added, an element's style | the board's design layer (§4.5) | only change by change, when chosen |
| A component changed on it (its definition, not one instance) | a copy of the component on the board | only when chosen, as a change of the component (or a new one) the person decides |
| An image, a file or a font added | the board's own uploads | moved into the space's media when the board is chosen, with the elements that use them |
| A page taken onto it | a copy; the page untouched | only by "replace a page" |
| Data, connectors, server actions, settings | read from the space, never written | never: wiring is done on the page once it is one |

The separation is one way, on purpose: the space's design and components reach a board (so it looks as the page would
look), nothing of a board reaches the space. A class or component the space removes later shows on the board as
missing, and choosing the board says so — a board is never repaired by changing the space.

Inside the space's document — a `pageType: 'board'` filtered everywhere — was considered and rejected: every reader of
pages (router, sitemap, `llms.txt`, the shell sent in parts, the publish gate, plan limits, the space map) would have to
learn to skip it, and one that forgot would serve a draft to visitors. Apart, nothing has to remember.

### 4.3 How a board is drawn

A board is drawn as **the space with that board as a page**, from a copy: the space's styles, fonts, variables,
components and the chosen layout, with the board's tree as the page and its own design changes over them. The preview
already renders from a copy of unsaved operations (`look`); a board is the same render with a tree that lives
elsewhere.

On the canvas, a board at a distance is a **picture** (the screenshot service, redrawn when the board or the space's
design changes); the board entered — or the one under the pointer when zoomed in close — is the **live render**, at
its width. Ten live pages at once would not hold; many pictures and one live board do.

What a board's elements do — bindings to data, interactions, forms, server actions — is drawn and can be tried, but
**nothing writes**: a board runs as a preview with the space's data read-only and server actions refused with the
reason. Wiring it for real is part of making it a page.

### 4.4 Working on the canvas

The canvas is in the builder, beside the pages: pan, zoom, boards as frames with their title, a phone or tablet board
beside its desktop one, **notes** to group and explain ("Three directions for the pricing page — the second keeps the
table"). No drawing tools, shapes or freehand: a board is made of the space's elements, and a sketch to start from is a
picture an agent reads.

Editing is **in place**, never in a separate screen:

- **Enter a board** (double-click, or Enter on the selected one): it becomes live and editable where it is on the
  canvas; the rest dims. **Escape** steps back out; the canvas keeps its zoom and place.
- **Select and move.** Clicking an element selects it, as on a page in the builder; dragging moves it — to another place
  in its container or into another, with the builder's drop indicators — and the layout reflows as it would on the
  page. Elements from the builder's elements and components panels are dropped in the same way.
- **Change it at hand.** A small floating bar on the selection for what is changed most — colour, background, type
  size and weight, spacing, alignment, the text itself (edited in place) — and the builder's full inspector and settings
  in the side panel for the rest. Colours offer the space's tokens first.
- **Move between boards.** An element dragged from one board to another is copied there; a whole board is moved,
  duplicated or resized (its width) on the canvas.
- **Undo, redo, and the keyboard** a designer expects: per board, with the builder's shortcuts (copy, paste, duplicate,
  delete, arrows to nudge the order, zoom to fit, zoom to the selection).

**Positions are the page's, not free coordinates.** A board is a real page, so moving an element changes where it is
in the tree — its order, its container — and how it is laid out (flex, grid, gaps), not an `x`/`y` pinned to the
canvas; what is dragged stays responsive. An element is placed freely only where its container is laid out that way
(an absolutely positioned area), as on a page.

### 4.5 Trying a design without changing the space's

A colour, a font or a class changed on a board changes **that board only**. A board keeps its design changes as a layer
of its own over the space's: tokens set to other values (`primary` a darker blue), classes changed or added, an
element's own style. The space's classes and tokens — which every page uses — are never written from a board.

Each board says what it tries ("2 tokens and 1 class differ from the space"), and **comparing** two boards, or a board
with the page it was taken from, shows the differences in content and in design.

When a board is chosen (§4.7), its design changes are listed one by one and the person decides for each: **for the
whole space** (the token or class changes everywhere it is used, which the list says), **for this page only** (kept as
the page's own style), or **not at all**.

### 4.6 How an agent makes boards

Through the MCP, with the operations it already writes pages with, aimed at a board instead of the space:

- `plitzi://boards/{env}` lists the canvas: each board with its title, kind, width, group, notes, where it came from,
  the design it tries and a picture.
- Making a board is `plitzi_apply` with a board as its target (as `branch:<name>` is an environment): `addPage` makes
  it — or "from page" copies one —, the other operations fill it, the style operations write its design layer, `look`
  answers with its picture at desktop and phone widths. Validated, refused and linted as any write; the space is never
  touched.
- "Three takes" is three boards in one call, each with a note saying what it tries, grouped under the request.
- A picture, a brief or another board as the starting point is the agent's to read: the guide says how to build from
  one with the space's own classes, tokens and components rather than new ones.
- A person's hand edits and an agent's land on the same board: the agent reads the board as it is now before changing
  it, and its write is refused if the board changed under it, as a stale write to the space is.

An agent never chooses: making, changing and grouping boards is its; making one a page is a person's, as a review is
approved by a person and never by an agent today.

### 4.7 Choosing, keeping, discarding

- **Make it a page** — the board becomes a new page of the space: slug, title and layout asked for, its tree moved in
  as one change in the space's history naming the board, its design changes decided as §4.5 says. Into the working
  environment: on main, or on a branch to go through review first (Team).
- **Replace a page** — the board becomes the content of an existing page (its address, SEO and settings kept), one
  change, undoable as any other. For a board taken from that page: if the page changed since, the person sees what
  changed on each side and chooses — never a silent overwrite.
- **Into a page** (section boards, phase 2) — the board goes into a chosen container.
- **Duplicate**, **keep** (left on the canvas, done with or not), **discard** (gone, with nothing to undo in the
  space).

Making a board a page checks it as any write: an element or class the space no longer has, a component removed since,
an id taken meanwhile — refused with what to fix, never half-applied.

### 4.8 Sharing a canvas

The canvas is shared with whoever can edit the space, and edited together as a page is (each person's selection shown);
comments pin to a board, or to an element on it, as they do on a page. A **review link** (Team and Partner) shows a
canvas, or a group of it, to someone outside — a client — who comments and says which one they prefer; the person
decides.

## 5. Decisions

| # | Question | Proposed |
| --- | --- | --- |
| D1 | Where boards live | Beside the space, never in its document; nothing on a board writes to the space — elements, design, components, uploads stay on it until it is chosen (§4.2) |
| D2 | What a board can be | A whole page first; a section of one in phase 2 |
| D3 | Where a board starts | Empty, from an existing page (a copy, the page untouched), from another board, or by an agent |
| D4 | How it is edited | In place on the canvas, with the builder's selection, drag and drop, inspector and settings (§4.4) |
| D5 | What moving an element means | Its place in the tree and its layout, as on a page — not free coordinates |
| D6 | A colour or class changed on a board | That board's own layer; the space's design is written only when the person chooses so, change by change (§4.5) |
| D7 | Who makes boards | People on the canvas and agents through the MCP, with the same operations as pages |
| D8 | Who chooses | A person, always |
| D9 | What a board may run | Drawn and tried live; writes and server actions refused (§4.3) |
| D10 | Pictures or sketches as input | The agent's own vision reads them; no drawing tools in the canvas |
| D11 | Plans | Boards on every plan, with a ceiling per space (a `plan` column: few on Free); review links of a canvas with the rest of review links (Team) |
| D12 | Metering | A board's pictures are what it costs Plitzi (renders); counted per space against the plan, the model being the agent's |
| D13 | Branches | Boards belong to the space, not to a branch; making one a page writes into the environment open (main or a branch) |

## 6. Phases

1. **Boards and the canvas**: the store beside the space; page boards — empty, from an existing page, duplicated; the
   canvas with pictures and one live board; editing in place (select, drag and drop, the floating bar, the inspector,
   undo per board); the design layer of a board and choosing its changes; notes; making a page and replacing one;
   discard; the MCP (`plitzi://boards`, `plitzi_apply` aimed at a board, `look`); the guide's recipe for building from
   a brief or a picture with the space's own design; the plan's ceiling.
2. **Section boards** into a container; comparing two boards; elements dragged between boards; comments pinned to a
   board; review links of a canvas; editing a canvas together.
3. **From boards to components**: a block repeated across chosen boards offered as a component, ticked by the person,
   never made silently.

## 7. Open questions

- **A board's layout**: a board drawn inside a layout of the space shows the header and footer it will have; a layout
  changed since is shown as it is now — or as when the board was made? Proposed: as it is now (the board is about its
  own content).
- **Boards of pages that need data or a signed-in visitor**: drawn with which data and which visitor? Proposed: the
  builder's preview data and visitor, as the builder draws a page today.
- **How many boards a canvas holds well**: pictures make many cheap to show; the store and the MCP's listing need a
  limit per canvas, measured, not guessed.
- **The floating bar's controls**: which few, per kind of element — chosen from what people change most in the
  StyleInspector today, not guessed.
- **Exporting a project** (`plitzi create --from`): does a project carry its canvas? Proposed: no — boards are
  exploration in the space, and a project is the space as code.
