# RFC 0022 — Boards: explore a space's ideas before they are pages

- **Status:** Proposal, rewritten — under review; no work started
- **Author:** Plitzi
- **Date:** 2026-10-01 (revised 2026-10-06; rewritten 2026-12-13 from "sketch to page" to boards)
- **Scope:** the builder (`apps/builder`: the canvas, the board editor, choosing a board), the board model and its
  conversion to and from the space's schema (`packages/sdk-shared`, `packages/sdk-authoring`), the MCP (`apps/mcp`: an
  agent reading and changing boards), the screenshot service (the canvas's pictures), and `plitzi-sdk-server` (where
  boards are kept, metering, the plan's ceiling)

---

## 1. Summary

A space gets a **canvas of boards**, as a whiteboard or a design tool has: an open, zoomable surface where ideas for
the space are composed freely and laid side by side — three takes on the home page, two on the pricing table, the
sign-in at phone width beside the desktop one. On a board **every object is free**: dragged anywhere, resized, turned,
layered over and under the others until the page looks as wanted — a headline over a picture, a badge tilted across a
card's corner, a shape behind a button. Boards are compared, commented on, kept or thrown away.

A board is **completely apart from the space**: whatever is done on it — a page taken onto it rewritten, a colour, a
style, a component, an image added — stays on the board. Nothing on the canvas is published, routed, counted as a page
or written in the space's change history, and nothing on it ever writes to the space. Exploring is free of risk;
throwing an idea away leaves no trace.

When one is right, a person **chooses it** and it is **converted into the space's schema**: a new page, or the content
of one that exists — the one way from the canvas into the space.

A board is **a set of objects, not a document**, after Pizarra's board and Miro's: each object is a Plitzi element kind
(a heading, a button, an image, a component of the space…) with its box on the board, its order and its look, in
**layers** that stand for the page's containers.
An agent reads a board the way Pizarra's agent reads Pizarra — **one short line per object**: what it is, what it says,
where it is, what it is in, how it looks — and changes it with operations on those objects by id. Because every object
is already a kind of element of the space, converting a board into a page is a mapping, never a guess at what a
rectangle meant. Plitzi runs no model for this: agents are the person's own, through the MCP.

## 2. Why, for Plitzi

- **There is no place to explore.** Today an idea is tried on the page itself — every attempt a change in the space's
  history, the live page one publish away from it — or on a branch, which is for changing the space, not for comparing
  five takes on one page side by side.
- **A page is built in flow; an idea is composed freely.** Containers, stacks and grids are how a page stays right at
  every width, and the wrong tool for "what if the photo bled under the headline". Boards give the free composition
  first, and the conversion turns it into a page.
- **Exploring is what agents do best.** Asking for three directions is one sentence; reading them is a glance at the
  canvas. The bottleneck today is where to put them, in a form an agent reads at a glance.
- **It is the start of the work, where people decide whether to stay.** A first session that ends with four takes on
  their home page, one a click away from being the page, is the shortest way to show what Plitzi is.
- **It serves the plans that sell collaboration.** An agency shows a client three directions on one link, the client
  comments on the board they like (reviews, review links and comments exist — Team and Partner).

## 3. What exists already

| Piece | Where | What it gives this feature |
| --- | --- | --- |
| A free board of objects, and an agent that works on it | Pizarra (`plitzi-sdk-server` seed `showcase/pizarra`): `board/model.ts` (each element's box, `z`, `group`, `parent` frame, a frame's `layout: 'column'`, colours stored by name), `agent/describe.ts` (a board as one line per element), `agent/place.ts`/`tools.ts` (what an agent places, answered with what it did not say) | The model and the agent's reading to follow. Pizarra is a space, not a platform package: the board model is written in the workspace after it, not imported from it |
| A tree kept beside the pages' | `SpaceComponent` (`sdk-shared` `types/SchemaTypes.ts`): a `flat` of its own | The precedent for something of the space that is not in `schema.flat` |
| Pages the site never serves by their address | `pageType` `maintenance`/`unavailable` and `enabled: false` skipped by `routes.ts`; `sitemapPaths` leaving special types out | Every place a board would have to be left out of, were it inside the space (§4.2: it is not) |
| Element kinds and their attributes | `sdk-elements` declarations, `plitzi explain <type>` | What an object of a board can be, and what it carries |
| Authoring's rules | `sdk-authoring` (lint, `AUTHORING_CODES`, did-you-mean refusals) | A converted board is held to the rules every page is; a bad operation is refused with what to write |
| Editing a page | the builder: `BuilderOverlay` (selection, `BuilderOverlayDrag`), `Elements` (`useDragElement`), the StyleInspector (`sdk-style/builder`), the element settings panels | The properties side of the board editor: the inspector, the settings, the elements to drop |
| A pan-and-zoom canvas | plitzi-ui's `TreeCanvas`, used by the builder's space map (`App/components/SpaceMap`) | The surface to start from |
| Pictures; writing pages through the MCP | `plitzi_look` and `look`, the screenshot service; `plitzi_apply` | An agent seeing a board; the canvas's thumbnails; the conversion's writes |
| Comments, reviews, review links | `apps/builder` `modules/Comments` (pins, mentions), `Reviews` (`ReviewLinks`); review links from Team (`workspaceCatalog.ts`) | Commenting on a board; showing a canvas to a client |

`plitzi_render` is not this: it draws a self-contained widget outside any space. A board belongs to a space, uses its
design and becomes its page.

## 4. The design

### 4.1 What a board is: layers of free objects

A board is a **surface at a width** (desktop, tablet or phone) holding **layers and objects**. Each object is:

- **a kind** — an element kind of the space: `heading`, `text`, `button`, `link`, `image`, `icon`, `input`, a `shape`
  (a rectangle or an ellipse: a background, a divider, a blob), or a **component** of the space with its props;
- **its box** — `x`, `y`, `width`, `height` in its layer, a `rotation`, and its **order** in the layer (`z`: higher is on
  top);
- **where it is** — its **layer** (it moves with it);
- **what it says or shows** — its text, its picture (an upload of the board), its link, a field's label and
  placeholder, `{{ }}` for data as on a page;
- **how it looks** — fill, colour, type (font, size, weight, line height), radius, border, shadow, opacity — colours
  and fonts **by the space's token names** (`primary`, `surface`, `display`) as Pizarra stores colours by name, so a
  board follows the space's design and both schemes; a value picked by hand is stored as picked;
- optionally **a name** a person or an agent gives it ("hero", "plan card"), which the conversion keeps.

**Layers are the board's structure.** Objects live in **layers** — a layer is a box of its own that holds
objects and other layers, as a design tool's layers panel nests them ("hero" holding "background", "headline" and
"tag"; "plans" holding three "plan card" layers). A layer stands for what will be a **container** of the page: the
layer tree a person or an agent builds is the page's tree, declared, never inferred from where things happen to sit.
Inside a layer, objects are free — placed, overlapped, turned at will — and moving a layer moves all it holds.

