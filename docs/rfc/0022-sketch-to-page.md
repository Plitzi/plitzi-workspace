# RFC 0022 — Sketches: try ideas for a space before they are pages

- **Status:** Accepted (2026-12-13) — no work started
- **Author:** Plitzi
- **Date:** 2026-10-01 (revised 2026-10-06; rewritten 2026-12-13: from "sketch to page" to sketches)
- **Scope:** the builder (`apps/builder`: the sketches, their editor, choosing a page), the sketch model and its
  conversion to and from the space's schema (`packages/sdk-shared`, `packages/sdk-authoring`), the MCP (`apps/mcp`),
  the CLI (`apps/cli`), `plitzi-sdk-server` (where sketches are kept, who may use them, their limits), and every
  surface that documents them (§8). No server draws a sketch: browsers do (§4.5)

---

## The words

One set of words, the same in the code, the MCP, the CLI, the builder and every doc:

| Word | What it is |
| --- | --- |
| **sketch** | An open, zoomable surface of a space, one per piece of work ("Home redesign", "Checkout"); what the plans count |
| **page** (of a sketch) | A **root layer** of the sketch: a mockup of one page of the space, with its title and width, laid on the sketch beside the others — what becomes a page of the space when chosen. A sketch has as many root layers as pages |
| **layer** | A box inside a page that holds objects and other layers; what becomes a container |
| **object** | An element of the space placed on a page: a heading, a button, an image, a component… |
| **flow** | Pages of one sketch linked into a navigation to play |
| **note** | Text laid on a sketch, outside its pages, to group and explain them |
| **reference** | A picture laid loose on a sketch, outside its pages — a screenshot, a moodboard, an inspiration — to look at while working |

Where a page of the space and a page of a sketch could be mixed up, this RFC says "a sketch's page" or "the space's
page". "Canvas" names nothing here (the builder's canvas stays the page editor's); "board" is Pizarra's word.

## 1. Summary

A space gets **sketches** — one per piece of work, as a design tool keeps files — each an open, zoomable surface where
ideas for the space are composed freely and laid side by side as **pages**: three takes on the home page, a new
pricing table, how the product page would look with the reviews moved up. On a page **every object is free**: dragged
anywhere, resized, turned, layered over and under the others until it looks as wanted — a headline over a picture, a
badge tilted across a card's corner, a shape behind a button. Pages are compared, commented on and thrown away.

A sketch is for **a new page or a change to one that exists**: a page of the space — or a part of it — is taken into a
sketch, changed freely there, and seen as it would look changed, the space's page itself untouched (§4.1).

**A sketch is static**: its pages are pictures of pages — mockups — made of the space's elements. Nothing on them
runs: no data, no interactions, no forms that send, no states that change. Another state — the menu open, a card
hovered, the form with its errors — is another page beside it, and a sketch may link one page to another to simulate
moving through them (§4.10). What a page does is wired on the space's page, once it is one.

**A sketch is ephemeral**: an experiment, not an asset. It is made to try something, and once tried it has given what
it had — people delete pages and sketches freely, and nothing is lost by it. What lasts is what a sketch's page
becomes when it is moved into the space.

A sketch is **completely apart from the space**: whatever is done on it stays on it. Nothing of a sketch is published,
routed, counted as a page of the space or written in the space's change history, and nothing on it ever writes to the
space. Exploring is free of risk; throwing an idea away leaves no trace. When a page is right, a person **chooses it**
and it is **converted into the space's schema** — a new page, a page's content, or the part of a page it was taken
from: the one way from a sketch into the space.

A sketch's page is **a set of objects in layers**, after Pizarra's board and Miro's: each object is a Plitzi element
kind with its box, its order and its look; each layer stands for a container of the space's page. An agent reads a
page as **one short line per layer and object**, as Pizarra's agent reads Pizarra, sees it in its browser when it must
judge the look, and changes it with operations by id — every one checked by `sdk-authoring` before it lands. Because
every object is already an element kind and every layer a container, converting a sketch's page is a mapping, never a
guess at what a rectangle meant. Plitzi runs no model for this: agents are the person's own, through the MCP.

## 2. Why, for Plitzi

- **There is no place to explore.** Today an idea is tried on the space's page itself — every attempt a change in the
  space's history, the live page one publish away from it — or on a branch, which is for changing the space, not for
  comparing five takes on one page side by side.
- **A change is judged by seeing it.** "What if the reviews came before the specs, in the darker blue?" is answered by
  looking at the page changed — on a copy, beside the page as it is, never at the page's risk.
- **A page is built in flow; an idea is composed freely.** Containers, stacks and grids are how a page stays right at
  every width, and the wrong tool for "what if the photo bled under the headline". Sketches give the free composition
  first, and the conversion turns it into a page.
- **Exploring is what agents do best.** Asking for three directions is one sentence; reading them is a glance at the
  sketch. The bottleneck today is where to put them, in a form an agent reads at a glance and cannot break.
- **It is for designers, and the start of the work.** A designer explores without touching what others build; a first
  session that ends with four takes on a home page, one a click away from being the page, shows what Plitzi is.
- **It serves the plans that sell collaboration.** An agency shows a client three directions on one link, the client
  clicks through them and comments on the one they like (reviews, review links and comments exist — Team and Partner).

## 3. What exists already

| Piece | Where | What it gives this feature |
| --- | --- | --- |
| A free board of objects, and an agent that works on it | Pizarra (`plitzi-sdk-server` seed `showcase/pizarra`): `board/model.ts` (each element's box, `z`, `group`, `parent` frame, a frame's `layout: 'column'`, colours stored by name), `agent/describe.ts` (a board as one line per element), `agent/place.ts`/`tools.ts` (what an agent places, answered with what it did not say) | The model and the agent's reading to follow. Pizarra is a space, not a platform package: the sketch model is written in the workspace after it, not imported from it |
| Element kinds and their attributes | `sdk-elements` declarations, `plitzi explain <type>` | What an object can be, and what it carries |
| Authoring's rules | `sdk-authoring` (lint, `AUTHORING_CODES`, did-you-mean refusals), `decompile` beside it | Where a sketch is validated and converted (§4.4) |
| Editing a page of the space | the builder: `BuilderOverlay`, `Elements` (`useDragElement`), the StyleInspector (`sdk-style/builder`), the element settings panels | The side of the sketch editor: the inspector, the settings, the elements to drop |
| A pan-and-zoom surface | plitzi-ui's `TreeCanvas`, used by the builder's space map (`App/components/SpaceMap`) | The surface of a sketch to start from |
| Collaboration | the builder's `modules/Collaboration` (`presenceAnnouncer`, `CollaborationHelper`, `agentReplay`), `@plitzi/sdk-shared/websockets` | Presence, cursors and an agent's work played, on the builder's own connection (§4.9) |
| Comments and activity | `@plitzi/sdk-shared/comments` (threads, assignees, mentions, review links, guest approval), `@plitzi/sdk-shared/activity` (`plitzi_activity`, kinds read off their own records) | Talking about a sketch and following it (§4.8) |
| Who may do what | `plitzi-sdk-server` `services/auth/roles.ts` (`SPACE_PERMISSIONS`, `PLATFORM_SPACE_ROLES`) | Who may sketch and who may convert (§4.11) |
| A browser of the CLI's own | `apps/cli` `src/browser` (`playwright-core`, as `plitzi page visit` uses it) | Drawing a sketch where no builder is open: an export, an agent's look (§4.5, §4.13) |
| Mongo, a collection per concern | `plitzi-sdk-server` `services/mongo/models` (`space`, `style`), `spaceDocuments.ts` | Where sketches are kept, and removed with their space (§4.2) |