**A layer may arrange what is in it**, as Pizarra's column frame does: free (the default — members stay where they are
put), or a `column`, `row` or `grid` with its gap, padding and alignment — a layer that stacks what is dropped into it.
A board mixes both: a free hero of overlapping objects above a row of cards that arranges itself.

A board starts **empty**, **from an existing page** (§4.6, the same layers the other way: each container of the page
a layer, each element an object where the page's render puts it, stacks kept as arranged layers — the page untouched),
**from another board** (duplicated), or **by an agent** (§4.3).

### 4.2 Completely apart from the space

Boards are stored **in a collection of their own**, never in the space's: the space's document is in `space` and its
classes in `style` (`plitzi-sdk-server` `services/mongo/models`); boards go in `board`, one document per board (its
layers and objects, its tries, its notes, its last versions), naming its space by `spaceId` — so removing a space for
good (`spaceDocuments.ts`, which asks every collection by `spaceId`) removes its boards with no code of their own. Each
object carries a version and a write changes one object, so a person and an agent working on the same board at once
collide only on the same object. A board's uploads are kept under a prefix of their own in the space's private
bucket. Nothing on a board reaches the space until a person chooses it:

| On a board | Where it lives | Reaches the space |
| --- | --- | --- |
| Its objects: what they are, say and show, where they sit | the board | only when the board is chosen and converted |
| A token's value tried, an object's look | the board (§4.5) | only change by change, when chosen |
| A component changed on it (its definition, not one instance) | a copy of the component on the board | only when chosen, as a change of the component (or a new one) the person decides |
| An image, a file or a font added | the board's own uploads | moved into the space's media when the board is chosen, with what uses them |
| A page taken onto it | a copy; the page untouched | only by "replace a page" |
| Data, connectors, server actions, settings | read from the space, never written | never: wiring is done on the page once it is one |

So publishing never sees a board — not in the site, the sitemap, `llms.txt`, the space's JSON sent to visitors, nor a
page count of the plan; the space's history and undo know nothing of the canvas (each board has an undo of its own and
its last versions); discarding a board deletes a record.