`plitzi_render` is not this: it draws a self-contained widget outside any space. A sketch belongs to a space, uses its
design, and its pages become the space's.

## 4. The design

### 4.1 A sketch, its pages, and where one starts

A **sketch** is an open surface with a title, holding **pages** laid where the person puts them, **notes**,
**references** and **flows** (§4.10). A sketch's tree has **several roots, one per page**: each page is a **root layer**
— the top of its own tree, with its title, its place on the sketch and its width (desktop in the first phases, tablet
and phone later) — holding **layers and objects**, and converted, it is the space's page itself (its body), as its
layers are its containers. Each object is:

- **a kind** — an element kind of the space: `heading`, `text`, `button`, `link`, `image`, `icon`, `input`, a `shape`
  (a rectangle or an ellipse: a background, a divider, a blob), or a **component** of the space with its props;
- **its box** — `x`, `y`, `width`, `height` in its layer, a `rotation`, and its **order** in the layer (`z`: higher is
  on top);
- **where it is** — its **layer** (it moves with it);
- **what it says or shows** — its text, its picture (§4.2), a field's label and placeholder: all of it written as it
  should read (realistic words, never "Lorem ipsum"), never bound to data;
- **how it looks** — fill, colour, type (font, size, weight, line height), radius, border, shadow, opacity — colours
  and fonts **by the space's token names** (`primary`, `surface`, `display`) as Pizarra stores colours by name, so a
  page follows the space's design and both schemes; a value picked by hand is stored as picked;
- optionally **a name** a person or an agent gives it ("hero", "plan card"), which the conversion keeps.

**Layers are a page's structure.** A layer is a box of its own that holds objects and other layers, as a design tool's
layers panel nests them ("hero" holding "background", "headline" and "tag"; "plans" holding three "plan card"
layers). A layer stands for what will be a **container** of the space's page: the layer tree a person or an agent
builds is that page's tree, declared, never inferred from where things happen to sit. Inside a layer, objects are free
— placed, overlapped, turned at will — and moving a layer moves all it holds.

**A layer may arrange what is in it**, as Pizarra's column frame does: free (the default — members stay where they are
put), or a `column`, `row` or `grid` with its gap, padding and alignment. A page mixes both: a free hero of
overlapping objects above a row of cards that arranges itself.

A sketch's page starts:

- **empty**, to compose a new page;
- **from a page of the space** — "Explore in a sketch" on a page draws it into a sketch (one the person picks, or a new
  one): each container a layer, each element an object where the page's render puts it, stacks kept as arranged
  layers, the space's pictures as they are. The space's page is untouched; duplicate the sketch's page to try several
  changes to it;
- **from a part of a page of the space** — "Explore in a sketch" on a container (a section, a hero, a card grid) draws
  only that part as the page's layers, with **the rest of the space's page drawn around it, dimmed and not
  editable**: what is tried is seen in the page as it would look changed. Choosing it replaces that part and nothing
  else (§4.7);
- **from another page of the sketch** — duplicated, to branch an idea;
- **by an agent** — from a brief, a picture, a page of the space, a part of one or another sketch's page (§4.3).

**Loose on the sketch, outside every page**: **notes** (words) and **references** (pictures — a screenshot of another
site, a moodboard, a photo of a whiteboard), placed, resized and layered freely beside or over the pages, to look at
while working. They are the sketch's, never a page's: the space's elements — headings, buttons, components — live only
inside a page, because a page is what converts. A reference counts in the space's pictures (§4.12), is kept as a page's
pictures are (§4.2), and an agent reads it in the sketch's lines (`reference "Competitor pricing" at (−1600, 0)
1440×2000`) and sees it as any picture.

### 4.2 Completely apart from the space

Sketches are stored **in a collection of their own**, never in the space's: the space's document is in `space` and its
classes in `style` (`plitzi-sdk-server` `services/mongo/models`); sketches go in `sketch` — a document per sketch (its
title, its notes, its flows) and one per page (its layers and objects, its tries, its links), each naming its sketch
and its space by `spaceId` — so removing a space for good (`spaceDocuments.ts`, which asks every collection by
`spaceId`) removes its sketches with no code of their own. Each object carries a version and a write changes one
object, so a person and an agent working on the same page at once collide only on the same object.

**Pictures live in the `sketch` collection, never as files.** A picture pasted, dropped or placed onto a page is kept
in Mongo in the `sketch` collection itself: its bytes in a document of their own there (marked a picture, naming its
sketch and space), so a page's document stays small and reading a page never carries the bytes of its pictures; the
object names the picture and carries a **tiny preview inline** — a few hundred bytes of base64, drawn at once while
the picture loads. The bytes are binary, not base64 (a third smaller), compressed (WebP), at twice the size the object
is shown — sharp on a high-density screen — within the limits (§4.12). Deleting a page or a sketch deletes its
pictures; removing a space removes them, by `spaceId`.

**A sketch's pictures never reach the space** — nor a template or a snippet made from it (§4.14). They are visual
references — a screenshot to work from, a stand-in photo, a mood — not the page's content. When a sketch's page is
chosen, each of its own pictures leaves an **empty image** in the space's page where it was: an `image` element — its
type kept, as every object keeps its kind — with its size, its fit and its text, only its picture missing, for the
person to set from the space's media; the review before the page is written lists them. Until each is set, a new page
code of `sdk-authoring`, `image-without-picture`, says so wherever the space's issues are read — the builder's Space
Issues, the MCP, the CLI — and the publish gate refuses to publish the page with one, as a hole a visitor would see. A
picture that was already the space's (from its media, or on a page of the space taken into the sketch) stays as it is:
it was the space's all along.

Nothing of a sketch reaches the space until a person chooses one of its pages:

| In a sketch | Where it lives | Reaches the space |
| --- | --- | --- |
| A page's objects: what they are, say and show, where they sit | the page | only when the page is chosen and converted |
| A token's value tried, an object's look | the page (§4.6) | only change by change, when chosen |
| A component changed on it (its definition, not one instance) | a copy of the component on the page | only when chosen, as a change of the component (or a new one) the person decides |
| A picture pasted, dropped or placed | the `sketch` collection, beside the page | never: the space's page gets an empty image in its place, to set from the space's media |
| A page of the space, or a part of one, taken into it | a copy; the space's page untouched | only by replacing that page or that part |
| Data, connectors, interactions, server actions | none: a sketch is static | never: wiring is done on the space's page once it is one |

So publishing never sees a sketch — not in the site, the sitemap, `llms.txt`, the space's JSON sent to visitors, nor a
page count of the plan; the space's history and undo know nothing of sketches.

**Ephemeral, and kept as such**: a page has an undo of its own while it is worked on, and no history or versions
beyond it. Ephemeral is not disposable by the platform, though: a sketch is still the client's work, so it is in the
space's nightly backups as the rest of its data is, pictures included, and a restore brings it back as it was that
night. Only a person ends a sketch or a page: deleting one — a page, a group of pages, a sketch with all its pages —
deletes its records at once and for good, after one confirmation; a sketch also offers, as a list to confirm and never
silently, to clear the pages nobody has touched for months. What remains of a deleted sketch or page is one line for
the activity: that it was deleted, by whom and when, under its title (§4.8) — no content. The one link kept the other
way: a page of the space made from a sketch's page names it in its change, and that note outlives it.

The separation is one way, on purpose: the space's design and components reach a sketch (its pages look as the
space's would), nothing of a sketch reaches the space. A token or component the space removes later shows on a page
as missing, and choosing the page says so — a sketch is never repaired by changing the space.

### 4.3 How an agent reads and changes a sketch

Never as JSON: **the lines, and the picture when it needs one**. Through the MCP an agent reads a sketch's page as
Pizarra's agent reads its board, **one line per layer and object**, nested as the layers are, the top of each layer
last — what it is made of, the ground truth a picture cannot give. When it must judge how a composition looks, it
**sees the page the way it sees anything else**: in its own browser, opening the sketch as the person it acts for
(Claude in Chrome and the like), or as a picture the CLI draws on the machine it runs on (`plitzi space sketch export
<id> --page <page> --png`, §4.13), which it then reads. No server draws for it. An agent with neither — the MCP alone
— works from the lines, and lays a free layer out from them and the rules (§4.7); the guide says so, and that seeing
the page does it better:

```
sketch s3 "Pricing ideas" — 3 pages, 1 flow
page p7 "Pricing — bold" 1440×2200, desktop, from the space's page "pricing"; tries: primary #1e3a8a
- hero layer "hero" at (0, 0) 1440×640 [free]
  - img1 image "Team at work" at (0, 0) 1440×640 [cover; z 1]
  - h1 heading "Simple pricing" at (120, 200) 620×72 [font display 64 bold, colour surface; z 2]
  - tag text "New" at (700, 170) 80×32 [fill accent, radius 16, turned -6°; z 3; intent: overlaps h1 on purpose]
- plans layer "plan grid" at (120, 720) 1200×480 [row, gap 24, align top]
  - c1 component PlanCard plan="Free" price="€0" 384×480
  - c2 component PlanCard plan="Team" price="€49" 384×480 [goes to p9 "Checkout"]
```

and changes it with **operations on objects, layers and pages by id**, in the words a person would use: add (a kind, a
box or "below h1, 24 apart", what it says, how it looks), move, resize, turn, restyle, bring forward or send back, put
in a layer, make a layer of a selection, set a layer's arrangement, link to a page, duplicate, delete; add, duplicate,
place or delete a page; and for a page, try a token's value. Each call answers with what it did not say — where an
object landed, how large its text came out — and the page's open problems, as Pizarra's answers do. Every operation
goes through `sdk-authoring` (§4.4).

- `plitzi://sketches/{env}` lists the space's sketches, each with its pages, its flows and how full it is;
  `plitzi://sketches/{env}/{id}` is a sketch — each page with its title, width, notes, where it came from, what it
  tries, its links; `plitzi://sketches/{env}/{id}/pages/{page}` is a page in lines; an object's every field is there
  for the one that needs it.