The separation is one way, on purpose: the space's design and components reach a board (it looks as the page would),
nothing of a board reaches the space. A token or component the space removes later shows on the board as missing, and
choosing the board says so — a board is never repaired by changing the space.

### 4.3 How an agent reads and changes a board

Never as JSON, and never as a picture alone: **the picture and the lines together**. A board read through the MCP
comes with its picture at its width (what it looks like — what an agent judges a composition by) and, as Pizarra's
agent reads its board, **one line per layer and object**, nested as the layers are, the top of each layer last (what
it is made of — the ground truth a picture cannot give):

```
board b7 "Pricing — bold" 1440×2200, desktop, from page "pricing"; tries: primary #1e3a8a
- hero layer "hero" at (0, 0) 1440×640 [free]
  - img1 image "Team at work" at (0, 0) 1440×640 [cover; z 1]
  - h1 heading "Simple pricing" at (120, 200) 620×72 [font display 64 bold, colour surface; z 2]
  - tag text "New" at (700, 170) 80×32 [fill accent, radius 16, turned -6°; z 3]
- plans layer "plan grid" at (120, 720) 1200×480 [row, gap 24, align top]
  - c1 component PlanCard plan="Free" price="€0" 384×480
  - c2 component PlanCard plan="Team" price="€49" 384×480
```

and changes it with **operations on objects by id**, in the words a person would use: add (a kind, a box or "below
h1, 24 apart", what it says, how it looks), move, resize, turn, restyle, bring forward or send back, group, put in a
layer, make a layer of a selection, set a layer's arrangement, duplicate, delete; and for the board, try a token's
value. Each call answers with
what it did not say — where an object landed, how large its text came out — and, asked, a picture of the board at its
width (`look`), as Pizarra's answers do. A bad operation is refused with what to write (an unknown kind or token, a
frame that does not exist), as authoring refuses.

- `plitzi://boards/{env}` lists the canvas: each board with its title, width, notes, where it came from, what it tries
  and a picture; `plitzi://boards/{env}/{id}` is a board in lines; an object's every field is there for the one that
  needs it.
- "Three takes" is three boards in one call, each with a note saying what it tries, grouped under the request.
- A picture, a brief, a page or another board as the starting point is the agent's to read; the guide says how to
  compose with the space's tokens and components rather than new values, how to make layers of what belongs
  together, and when a layer should arrange its members.
- A person's hand edits and an agent's land on the same objects: an operation made against an older version of an
  object is refused, as a stale write to the space is.

An agent never chooses: making, changing and grouping boards is its; converting one into the space is a person's, as a
review is approved by a person and never by an agent today.

### 4.4 The canvas and the board editor