- **Pictures**: an agent places one by its address (fetched by the server through the outbound guard, checked, kept as
  the sketch's own like a pasted one — never linked to where it came from), or reuses a picture of the sketch or of the
  space's media; its lines say "image 2880×1280", never its bytes.
- "Three takes" is three pages in one call, each with a note saying what it tries, grouped under the request.
- A picture, a brief, a page of the space or another sketch's page as the starting point is the agent's to read; the
  guide says how to compose with the space's tokens and components rather than new values, how to make layers of what
  belongs together, and when a layer should arrange its members.
- A person's hand edits and an agent's land on the same objects: an operation made against an older version of an
  object is refused, as a stale write to the space is.

An agent never chooses: making, changing and linking pages is its; converting one into the space is a person's, as a
review is approved by a person and never by an agent today.

### 4.4 Everything through sdk-authoring

`sdk-authoring` is the one writer and validator of the space's documents; a sketch is one more document it owns, and
**nothing reaches a sketch without passing through it** — an agent's operation, a person's edit, a page of the space
or a part of one taken into a sketch, a sketch's page converted into the space. An agent has all the freedom of a
sketch, so it is held to all of it: whatever it writes is checked before it lands, and a mistake is refused with what
to do instead, never left for a person to find.

**Where it lives**: the sketch's types in `sdk-shared` (a `sketch` folder, types only); its linter in `sdk-authoring`
beside the page's; its codes in `AUTHORING_CODES` (`sketch-*`), one test per code as every code has; its refusals
written as authoring's are — where, what, and what to write instead (did-you-mean). The conversion both ways lives
beside `decompile`.

**What is checked**, in three groups:

- **What it is made of** — every kind, token, font, component, prop (against the component's declared props), picture
  and linked page exists; nothing is bound to data or carries an interaction (a sketch is static); every layer exists,
  none is inside itself; every object has a size and sits in a layer; an arranged layer's members carry no position of
  their own; the sketch is within its limits (§4.12).
- **How it reads** — text that does not fit its box (measured with its font, as the space's page will draw it); text
  covered by another object above it; an object outside its layer or its page; a control smaller than 44px; a button
  or link without words, an image without its text; text under 4.5:1 contrast against what is behind it; a picture
  shown larger than it was kept (it would blur); a colour, size or font that is no token where a token is close.
- **How it will convert** — a free layer that will not adapt at phone width; a look that differs from a class of the
  space by a hair (the class meant, or a new one?).

**An agent is held to all of it.** An agent's write with any problem in what it wrote is **refused whole** — nothing of
the batch lands — with every problem, where and what to write. What is meant on purpose is said on purpose: an object
may carry an **intent** for a check of **how it reads or how it will convert** that it knowingly breaks ("overlaps the
photo on purpose: the headline sits on it", "outside its layer: it bleeds off the edge"), and that check passes for that
object alone. **What it is made of has no intent**: a kind, token, component, picture, layer or page that does not
exist, a binding or an interaction, a sketch past its limits — refused, whatever the agent says. An intent is shown to
the person beside the object, so nothing the agent chose to break is hidden.

**A person is told, not stopped.** In the editor the same checks run as a person works; what is wrong is marked on the
object and listed in the page's issues (as the builder's Space Issues lists a space's), and the person fixes it, marks
it intended, or leaves it — it is their experiment. What it is made of is refused for anyone.

**Converting is checked twice**: a page with open problems is not converted until each is fixed or marked intended,
and the space's page it becomes is written through `authorSpace` and linted as any page — its accessibility and style
rules included.

### 4.5 The sketch editor

Sketches are a **module of their own in the builder** (`apps/builder` `modules/Sketches`), beside the space's pages:
the space's sketches listed, and each opened as an open surface — pan, zoom, its pages with their title, its notes
("Three directions for the pricing page — the second keeps the table"). It is a new editor, not the page's: the
builder's page editor places elements in flow, a sketch's places them freely. What it reuses is the side: the
inspector, the settings panels, the elements and components to drop.

Editing is **direct, as on Pizarra or Miro**:

- **Enter a page** (double-click, or Enter): it is live and editable where it sits; **Escape** steps back out, the
  sketch keeping its zoom and place.
- **Select, drag, resize, turn**: an object goes exactly where it is dropped, over or under the others, helped by
  guides as it moves (below); handles to resize and turn; shift keeps proportions; dropped into an arranged layer, it
  takes its place there, the drop line showing where.
- **Layers**: the layers panel shows the page's tree — rename, nest, reorder, hide, lock; ⌘G makes a layer of the
  selection; bring forward and send back within a layer; select through to what is under; alt-drag to duplicate.
- **Change it at hand**: a small floating bar on the selection for what is changed most — fill, colour, type, radius,
  shadow, opacity, the text itself (edited in place) — the space's tokens first; the builder's inspector in the side
  panel for the rest.
- **Elements and components** dragged in from the builder's panels; a picture pasted (⌘V) or dropped from the desktop
  becomes a picture of the sketch where it lands.
- **Undo, redo, and the keyboard** a designer expects: copy, paste, duplicate, delete, arrows to nudge (shift: 10px),
  zoom to fit, zoom to the selection.

**Guides while dragging**, as on Figma, Miro and Pizarra (`plugins/Board/snapping.ts`, which the editor's are written
after, not imported from):

- **Alignment lines**: as an object, a selection or a layer moves or is resized, a line appears where one of its edges
  or its middle meets an edge or the middle of another object, of its layer or of its page — drawn across everything
  that lines up there — and it snaps onto it.
- **Spacing**: it stops at the same distance from its neighbours as they keep between themselves, with marks showing
  the equal gaps; and at the **space's spacing scale** (its spacing tokens), so that what a sketch lays out by eye
  converts to gaps the space already names, not stray numbers.
- **Distances**: while dragging, the distance to its nearest neighbours and to its layer's edges, in pixels; holding ⌥
  over another object shows the distances to it.
- **Sizes**: resizing stops at the width or height of a neighbour, marked as the same size.
- **Turning** snaps to 15° steps with shift; **pages** moved on the sketch line up with each other the same way.
- **Feel**: an edge snaps within a few pixels **on screen** (Pizarra's 6), the same at any zoom; the stops are
  gathered once as a drag starts, so every move only looks up the nearest; holding ⌘ moves freely, with no snapping.
- **From the keyboard too**: a nudge that lands on a guide says so ("aligned with the left of heading Simple
  pricing").

**Part of the builder, not a tool beside it.** A sketch is drawn where the page's canvas is, on its dotted ground, with
both sidebars as they are — the comments, the activity and the inspector at hand — and the builder's own controls work
on it: the header's zoom (the sketch's zooms, the zoom a wheel left, "Show all") and its undo and redo take the sketch
while it is open (`CanvasControlsContext`), never a second set in the sketch. What only a sketch has — adding objects
and pages, the floating bar, the minimap — floats over the ground.

**After Pizarra** (`plugins/Board`), whose board already answers most of what a free surface needs — each written for
sketches, after it, not imported from it:

- **A minimap** in a corner (`minimap.ts`): the whole sketch as small shapes — its pages, notes and references — the
  view outlined, and where everyone else is looking and pointing in their colours; a click or a drag takes the view
  there. On a sketch of thirty pages it is how a person, or someone following, finds their way.
- **The sketch as a list** (`outline.ts`, `Outline`): every page a section in order, with its layers and objects in
  reading order, then the notes and references — for a screen reader, the keyboard and an assistant driving the
  browser; out of sight until opened or focused, and every change it offers one the surface makes. It is the layers
  panel's tree read aloud, the same words as the agent's lines (§4.3).
- **Arranging** (`arrange.ts`): what is selected aligned to an edge or a middle of all of it, spread to equal gaps, or
  tidied into a row or a grid at a spacing token — where each goes worked out from its box, the surface moving it.
- **Adding where the person looks** (`placing.ts`): a new object or page lands in a clear spot near the middle of the
  view, never far off and never on top of something when there is room; and **growing the next one** (`quick.ts`): from
  a selected object, a key makes another of its kind beside it, at the page's spacing, as a list or a row is built.
- **Searching** (`search.ts`): what does not match is dimmed on the sketch, what does is gone through one at a time —
  by words, kind, name or token, the same query the agent's search reads.
- **Since the person last looked** (`visits.ts`, `SinceVisit`): what others and their agents changed — how much, by whom
  — offered as they arrive and, shown, lit with the rest dimmed and brought into view; put away once seen. The activity
  (§4.8) says the same in its list.
- **Touch and pen** (`reach.ts`): a finger is given more room than a mouse — larger handles and snapping — and one finger
  on nothing pans; a pinch zooms.
- **Copy and paste between sketches** (`input.ts`): objects copied carry their own mark, so pasting them into another
  page or sketch keeps them whole, and text copied from elsewhere becomes a text object.
- **Pictures as they upload** (`pictures.ts`): a picture pasted or dropped shows at once from the page's own copy while
  it is kept (§4.2), and loads for everybody else when it is.

**Usable without a mouse, and without sight** — as Plitzi holds the pages people build to: every page, layer and
object is reached with the keyboard (Tab and the arrows through the layers, in their order); moved, resized and turned
from the keyboard; the layers panel is a real tree a screen reader reads ("heading Simple pricing, in layer hero, 3 of
4"), with what is selected, moved or refused announced; every control has words; nothing is said by colour alone;
focus is always visible; and motion follows the person's reduced-motion setting.

**How it is drawn — by browsers, never by a server**: a page is drawn as the space's page will look, each object
rendered as its element with the space's design and the page's tries over it, at the place and layer the page gives it
— static: a button does not press, a link does not go, a component shows its resting state. The editor draws the
entered page live, and the others as **thumbnails made by the browser itself** when a page is left or changes (it has
just drawn it). Where no builder is open — an export from the CLI, an agent that wants a picture — the CLI's own
browser draws it, on the machine that asks. The screenshot service is not involved: sketches add no load to the
cluster.

### 4.6 Trying a design without changing the space's

A colour, a font or a look changed on a page changes **that page only**: a token given another value is the page's
try, an object's look is the object's. Nothing is written in the space's classes or tokens, which every page of the
space uses. Each page says what it tries ("primary is darker; 3 objects use colours that are no token"); comparing two
pages, or a page with the space's page it was taken from, shows the differences.

When a page is chosen, its tries are listed one by one and the person decides for each: **for the whole space** (the
token changes everywhere it is used, which the list says), **for this page only**, or **not at all**.

### 4.7 Converting a chosen page into the space

Two steps: what is declared is mapped, and what is judged is laid out. **Only what is inside the page counts**: notes,
references and anything else loose on the sketch stay on the sketch, whatever lies next to the page or over it.

**Mapped, never guessed** — every object is an element kind and every layer a container: a heading a heading, a
component its instance, a shape a container with its fill, the layer tree the space's page's tree. Nothing is inferred
from where things sit.

**Laid out** — a sketch's page places things at one width and the space's page must be right at every width; what is
decided is how each layer places its members:

- **Arranged layers** convert as they are: containers laid out the same way, responsive like any page.
- **Free layers** are laid out by **the person's agent, looking at the page**: it reads the page's lines and the mapped
  tree, sees the page (its browser, or the CLI's picture — §4.3), and writes the space's page through authoring — each
  free layer made a row, a column, a grid or kept positioned (a hero composed over a picture, a decoration, a badge), as
  the picture says it should behave. Rules help it where they are sure (rows of what shares a top, columns of what
  shares a left), and only there. Without an agent, the rules alone, and what they cannot place kept positioned.
- The result is shown at the page's width and at phone and tablet width beside the sketch's page, every area still
  positioned marked; the person accepts it, changes a layer's arrangement on it, or asks the agent again.
- **Pictures are references**: each of the sketch's own pictures becomes an empty `image` element in its place (§4.2);
  the space's own pictures stay; the review lists the images to set.
- **Looks become classes**: objects that look the same become one class, named from what they are ("plan card", "hero
  heading"); a look matching a class the space already has uses that class. The person sees the classes before they
  are written, and renames or merges them.
- **Elements whose nature is to change** — a list over data, a disclosure, a carousel, a form — were drawn as they look
  at one moment (three cards written out, the disclosure open); they become the space's elements with that content, for
  the person to wire to data and flows on the space's page.

**Choosing exactly what converts.** Converting is granular: before anything is written, the person picks **what** and
**which**, and the review shows the result of that choice only.

- **Which layers** — the whole page, or the layers ticked in its tree (the hero alone, the plan grid without its
  heading); what is not ticked is not written, and on a page of the space being replaced it stays as it is.
- **What of them**, each part on or off:

| Part | What it writes | Off means |
| --- | --- | --- |
| **Structure** | the elements and containers: the layer tree, each object's kind, the layout found (§ Laid out above) | — always on: the rest hangs from it |
| **Style** | the looks, as classes (new, or the space's own where they match) and the elements' own style | the space's page keeps its styles (replacing), or the new elements come unstyled |
| **Content** | the words, a field's label and placeholder, a component's props as written on the page | replacing, each element keeps the words it has where it is matched; new elements take the page's words |
| **Design tries** | the tokens tried, each decided as §4.6 says | the space's tokens untouched |
| **Components changed** | a component changed on the page, as a change of it or a new one | instances of the space's component as it is |
| **Images** | an empty `image` element where each of the sketch's own pictures was (§4.2) | no element in their place |
| **Links** | a flow's links as the pages' links (§4.10) | the links not written |
| **Comments** | the page's open threads moved to the elements they were on (§4.8) | the threads stay with the sketch |

- **Presets** for what is chosen most: **"Structure and style"** (the layout and the look, nothing else — the
  space's words, tokens and components untouched), **"Everything"**, and the last choice made in this sketch.
- The phone and tablet check, the classes to rename and the images to set are those of what was chosen; a part left
  off is said in the space's change ("from page p7 of sketch s3: structure and style of the hero").

Then, as the sketch's page started:

- **Make it a page** — slug, title and layout asked for; one change in the space's history naming the sketch's page.
- **Replace a page** — a sketch's page taken from a page of the space writes back what changed, layer by layer: the
  space's page's address, SEO and settings kept, its structure kept wherever it was not changed. If the space's page
  changed since it was taken, the person sees what changed on each side and chooses — never a silent overwrite.
- **Replace a part** — a sketch's page taken from a part of a page of the space writes that container and nothing else,
  with the same check if the part changed meanwhile.
- **A flow at once** — the pages of a flow (§4.10) converted together, its links made the space's pages' links.

Into the environment open: main, or a branch to go through review first. Whatever is written is checked as any write:
what the space no longer has is refused with what to fix, never half-applied.

### 4.8 Comments and activity: the space's own, not the sketch's

A sketch brings no conversation of its own: it joins the one the space already has, so a sketch is talked about,
followed and handed to an agent the way a page of the space is.

**Comments** (`@plitzi/sdk-shared/comments`, the builder's `modules/Comments`, the MCP's comments tool). A thread pins
to an object of a sketch's page as it pins to an element of the space's page — where `pageId` names the page, layout or
component it is in, it names the sketch's page — and everything a thread is comes with it unchanged: its status, who
it is assigned to, `@` mentions, its breakpoint and theme, internal notes, the agent that wrote for a member
(`client`). So:

- **A sketch's review is a conversation**: "the darker one, but with the photo of the first" pinned on the object it is
  about; a thread assigned to a member is worked by their agent, which reads it, changes the page (§4.3, held to §4.4)
  and answers in the thread, as it works a space's page's threads today.
- **A client comments on a sketch** through a review link (Team and Partner): their threads are `shared`, and what a
  guest writes waits for the team's approval before an agent may act on it — the rule that holds for pages holds here.
- **Feedback follows the idea**: when a sketch's page becomes the space's, its open threads move to the elements its
  objects became, so what was said about the hero is still on the hero; resolved ones go with the sketch.
- **Ephemeral includes its talk**: deleting a page or a sketch deletes its threads with it — the confirmation says how
  many.

**Activity** (`@plitzi/sdk-shared/activity`, `plitzi_activity`, the builder's activity). A `sketch` kind joins
`change`, `publish`, `action`, `access`, `comment`, `branch` and `review`, **read off the sketch's records themselves**
— never a second log. A sketch keeps no history, so the activity says what its records say:

- **a sketch made or deleted** — by whom, under its title;
- **a page made** — by whom, through which agent, from what (empty, a page of the space, a part, another page);
- **a page changed** — that it changed since the reader last looked, and who changed it last; never each operation;
- **a page converted** — into which page of the space (also that page's `change`, naming it);
- **a page deleted** — by whom and when, under its title: the one line a deleted page or sketch leaves, so whoever
  follows it knows the subject is closed.

So **an agent follows a sketch as it follows a space**: it makes three takes, then waits on the activity
(`plitzi_activity { wait }`) for the person to change one or comment on it, and picks up from there. **A person sees
what an agent did** in the builder's activity, beside what was done to the space's pages, and opens the sketch from it.

**Connected, not copied** — what else a sketch uses of the space, each kept where it lives:

| The space's | What a sketch takes from it |
| --- | --- |
| Design system: tokens, fonts, classes | its looks by name (§4.1); a try on a token decided change by change when chosen (§4.6) |
| Components | instances on a page with their props; a component changed on a page is a copy until chosen |
| `sdk-authoring` | every write checked (§4.4); the space's page a sketch's page becomes written as any page |
| Branches and reviews | a chosen page written into a branch, to go through review before main |
| Change history | the space's page a sketch's page became names it in its change |
| Comments and activity | above |
| Review links | a sketch, or a group or flow of its pages, shown to a client |
| Roles and permissions | who may sketch, who may convert (§4.11) |

### 4.9 Realtime: as on Pizarra, as in the builder

Several people and agents in one sketch see each other work as they do on Pizarra and in Plitzi's builder today —
live, without saving or reloading:

- **Presence**: who is in the sketch and on which page, with their colour and name, an agent named by its application;
  joined and left said once, never again for a reconnection (the builder's `presenceAnnouncer`).
- **Cursors and selections**: each person's pointer and what they have selected, in their colour. On a page of the
  space a pointer travels anchored to an element (`CollaborationHelper`: peers lay a page out at different widths); a
  sketch's page has one width, so it travels as the page's own coordinates, as Pizarra's does — exact on every screen
  at any zoom.
- **Objects moving live**: a drag, a resize, a turn or text being typed is seen as it happens, streamed while it lasts
  and written once when it ends (one object, its version — §4.2). An object in someone's hands shows whose, and a
  second person grabbing it waits for the drop rather than fighting it.
- **An agent's work, played**: an agent's operation arrives as the builder plays an agent's change on a page today
  (`agentReplay`) — its cursor going to each object as it is made or moved.
- **Following**: click a person or an agent to follow their view.
- **Comments and activity**, live as they are everywhere in the space (§4.8).

**On the builder's connection, not one of its own**: all of it travels on the connection the builder already holds
(its subscriptions, `@plitzi/sdk-shared/websockets` events), with new events for sketches; a sketch opens no second
socket. The platform's realtime channels (`docs/en/realtime.md`) are for spaces' pages — Pizarra is one — and stay
theirs.

**Realtime carries, Mongo keeps**: what travels live is only what is happening; what lasts is each object's write to
the `sketch` collection. A connection that drops loses nothing — on reconnecting, the editor reads the sketch again —
and Redis, which carries the messages between servers, holds nothing a sketch needs to survive.

### 4.10 Flows: pages linked into a navigation to try

A sketch holds a whole site's worth of pages — the home, the pricing, the sign-in, the checkout's three steps — and
they can be **linked** to simulate moving through them, as a design tool's prototype does:

- **A link is the sketch's, not the element's.** A button, a link or any object of a page may go to another page of
  the same sketch. The page stays static: nothing on it runs; the sketch knows that this object leads there.
- **Playing a flow**: "Play" on a page, or on a flow, shows it alone, as a visitor would see it; pressing an object
  that leads somewhere moves the view to the page it goes to — a short pan and zoom across the sketch, or straight to
  it — and back goes back. Escape returns to the sketch at the page reached.
- **States are pages, reached by a link**: "open the menu" leads to the page with the menu open, "send" to the one with
  the errors — so a page stays static and the flow still shows what happens.
- **A flow** is a named set of pages of one sketch, with a first one ("Checkout: cart → details → confirmation"); a
  link never leaves its sketch; a sketch may hold several flows. Played from a review link, a client clicks through.
- **Seen on the sketch**: the links drawn as arrows between pages when asked (a flow's map), hidden otherwise.
- **An agent links too**: "the Pay button goes to p9" is one operation, its line `[goes to p9 "Checkout"]`;
  `sdk-authoring` refuses a link to a page that does not exist; a page deleted takes the links to it with it, the
  confirmation saying which.
- **Converted together**, the links become the space's pages' links (§4.7); a link to a page that is not converted is
  dropped, and the review lists it.

### 4.11 Who may use sketches

After the space's own permissions (`SPACE_PERMISSIONS`, the roles of `PLATFORM_SPACE_ROLES`), a little more open where
it is safe to be: a sketch changes nothing of the space, so making one asks less than changing a page of the space —
converting a sketch's page asks exactly what the write it makes asks.

| Who | With sketches |
| --- | --- |
| Anyone who can open the space (`spaceView`) | sees its sketches, plays their flows, comments where they may comment |
| Anyone who can edit anything of it — content, design, code or tests (`spaceContent`, `spaceUpdate`, `spaceCode`, `spaceTests`) | makes, changes, links and deletes sketches and pages — a content editor may explore a layout, and a designer the words |
| Converting a page into the space | what that write asks: `spaceUpdate` (structure, pages) — and `spaceContent` alone for a page that changes only words and pictures of a part |
| A token tried, written for the whole space | `spaceDesignSystem` while the design system is locked, as for any change of it |
| Deleting someone else's page or sketch | anyone who may make sketches; the confirmation names whose it is and, for a sketch, how many pages go with it |
| A client on a review link | the sketch, group or flow shared with them: sees, plays, comments — their threads waiting for approval |
| An agent | what the member it acts for may |

### 4.12 Limits

**How many sketches a space holds, and how much of pictures they keep between them, grow with the workspace's plan**;
a sketch itself is the same bounded surface on every plan — **what fits on it fits**, as on a whiteboard.

| Limit | Free | Team | Business, Partner |
| --- | --- | --- | --- |
| Sketches in a space | 1 | 10 | 30 |
| Pictures of all its sketches | 25 MB | 250 MB | 1 GB |
| One sketch | 50,000 × 50,000 px — about thirty desktop pages side by side and fifteen rows of them | same | same |
| Objects on one page | 2,000 | same | same |
| One picture, as kept | 1 MB (WebP, at twice its shown size) | same | same |

The values are a start, to be measured before they ship — against Mongo's cache and the nightly dump (plitzi-platform
`docs/09-scaling.md`), the size of a page's document, and how a sketch draws at its fullest. They are kept as the
plans' other numbers are (a `plan` column), so a plan changes them without a change of code. A write past a limit is
refused with what is used and what is left, and the plan that has more, as the platform's other plan refusals say it;
each sketch shows how full it is, and the sketches' list how many are left. A workspace that moves to a smaller plan
keeps what it has — nothing is deleted for it — and makes no new sketch, page or picture past the new limits until it
is under them.

### 4.13 Exporting

A page or a flow can be taken out of Plitzi as a picture: **PNG** of a page, **PDF** of a page, a flow (a page of the
PDF per page of the flow, in its order) or a whole sketch. From the builder, the browser makes it from what it draws;
from the CLI (`plitzi space sketch export <id> [--page <page> | --flow <flow>] --png/--pdf`), the CLI's own browser
draws it on the machine that asks — the one an agent uses to see a page. An export is a picture — no link back, no
content to import again.

### 4.14 From a sketch to a template

What a sketch explored can also leave the space as something others start from — the two kinds of template Plitzi
already has, never a third:

- **A space template, from a sketch** — its pages, or a flow of them, made into a **new space**: each chosen page
  converted as §4.7 says (the same granular choice of layers and parts), the source space's design system and the
  components the pages use copied with them, the sketch's design tries written as the new space's tokens when chosen.
  The new space is published and offered as a `SpaceTemplate` (`plitzi-sdk-server`), as any template is: its name,
  category and visibility (the author's, the workspace's) chosen; a public one goes through the platform's review, as
  every public template does. The new space counts against the workspace's spaces like any other.
- **A snippet, from a page or some of its layers** — the chosen layers converted the same way into a snippet: one
  subtree, the style that dresses it, a name and a description (`authorSnippet`, `docs/en/authoring-spaces.md` §
  Snippets), shown in the builder's assets and dropped into any page as a copy. A section explored once — a pricing
  table, a hero — is then at hand for every page.

Both are conversions, so they hold to everything a conversion does: chosen by a person, never an agent; checked by
`sdk-authoring`; only what is inside a page counts (§4.1); free layers laid out (§4.7). And pictures follow the one
rule there is: **a sketch's pictures are never copied** — not into the space, not into a template, not into a snippet.
A template, as a page, gets an empty `image` where each was (§4.2), for its author to set from the new space's media
before it is offered.

## 5. Decisions

| # | Question | Proposed |
| --- | --- | --- |
| D1 | Where sketches live | A collection of their own (`sketch`), never in `space` or `style`; nothing of a sketch writes to the space until a person chooses one of its pages (§4.2) |
| D2 | What a sketch is | An open surface of pages, each a root layer of the sketch's tree; a page holds layers (what become containers) holding free objects, each an element kind of the space with its box and look, after Pizarra's model (§4.1) |
| D3 | What a sketch is for | A new page, a change to a page of the space, or a change to a part of one — seen in the page around it (§4.1) |
| D4 | What a sketch does | Nothing: it is static — mockups of the space's elements, with no data, interactions or states; another state is another page |
| D5 | How an agent reads and writes one | One line per layer and object, and the page seen in its browser or as the CLI's picture when it must judge the look; operations by id — never the JSON, never a markup to reparse (§4.3) |
| D6 | Who validates | `sdk-authoring`, every write; an agent refused whole on any problem, an intent allowed only for how it reads or converts, never for what it is made of; a person told, not stopped (§4.4) |
| D7 | How it is edited | Directly, as on Pizarra or Miro, usable with the keyboard and a screen reader; the builder's inspector beside (§4.5) |
| D8 | How it is drawn | By browsers only: the builder's (thumbnails included), the agent's own, or the CLI's local one; no server draws a sketch (§4.5) |
| D9 | A token tried | The page's; written for the space only change by change when chosen (§4.6) |
| D10 | Converting | Layers and kinds mapped; free layers laid out by the person's agent from the page, rules only where sure; checked at phone width; a new page, a page or a part replaced, a flow at once (§4.7) |
| D11 | Pictures | Kept in the `sketch` collection (binary WebP, a tiny base64 preview inline); never copied anywhere — not into the space, a template or a snippet: empty images to set, `image-without-picture` holding the page from publishing (§4.2, §4.14) |
| D12 | Who chooses | A person, always |
| D13 | Talking about a sketch | The space's comments and activity; the activity says a sketch made or deleted, a page made, changed, converted or deleted, read off the sketch's records (§4.8) |
| D14 | Realtime | As on Pizarra and in the builder, on the builder's own connection; Mongo keeps, realtime only carries (§4.9) |
| D15 | Navigation | Links between the pages of one sketch, played as a prototype; flows; links become the space's pages' links when converted together (§4.10) |
| D16 | Permissions | The space's, a little more open: anyone who may edit anything of it may sketch; converting asks what its write asks (§4.11) |
| D17 | Limits | Sketches per space and pictures per space growing with the workspace's plan (Free 1 sketch); each sketch the same bounded surface on every plan, what fits fits (§4.12) |
| D18 | How long a sketch lasts | As long as someone keeps it: deleted for good at will, nothing kept but a line in the activity (§4.2) |
| D19 | Widths | Desktop pages first; tablet and phone pages in a later phase |
| D20 | Branches | Sketches belong to the space, not to a branch; a chosen page is written into the environment open |
| D21 | Exports | PNG and PDF of a page, a flow or a sketch — from the builder's browser, or the CLI's local one (§4.13) |
| D22 | Pages nobody comes back to | Only a person deletes; a sketch offers, as a list to confirm, never silently, to clear the pages untouched for months |
| D23 | Backups | The `sketch` collection is in the space's nightly backups, pictures included: ephemeral, but the client's work; a restore brings it back |
| D24 | A project (`plitzi create --from`) | Carries no sketch: sketches have no value outside the cloud, where they are worked, played and converted |
| D25 | The words | Sketch, page, layer, object, flow, note, reference — the same in the code, the MCP, the CLI, the builder and every doc (§ The words) |
| D26 | What is loose on a sketch | Notes and references (pictures) outside every page, to look at while working; never converted — only what is inside a page counts (§4.1, §4.7) |
| D27 | Guides | Alignment lines, equal spacing, distances and same sizes while dragging, snapping within a few screen pixels at any zoom, gaps snapping to the space's spacing tokens; ⌘ to move freely — after Pizarra's snapping, as Figma and Miro (§4.5) |
| D28 | What converts | Granular: which layers (the page, or those ticked) and what of them — structure always, style, content, design tries, components, images, links and comments each on or off; presets "Structure and style" and "Everything" (§4.7) |
| D29 | Templates | A sketch, or a flow of it, made into a new space offered as a `SpaceTemplate` (visibility and review as every template); a page or some of its layers made into a snippet; both are conversions, chosen granularly; the sketch's pictures are never copied — empty images to set (§4.14) |

## 6. Phases

1. **1a — Sketches, alone**: the sketch model, its collection and its limits; its linter and codes in `sdk-authoring`;
   the sketch editor with browser thumbnails and one live page; direct editing (free placement, layers, guides,
   arranged layers, the floating bar, the inspector, undo, the keyboard and a screen reader); pages empty or
   duplicated; notes; links and playing a flow; delete; the MCP's lines and operations; the CLI's export; permissions.
   What it proves: that people and agents explore well in it.
2. **1b — Sketches, together**: realtime on the builder's connection (presence, cursors, objects moving live, an
   agent's work played, following); comments pinned to a page's objects; the `sketch` kind of the activity.
3. **2 — Into the space**: converting — layers and kinds mapped, looks into classes, free layers laid out by the agent
   from the page (rules where sure), the phone and tablet check, empty images and `image-without-picture`; make a page;
   a token tried decided change by change; a flow converted at once; threads following a page into the space.
4. **3 — From the space**: a page of the space and a part of one into a sketch, the rest of the page drawn around a
   part; replace a page or a part, writing only what changed.
5. **4 — Further**: tablet and phone pages; review links of a sketch; exports; templates and snippets from a sketch;
   comparing pages; blocks repeated across pages offered as components, ticked by the person, never made silently.

Two things are measured before their phase is built, not after: **the editor** (a prototype of the free editor drawing
a full page of real elements, zoomed and dragged, before 1a), and **the conversion** (ten real pages laid out by agents
and judged at phone width, before 2).

**The editor, measured.** The prototype is the builder's `modules/Sketches`, drawn where the page's canvas is, on its
dotted ground, with both sidebars: a page is a builder canvas of the space's own elements (its design, classes and
fonts), placed by CSS over what their classes say, with the handles that pick, move and resize them above it. A page of
205 objects drags, pans and zooms at the display's rate (120 Hz) with its slowest frame at 9–17 ms: while a drag runs,
the drawn elements are moved in their frame and the handles follow, and the canvas is drawn again once, when the pointer
is let go. So 1a keeps that shape — a canvas per page, never a re-render per move. Until 1a the prototype keeps a sketch
in the browser, one per space.

Every phase ships with its surfaces (§8): a phase is done when its docs, MCP guide, CLI, skills and checks say what it
added.

## 7. Open questions — settled when their phase comes

- **How well an agent lays out a free layer from its page**: measured as said above, before the rules' share and the
  guide's recipe are settled.
- **One page per width, or one page with a layout per width**, when tablet and phone come: a design tool keeps a frame
  per device; a page of the space has one tree with styles per breakpoint. Proposed: a page per width, matched to the
  space's breakpoints when converted.
- **"Make these three cards a list over data"**: whether the conversion offers it for repeated objects, to be decided
  with the conversion.

## 8. What changes where

A feature is not done until every surface that describes it says it (`AGENTS.md` § Documentation — one owner per fact),
**in the same words** (§ The words): sketch, page, layer, object, flow, note, reference — never "canvas", "board",
"artboard" or "frame" for any of them, in code names, MCP resources and tools, CLI commands, the builder's labels and
every doc. The code owns what is true; each surface says it once, in the owner's words:

| Surface | What changes |
| --- | --- |
| The code | `sdk-shared` `sketch/` (types: `Sketch`, `SketchPage`, `SketchLayer`, `SketchObject`, `SketchFlow`); `sdk-authoring` (the sketch linter, `sketch-*` codes and `image-without-picture` in `AUTHORING_CODES`, the conversion both ways beside `decompile`, `explain` for sketches); `sdk-shared` `activity` (the `sketch` kind) and `comments` (a sketch's page as an anchor); `sdk-shared/websockets` (the sketch events) |
| Authoring skill (`packages/sdk-authoring/skills/plitzi-authoring`) | a `reference/sketches.md` — what a sketch and its pages are, their checks and intents, when to use layers and arrangements — routed from `SKILL.md`; `reference/authoring-errors.md` generated with the new codes; budgets held by `skills.test.ts` |
| MCP (`apps/mcp`) | `plitzi://sketches` resources (a space's sketches, a sketch, a page in lines) and the sketch and page operations; the guide (`helpers/guide/`) with them; the `sketch` kind in `plitzi_activity`; comments on a page's objects; `tests/guide.test.ts` failing until each is in the guide, the token budget raised with why |
| CLI (`apps/cli`) | `plitzi space sketches` (a space's sketches), `plitzi space sketch <id>` (a sketch, or a page in lines with `--page`), `plitzi space sketch export <id> [--page \| --flow] --png/--pdf`, `plitzi space sketch delete <id> [--page]`; the `sketch` kind in `plitzi space activity`; `README.md` (every command and option) and the CLI skill (`skills/plitzi-cli`) |
| Generated project `AGENTS.md` (`apps/cli/src/scaffold/project.ts`) | one line: sketches live in the space, not in a project, and are worked through the MCP |
| `docs/en` | `sketches.md` — what this RFC becomes when it ships (the RFC is then deleted); `activity.md` (the `sketch` kind) |
| This repo's `AGENTS.md` | the rules that go wrong most, once they are known: a sketch never writes to the space; every sketch write goes through `sdk-authoring`; the words are one set |
| `plitzi-sdk-server` | the `sketch` collection and its API; permissions (§4.11) beside `SPACE_PERMISSIONS`; the limits as plan columns (§4.12); the builder's activity and comments reading the new kind and anchor; its `AGENTS.md` and docs |
| docs.plitzi.com (`plitzi-sdk-server` `prisma/seeds/spaces/platform/docs`) | a reference page for sketches (`docs-*.ts`), the team guide (`docs-guide-team.ts`) for review links of a sketch, the pricing page's feature list (sketches and pictures per plan), and the templates' guide (a template from a sketch); held by `docsAccuracy.test.ts` |
| `plitzi-platform` | Mongo's sizing and the nightly dump's, with the sketches' pictures in both (`docs/09-scaling.md`, `docs/04-backup-restore.md`, the quota's comment) |
| Releases | the pending `.changeset/release.md`, under the areas it touches |