The canvas is a **module of its own in the builder** (`apps/builder` `modules/Boards`), beside the pages: pan, zoom,
boards with their title, a phone board beside its desktop one, **notes** to group and explain ("Three directions for
the pricing page — the second keeps the table"). It is a new editor, not the page's: the page's overlay places
elements in flow, a board's places them freely. What it reuses is the side: the inspector, the settings panels, the
elements and components to drop.

Editing a board is **direct, as on Pizarra or Miro**:

- **Enter a board** (double-click, or Enter): it is live and editable where it sits; **Escape** steps back out, the
  canvas keeping its zoom and place.
- **Select, drag, resize, turn**: an object goes exactly where it is dropped, over or under the others, with smart
  guides and snapping to edges, centres and the spacing of its neighbours; handles to resize and turn; shift keeps
  proportions; dropped into an arranged layer, it takes its place there, the drop line showing where.
- **Layers**: the layers panel shows the board's tree — rename, nest, reorder, hide, lock; ⌘G makes a layer of the
  selection, as grouping does in a design tool; bring forward and send back within a layer; select through to what is
  under; alt-drag to duplicate.
- **Change it at hand**: a small floating bar on the selection for what is changed most — fill, colour, type, radius,
  shadow, opacity, the text itself (edited in place) — the space's tokens first; the builder's inspector in the side
  panel for the rest.
- **Elements and components** dragged in from the builder's panels; pictures dropped from the desktop become uploads.
- **Undo, redo, and the keyboard** a designer expects: copy, paste, duplicate, delete, arrows to nudge (shift: 10px),
  zoom to fit, zoom to the selection.

A board is **drawn as the page will look**: each object rendered as its element, with the space's design and the
board's tries over it, at the place and layer the board gives it. Off the entered board, the canvas shows **pictures**
(the screenshot service, redrawn when the board or the space's design changes): many pictures and one live board.
Data is read-only and server actions are refused with the reason: a board shows, never writes.

### 4.5 Trying a design without changing the space's

A colour, a font or a look changed on a board changes **that board only**: a token given another value is the board's
try, an object's look is the object's. Nothing is written in the space's classes or tokens, which every page uses. Each
board says what it tries ("primary is darker; 3 objects use colours that are no token"); comparing two boards, or a
board with the page it was taken from, shows the differences.

When a board is chosen, its tries are listed one by one and the person decides for each: **for the whole space** (the
token changes everywhere it is used, which the list says), **for this page only**, or **not at all**.

### 4.6 Converting a chosen board into a page

Two steps: what is declared is mapped, and what is judged is laid out.

**Mapped, never guessed** — every object is an element kind and every layer a container: a heading a heading, a
component its instance, a shape a container with its fill, the layer tree the page's tree. Nothing is inferred from
where things sit.

**Laid out** — a board places things at one width and a page must be right at every width; what is decided is how
each layer places its members:

- **Arranged layers** convert as they are: containers laid out the same way, responsive like any page.
- **Free layers** are laid out by **the person's agent, looking at the board**: it gets the board's picture, its lines
  and the mapped tree, and writes the page through authoring as it writes any page — each free layer made a row, a
  column, a grid or kept positioned (a hero composed over a picture, a decoration, a badge), as the picture says it
  should behave. Rules help it where they are sure (rows of what shares a top, columns of what shares a left), and
  only there. Without an agent, the rules alone, and what they cannot place kept positioned.
- The result is shown at the board's width and at phone and tablet width beside the board, every area still
  positioned marked; the person accepts it, changes a layer's arrangement on it, or asks the agent again.
- **Looks become classes**: objects that look the same become one class, named from what they are ("plan card",
  "hero heading"); a look matching a class the space already has uses that class. The person sees the classes before
  they are written, and renames or merges them.
- A phone board made for the same page is used as that page's phone layout where its objects match the desktop's.

**The other way, a page onto a board**, is the same layers reversed: each container a layer (arranged as the page
lays it out), each element an object where the page's render places it — measured from the preview, so the board looks
exactly as the page does. Because the layers are the page's containers, a board taken from a page and chosen back
keeps the page's structure where it was not changed: "replace a page" shows what changed, layer by layer, and writes
only that.

Then **make it a page** (slug, title and layout asked for, one change in the space's history naming the board, into
main or a branch to go through review) or **replace a page** (its address, SEO and settings kept; if the page changed
since the board was taken from it, the person sees what changed on each side and chooses — never a silent overwrite).
The page is written through authoring and checked as any write: what the space no longer has is refused with what to
fix, never half-applied.

### 4.7 Sharing a canvas

The canvas is shared with whoever can edit the space, edited together (each person's selection shown, as on Pizarra);
comments pin to a board or an object on it. A **review link** (Team and Partner) shows a canvas, or a group of it, to
someone outside — a client — who comments and says which one they prefer; the person decides.

## 5. Decisions

| # | Question | Proposed |
| --- | --- | --- |
| D1 | Where boards live | A collection of their own (`board`), never in `space` or `style`; nothing on a board writes to the space until a person chooses it (§4.2) |
| D2 | What a board is | Layers (what become containers) holding free objects, each an element kind of the space with its box and look, after Pizarra's model (§4.1) |
| D3 | How an agent reads and writes one | Its picture and one line per layer and object, together; operations on objects and layers by id — never the JSON, never a markup to reparse (§4.3) |
| D4 | How things are placed | Freely, overlapping, ordered within their layer; a layer may arrange its members (column, row, grid) |
| D5 | How it is edited | Directly on the canvas, as on Pizarra or Miro: drag, resize, turn, layers, guides, a floating bar; the builder's inspector beside |
| D6 | Converting a board | Layers and kinds mapped; free layers laid out by the person's agent from the board's picture, rules only where sure; shown at phone width before it is written (§4.6) |
| D7 | Looks on a board | Tokens by name; looks become classes when converted, matching the space's own where they can |
| D8 | A token tried on a board | The board's; the space's design is written only change by change when chosen (§4.5) |
| D9 | Who chooses | A person, always |
| D10 | Plans | Boards on every plan, with a ceiling per space (a `plan` column: few on Free); review links of a canvas with the rest of review links (Team) |
| D11 | Metering | A board's pictures and renders are what it costs Plitzi; counted per space against the plan, the model being the agent's |
| D12 | Branches | Boards belong to the space, not to a branch; a chosen board is written into the environment open (main or a branch) |

## 6. Phases

1. **Boards and the editor**: the board model and its collection; the canvas module with pictures and one live
   board; direct editing (free placement, the layers panel, guides, arranged layers, the floating bar, the inspector, undo);
   boards empty or duplicated; notes; discard; the MCP's lines and operations; the plan's ceiling.
2. **Into the space**: converting a board — layers and kinds mapped, looks into classes, free layers laid out by the
   agent from the picture (rules where sure), the phone and tablet check; make a page, replace a page; a token tried
   decided change by change.
3. **From the space**: an existing page onto a board as layers (measured from its render), and back with only what
   changed; phone boards as a page's phone layout.
4. **Together**: comparing boards, comments on a board, review links of a canvas, editing a canvas together; blocks
   repeated across boards offered as components, ticked by the person, never made silently.

## 7. Open questions

- **How well an agent lays out a free layer from its picture**: to be measured on real boards — the same boards
  converted by several agents, judged at phone width — before the rules' share and the guide's recipe are settled.
- **One board per width, or one board with a layout per width**: a design tool keeps a frame per device; a page has one
  tree with styles per breakpoint. Proposed: a board per width, matched to the page's breakpoints when converted — to
  be tried.
- **Objects a page has and a whiteboard does not**: a list over data, a disclosure, a form with its flows. Proposed: on
  a board as the element (one row drawn, its data bound), arranged by a layer; their behaviour is the page's.
- **Boards of pages that need data or a signed-in visitor**: drawn with the builder's preview data and visitor, as the
  builder draws a page today.
- **How many boards and objects a canvas holds well**: a limit per canvas for the store and the MCP's listing,
  measured.
- **Exporting a project** (`plitzi create --from`): does a project carry its canvas? Proposed: no — boards are
  exploration in the space, and a project is the space as code.
