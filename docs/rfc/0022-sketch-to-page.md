# RFC 0022 — Sketches: try ideas for a space before they are pages

- **Status:** Proposal, rewritten — under review; no work started
- **Author:** Plitzi
- **Date:** 2026-10-01 (revised 2026-10-06; rewritten 2026-12-13: from "sketch to page" to a canvas of sketches)
- **Scope:** the builder (`apps/builder`: the canvas, the sketch editor, choosing a sketch), the sketch model and its
  conversion to and from the space's schema (`packages/sdk-shared`, `packages/sdk-authoring`), the MCP (`apps/mcp`: an
  agent reading and changing sketches), the screenshot service (the canvas's pictures), and `plitzi-sdk-server` (where
  sketches are kept, metering, the plan's ceiling)

---

## 1. Summary

A space gets a **canvas of sketches**, as a whiteboard or a design tool has: an open, zoomable surface where ideas for
the space are composed freely and laid side by side — three takes on the home page, two on the pricing table, the
sign-in at phone width beside the desktop one. On a sketch **every object is free**: dragged anywhere, resized, turned,
layered over and under the others until the page looks as wanted — a headline over a picture, a badge tilted across a
card's corner, a shape behind a button. Sketches are compared, commented on and thrown away.

**A sketch is static**: a picture of a page — a mockup — made of the space's elements. Nothing on it runs: no data, no
interactions, no forms that send, no states that change. Another state — the menu open, a card hovered, the form with
its errors — is another sketch beside it, and the canvas may link one sketch to another to simulate moving through
them (§4.10). What a page does is wired on the page, once it is one.

**A sketch is ephemeral**: an experiment, not an asset. It is made to try something, and once tried it has given what
it had — people delete sketches freely, one by one or a whole group, and nothing is lost by it. What lasts is what a
sketch becomes when it is moved into the space.

A sketch is **completely apart from the space**: whatever is done on it — a page taken onto it rewritten, a colour, a
style, a component, an image added — stays on the sketch. Nothing on the canvas is published, routed, counted as a page
or written in the space's change history, and nothing on it ever writes to the space. Exploring is free of risk;
throwing an idea away leaves no trace.

When one is right, a person **chooses it** and it is **converted into the space's schema**: a new page, or the content
of one that exists — the one way from the canvas into the space.

A sketch is **a set of objects, not a document**, after Pizarra's board and Miro's: each object is a Plitzi element kind
(a heading, a button, an image, a component of the space…) with its box on the sketch, its order and its look, in
**layers** that stand for the page's containers.
An agent reads a sketch the way Pizarra's agent reads Pizarra — **one short line per object**: what it is, what it says,
where it is, what it is in, how it looks — and changes it with operations on those objects by id. Because every object
is already a kind of element of the space, converting a sketch into a page is a mapping, never a guess at what a
rectangle meant. Plitzi runs no model for this: agents are the person's own, through the MCP.

## 2. Why, for Plitzi

- **There is no place to explore.** Today an idea is tried on the page itself — every attempt a change in the space's
  history, the live page one publish away from it — or on a branch, which is for changing the space, not for comparing
  five takes on one page side by side.
- **A page is built in flow; an idea is composed freely.** Containers, stacks and grids are how a page stays right at
  every width, and the wrong tool for "what if the photo bled under the headline". Sketches give the free composition
  first, and the conversion turns it into a page.
- **Exploring is what agents do best.** Asking for three directions is one sentence; reading them is a glance at the
  canvas. The bottleneck today is where to put them, in a form an agent reads at a glance.
- **It is the start of the work, where people decide whether to stay.** A first session that ends with four takes on
  their home page, one a click away from being the page, is the shortest way to show what Plitzi is.
- **It serves the plans that sell collaboration.** An agency shows a client three directions on one link, the client
  comments on the sketch they like (reviews, review links and comments exist — Team and Partner).

## 3. What exists already

| Piece | Where | What it gives this feature |
| --- | --- | --- |
| A free board of objects, and an agent that works on it | Pizarra (`plitzi-sdk-server` seed `showcase/pizarra`): `board/model.ts` (each element's box, `z`, `group`, `parent` frame, a frame's `layout: 'column'`, colours stored by name), `agent/describe.ts` (a board as one line per element), `agent/place.ts`/`tools.ts` (what an agent places, answered with what it did not say) | The model and the agent's reading to follow. Pizarra is a space, not a platform package: the sketch model is written in the workspace after it, not imported from it |
| A tree kept beside the pages' | `SpaceComponent` (`sdk-shared` `types/SchemaTypes.ts`): a `flat` of its own | The precedent for something of the space that is not in `schema.flat` |
| Pages the site never serves by their address | `pageType` `maintenance`/`unavailable` and `enabled: false` skipped by `routes.ts`; `sitemapPaths` leaving special types out | Every place a sketch would have to be left out of, were it inside the space (§4.2: it is not) |
| Element kinds and their attributes | `sdk-elements` declarations, `plitzi explain <type>` | What an object of a sketch can be, and what it carries |
| Authoring's rules | `sdk-authoring` (lint, `AUTHORING_CODES`, did-you-mean refusals) | A converted sketch is held to the rules every page is; a bad operation is refused with what to write |
| Editing a page | the builder: `BuilderOverlay` (selection, `BuilderOverlayDrag`), `Elements` (`useDragElement`), the StyleInspector (`sdk-style/builder`), the element settings panels | The properties side of the sketch editor: the inspector, the settings, the elements to drop |
| A pan-and-zoom canvas | plitzi-ui's `TreeCanvas`, used by the builder's space map (`App/components/SpaceMap`) | The surface to start from |
| Pictures; writing pages through the MCP | `plitzi_look` and `look`, the screenshot service; `plitzi_apply` | An agent seeing a sketch; the canvas's thumbnails; the conversion's writes |
| Comments, reviews, review links | `apps/builder` `modules/Comments` (pins, mentions), `Reviews` (`ReviewLinks`); review links from Team (`workspaceCatalog.ts`) | Commenting on a sketch; showing a canvas to a client |

`plitzi_render` is not this: it draws a self-contained widget outside any space. A sketch belongs to a space, uses its
design and becomes its page.

## 4. The design

### 4.1 What a sketch is: layers of free objects

A sketch is a **surface at a width** (desktop, tablet or phone) holding **layers and objects**. Each object is:

- **a kind** — an element kind of the space: `heading`, `text`, `button`, `link`, `image`, `icon`, `input`, a `shape`
  (a rectangle or an ellipse: a background, a divider, a blob), or a **component** of the space with its props;
- **its box** — `x`, `y`, `width`, `height` in its layer, a `rotation`, and its **order** in the layer (`z`: higher is on
  top);
- **where it is** — its **layer** (it moves with it);
- **what it says or shows** — its text, its picture (one of the sketch's own, §4.2), a field's label and placeholder:
  all of it written on the sketch as it should read (realistic words, never placeholders like "Lorem ipsum"), never
  bound to data;
- **how it looks** — fill, colour, type (font, size, weight, line height), radius, border, shadow, opacity — colours
  and fonts **by the space's token names** (`primary`, `surface`, `display`) as Pizarra stores colours by name, so a
  sketch follows the space's design and both schemes; a value picked by hand is stored as picked;
- optionally **a name** a person or an agent gives it ("hero", "plan card"), which the conversion keeps.

**Layers are the sketch's structure.** Objects live in **layers** — a layer is a box of its own that holds
objects and other layers, as a design tool's layers panel nests them ("hero" holding "background", "headline" and
"tag"; "plans" holding three "plan card" layers). A layer stands for what will be a **container** of the page: the
layer tree a person or an agent builds is the page's tree, declared, never inferred from where things happen to sit.
Inside a layer, objects are free — placed, overlapped, turned at will — and moving a layer moves all it holds.

**A layer may arrange what is in it**, as Pizarra's column frame does: free (the default — members stay where they are
put), or a `column`, `row` or `grid` with its gap, padding and alignment — a layer that stacks what is dropped into it.
A sketch mixes both: a free hero of overlapping objects above a row of cards that arranges itself.

A sketch starts **empty**, **from an existing page** (§4.7, the same layers the other way: each container of the page
a layer, each element an object where the page's render puts it, stacks kept as arranged layers — the page untouched),
**from another sketch** (duplicated), or **by an agent** (§4.3).

### 4.2 Completely apart from the space

Sketches are stored **in a collection of their own**, never in the space's: the space's document is in `space` and its
classes in `style` (`plitzi-sdk-server` `services/mongo/models`); sketches go in `sketch`, one document per sketch (its
layers and objects, its tries, its notes), naming its space by `spaceId` — so removing a space for
good (`spaceDocuments.ts`, which asks every collection by `spaceId`) removes its sketches with no code of their own. Each
object carries a version and a write changes one object, so a person and an agent working on the same sketch at once
collide only on the same object.

**Pictures live in the sketch's own collection, never as files.** A picture pasted, dropped or copied onto a sketch is
kept in Mongo in the `sketch` collection itself: its bytes in a document of their own there (marked a picture, naming
its sketch and space), so the sketch's document stays small and reading a sketch never carries the bytes of its
pictures; the sketch's object names the picture and carries a **tiny preview inline** — a few hundred bytes of base64,
drawn at once while the picture loads. The bytes are stored as binary, not base64 (a third smaller), compressed
(WebP), at twice the size the object is shown — sharp on a high-density screen — and no larger than a cap per picture
and per sketch, set against Mongo's cache and the nightly dump and measured, not guessed. No file, no bucket, no
upload to clean up: deleting a sketch deletes its pictures with it, by `sketchId`, and removing a space for good does
too, by `spaceId`.

**A sketch's pictures never reach the space.** They are visual references — a screenshot to work from, a stand-in
photo, a mood — not the page's content. When a sketch is chosen, each of its own pictures leaves an **empty image** in
the page where it was: an `image` element — its type kept, as every object keeps its kind — with its size, its fit and
its text, only its picture missing, for the person to set from the space's media; the review before the page is
written lists them. Until each is set, a new page code of `sdk-authoring`, `image-without-picture`, says so wherever
the space's issues are read — the builder's Space Issues, the MCP, the CLI — and the publish gate refuses to publish
the page with one, as a hole a visitor would see. A picture that was already the space's (taken from
its media, or on a page taken onto the sketch) stays as it is: it was the space's all along.

Nothing on a sketch reaches the space until a person chooses it:

| On a sketch | Where it lives | Reaches the space |
| --- | --- | --- |
| Its objects: what they are, say and show, where they sit | the sketch | only when the sketch is chosen and converted |
| A token's value tried, an object's look | the sketch (§4.6) | only change by change, when chosen |
| A component changed on it (its definition, not one instance) | a copy of the component on the sketch | only when chosen, as a change of the component (or a new one) the person decides |
| A picture pasted, dropped or copied | the `sketch` collection, beside the sketch (above) | never: the page gets an empty image in its place, to set from the space's media |
| A page taken onto it | a copy; the page untouched | only by "replace a page" |
| Data, connectors, interactions, server actions | none: a sketch is static | never: wiring is done on the page once it is one |

So publishing never sees a sketch — not in the site, the sitemap, `llms.txt`, the space's JSON sent to visitors, nor a
page count of the plan; the space's history and undo know nothing of the canvas.

**Ephemeral, and kept as such**: a sketch has an undo of its own while it is worked on, and no history, versions or
backups beyond it; deleting one — or a group, or every sketch of the canvas — deletes records, at once and for good,
after one confirmation. Nothing else of the platform refers to a sketch, so nothing breaks when one goes; the one link
kept is the other way: a page made from a sketch names it in its change, and that note outlives the sketch.

The separation is one way, on purpose: the space's design and components reach a sketch (it looks as the page would),
nothing of a sketch reaches the space. A token or component the space removes later shows on the sketch as missing, and
choosing the sketch says so — a sketch is never repaired by changing the space.

### 4.3 How an agent reads and changes a sketch

Never as JSON, and never as a picture alone: **the picture and the lines together**. A sketch read through the MCP
comes with its picture at its width (what it looks like — what an agent judges a composition by) and, as Pizarra's
agent reads its board, **one line per layer and object**, nested as the layers are, the top of each layer last (what
it is made of — the ground truth a picture cannot give):

```
sketch b7 "Pricing — bold" 1440×2200, desktop, from page "pricing"; tries: primary #1e3a8a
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
layer, make a layer of a selection, set a layer's arrangement, duplicate, delete; and for the sketch, try a token's
value. Each call answers with
what it did not say — where an object landed, how large its text came out — and, asked, a picture of the sketch at its
width (`look`), as Pizarra's answers do. A bad operation is refused with what to write (an unknown kind or token, a
layer that does not exist, text that does not fit, an object covering another's words), as authoring refuses (§4.4).

- `plitzi://sketches/{env}` lists the canvas: each sketch with its title, width, notes, where it came from, what it tries
  and a picture; `plitzi://sketches/{env}/{id}` is a sketch in lines; an object's every field is there for the one that
  needs it.
- **Pictures**: an agent places one by its address (fetched by the server through the outbound guard, checked, kept
  as the sketch's own like a pasted one — never linked to where it came from), or reuses a picture of the sketch or
  of the space's media; its lines say "image 2880×1280", never its bytes.
- "Three takes" is three sketches in one call, each with a note saying what it tries, grouped under the request.
- A picture, a brief, a page or another sketch as the starting point is the agent's to read; the guide says how to
  compose with the space's tokens and components rather than new values, how to make layers of what belongs
  together, and when a layer should arrange its members.
- A person's hand edits and an agent's land on the same objects: an operation made against an older version of an
  object is refused, as a stale write to the space is.

An agent never chooses: making, changing and grouping sketches is its; converting one into the space is a person's, as a
review is approved by a person and never by an agent today.

### 4.4 Everything through sdk-authoring

`sdk-authoring` is the one writer and validator of the space's documents; a sketch is one more document it owns, and
**nothing reaches a sketch without passing through it** — an agent's operation, a person's edit on the canvas, a page
taken onto a sketch, a sketch converted into a page. An agent has all the freedom of the canvas, so it is held to all
of it: whatever it writes is checked before it lands, and a mistake is refused with what to do instead, never left
for a person to find.

**Where it lives**: the sketch's types in `sdk-shared` (a `sketch` folder, types only); its linter in `sdk-authoring`
beside the page's; its codes in `AUTHORING_CODES` (`sketch-*`), one test per code as every code has; its refusals
written as authoring's are — where, what, and what to write instead (did-you-mean).

**What is checked** — a sketch is a set of overlapping layers, and what makes one sound is checkable:

- **What it is made of**: every kind, token, font, component, prop (against the component's declared props) and
  picture exists; nothing on it is bound to data or carries an interaction (a sketch is static); every layer exists, none is inside itself; every
  object has a size and sits in a layer; an arranged layer's members carry no position of their own.
- **How it reads**: text that does not fit its box (measured with its font, as the page will draw it); text covered by
  another object above it; an object outside its layer or the sketch; a control smaller than 44px; a button or link
  without words, an image without its text; text under 4.5:1 contrast against what is behind it; a picture shown
  larger than it was kept (it would blur), or over its cap; a colour, size or font that is no token where a token is
  close.
- **How it will convert**: a free layer that will not adapt at phone width; a look that differs from a class of the
  space by a hair (the class meant, or a new one?).

**An agent is held to all of it.** An agent's write with any problem in what it wrote is **refused whole** — nothing of
the batch lands — with every problem, where and what to write. What is meant on purpose is said on purpose: an
object may carry an **intent** for a check it knowingly breaks ("overlaps the photo on purpose: the headline sits on
it", "outside its layer: it bleeds off the edge"), and that check passes for that object alone. An intent is shown to
the person beside the object, so nothing the agent chose to break is hidden. Every answer carries the state of the
whole sketch — its open problems, its intents — and, asked, its picture.

**A person is told, not stopped.** On the canvas the same checks run as a person works; what is wrong is marked on the
object and listed in the sketch's issues (as the builder's Space Issues lists a space's), and the person fixes it, marks
it intended, or leaves it — it is their experiment. What cannot be drawn at all (a kind or component that does not
exist) is refused for anyone.

**Converting is checked twice**: a sketch with open problems is not converted until each is fixed or marked intended,
and the page it becomes is written through `authorSpace` and linted as any page — its accessibility and style rules
included. The conversion both ways lives beside `decompile`.

### 4.5 The canvas and the sketch editor

The canvas is a **module of its own in the builder** (`apps/builder` `modules/Sketches`), beside the pages: pan, zoom,
sketches with their title, a phone sketch beside its desktop one, **notes** to group and explain ("Three directions for
the pricing page — the second keeps the table"). It is a new editor, not the page's: the page's overlay places
elements in flow, a sketch's places them freely. What it reuses is the side: the inspector, the settings panels, the
elements and components to drop.

Editing a sketch is **direct, as on Pizarra or Miro**:

- **Enter a sketch** (double-click, or Enter): it is live and editable where it sits; **Escape** steps back out, the
  canvas keeping its zoom and place.
- **Select, drag, resize, turn**: an object goes exactly where it is dropped, over or under the others, with smart
  guides and snapping to edges, centres and the spacing of its neighbours; handles to resize and turn; shift keeps
  proportions; dropped into an arranged layer, it takes its place there, the drop line showing where.
- **Layers**: the layers panel shows the sketch's tree — rename, nest, reorder, hide, lock; ⌘G makes a layer of the
  selection, as grouping does in a design tool; bring forward and send back within a layer; select through to what is
  under; alt-drag to duplicate.
- **Change it at hand**: a small floating bar on the selection for what is changed most — fill, colour, type, radius,
  shadow, opacity, the text itself (edited in place) — the space's tokens first; the builder's inspector in the side
  panel for the rest.
- **Elements and components** dragged in from the builder's panels; a picture pasted (⌘V) or dropped from the desktop
  becomes a picture of the sketch where it lands.
- **Undo, redo, and the keyboard** a designer expects: copy, paste, duplicate, delete, arrows to nudge (shift: 10px),
  zoom to fit, zoom to the selection.

A sketch is **drawn as the page will look**: each object rendered as its element, with the space's design and the
sketch's tries over it, at the place and layer the sketch gives it. Off the entered sketch, the canvas shows **pictures**
(the screenshot service, redrawn when the sketch or the space's design changes): many pictures and one live sketch.
"Live" is the editing, never the page's behaviour: a sketch is drawn static — a button does not press, a link does not
go, a component shows its resting state — and nothing on it reads data or runs.

### 4.6 Trying a design without changing the space's

A colour, a font or a look changed on a sketch changes **that sketch only**: a token given another value is the sketch's
try, an object's look is the object's. Nothing is written in the space's classes or tokens, which every page uses. Each
sketch says what it tries ("primary is darker; 3 objects use colours that are no token"); comparing two sketches, or a
sketch with the page it was taken from, shows the differences.

When a sketch is chosen, its tries are listed one by one and the person decides for each: **for the whole space** (the
token changes everywhere it is used, which the list says), **for this page only**, or **not at all**.

### 4.7 Converting a chosen sketch into a page

Two steps: what is declared is mapped, and what is judged is laid out.

**Mapped, never guessed** — every object is an element kind and every layer a container: a heading a heading, a
component its instance, a shape a container with its fill, the layer tree the page's tree. Nothing is inferred from
where things sit.

**Laid out** — a sketch places things at one width and a page must be right at every width; what is decided is how
each layer places its members:

- **Arranged layers** convert as they are: containers laid out the same way, responsive like any page.
- **Free layers** are laid out by **the person's agent, looking at the sketch**: it gets the sketch's picture, its lines
  and the mapped tree, and writes the page through authoring as it writes any page — each free layer made a row, a
  column, a grid or kept positioned (a hero composed over a picture, a decoration, a badge), as the picture says it
  should behave. Rules help it where they are sure (rows of what shares a top, columns of what shares a left), and
  only there. Without an agent, the rules alone, and what they cannot place kept positioned.
- The result is shown at the sketch's width and at phone and tablet width beside the sketch, every area still
  positioned marked; the person accepts it, changes a layer's arrangement on it, or asks the agent again.
- **Pictures are references**: each of the sketch's own pictures becomes an empty `image` element in its place, its
  type, size, fit and text kept (§4.2); the space's own pictures stay; the review lists the images to set, and
  `image-without-picture` holds the page from publishing until each is.
- **Looks become classes**: objects that look the same become one class, named from what they are ("plan card",
  "hero heading"); a look matching a class the space already has uses that class. The person sees the classes before
  they are written, and renames or merges them.
- A phone sketch made for the same page is used as that page's phone layout where its objects match the desktop's.

**The other way, a page onto a sketch**, is the same layers reversed: each container a layer (arranged as the page
lays it out), each element an object where the page's render places it — measured from the preview, so the sketch looks
exactly as the page does. Because the layers are the page's containers, a sketch taken from a page and chosen back
keeps the page's structure where it was not changed: "replace a page" shows what changed, layer by layer, and writes
only that.

Then **make it a page** (slug, title and layout asked for, one change in the space's history naming the sketch, into
main or a branch to go through review) or **replace a page** (its address, SEO and settings kept; if the page changed
since the sketch was taken from it, the person sees what changed on each side and chooses — never a silent overwrite).
The page is written through authoring and checked as any write: what the space no longer has is refused with what to
fix, never half-applied.

### 4.8 Comments and activity: the space's own, not the sketch's

A sketch brings no conversation of its own: it joins the one the space already has, so a sketch is talked about,
followed and handed to an agent the way a page is.

**Comments** (`@plitzi/sdk-shared/comments`, the builder's `modules/Comments`, the MCP's comments tool). A thread pins
to an object of a sketch as it pins to an element of a page — where `pageId` names the page, layout or component it is
in, it names the sketch — and everything a thread is comes with it unchanged: its status, who it is assigned to, `@`
mentions, its breakpoint and theme, internal notes, the agent that wrote for a member (`client`). So:

- **A sketch's review is a conversation**: "the darker one, but with the photo of the first" pinned on the object it
  is about; a thread assigned to a member is worked by their agent, which reads it, changes the sketch (§4.3, held to
  §4.4) and answers in the thread, as it works a page's threads today.
- **A client comments on a canvas** through a review link (Team and Partner): their threads are `shared`, and what a
  guest writes waits for the team's approval before an agent may act on it — the rule that holds for pages holds here.
- **Feedback follows the idea**: when a sketch becomes a page, its open threads move to the elements its objects
  became, so what was said about the hero is still on the hero; resolved ones go with the sketch.
- **Ephemeral includes its talk**: deleting a sketch deletes its threads with it — the confirmation says how many —
  as deleting a page's element does.

**Activity** (`@plitzi/sdk-shared/activity`, `plitzi_activity`, the builder's activity). A `sketch` kind joins
`change`, `publish`, `action`, `access`, `comment`, `branch` and `review`, **read off the sketch records themselves** —
never a second log, as every kind is: a sketch made, changed (by whom, through which agent, how many objects), and
converted (which is also the page's `change`, naming it). What a deleted sketch did is gone with it, as the sketch is;
its comments' `deleted` events say it went. So:

- **An agent follows a canvas as it follows a space**: it makes three takes, then waits on the activity
  (`plitzi_activity { wait }`) for the person to change one or comment on it, and picks up from there — without
  reading the canvas again to find out whether anything moved.
- **A person sees what an agent did** in the builder's activity, beside what was done to the pages, and opens the
  sketch from it.

**Connected, not copied** — what else a sketch uses of the space, each kept where it lives:

| The space's | What a sketch takes from it |
| --- | --- |
| Design system: tokens, fonts, classes | its looks by name (§4.1); a try on a token decided change by change when chosen (§4.6) |
| Components | instances on a sketch with their props; a component changed on a sketch is a copy until chosen |
| `sdk-authoring` | every write checked (§4.4); the page a sketch becomes written as any page |
| Branches and reviews | a chosen sketch written into a branch, to go through review before main |
| Change history | the page a sketch became names it in its change |
| Comments and activity | above |
| Review links | a canvas, or a group of it, shown to a client |
| Plans and metering | the ceiling of sketches per space; renders counted (§5) |

### 4.9 Realtime: as on Pizarra, as in the builder

Several people and agents on one canvas see each other work as they do on Pizarra and in Plitzi's builder today —
live, without saving or reloading:

- **Presence**: who is on the canvas and in which sketch, with their colour and name, an agent named by its
  application; joined and left said once, never again for a reconnection (the builder's `presenceAnnouncer`).
- **Cursors and selections**: each person's pointer and what they have selected, drawn in their colour. On a page a
  pointer travels anchored to an element (`CollaborationHelper`: peers lay a page out at different widths); a sketch
  has one width, so on a sketch it travels as the sketch's own coordinates, as Pizarra's does — simpler, and exact on
  every screen at any zoom.
- **Objects moving live**: a drag, a resize, a turn or text being typed is seen as it happens, streamed while it lasts
  and written once when it ends (one object, its version — §4.2). An object in someone's hands shows whose, and a
  second person grabbing it waits for the drop rather than fighting it.
- **An agent's work, played**: an agent's operation arrives as the builder plays an agent's change on a page today
  (`agentReplay`) — its cursor going to each object as it is made or moved, the change easy to follow rather than a
  sketch that jumps.
- **Following**: click a person or an agent to follow their view — useful when an agent is making three takes, or a
  colleague is showing one.
- **Comments and activity**, live as they are everywhere in the space (§4.8).

**On the builder's connection, not one of its own**: presence, cursors, live objects and an agent's replay travel on
the same connection the builder already holds (its subscriptions, `@plitzi/sdk-shared/websockets` events), with new
events for sketches; the canvas opens no second socket. The platform's realtime channels (`docs/en/realtime.md`) are
for spaces' pages — Pizarra is one — and stay theirs.

**Realtime carries, Mongo keeps**: what travels live is only what is happening; what lasts is each object's write to the
`sketch` collection. A connection that drops loses nothing — on reconnecting, the canvas reads the sketch again and
carries on — and Redis, which carries the messages between servers, holds nothing a sketch needs to survive.


### 4.10 Flows: sketches linked into a navigation to try

The canvas is infinite, so it holds a whole site's worth of sketches — the home, the pricing, the sign-in, the
checkout's three steps — and they can be **linked** to simulate moving through them, as a design tool's prototype does:

- **A link is the canvas's, not the element's.** A button, a link or any object of a sketch may go to another sketch
  of the canvas. The sketch stays static (§1): nothing on it runs; the canvas knows that this object leads there.
- **Playing a flow**: a "Play" on a sketch, or on a flow, shows it alone, as a visitor would see it; pressing an object
  that leads somewhere moves the view to the sketch it goes to — a short pan and zoom across the canvas, or straight to
  it — and back goes back. The canvas around stays where it is: Escape returns to it at the sketch reached.
- **States are sketches, reached by a link**: "open the menu" leads to the sketch with the menu open, "send" to the
  one with the errors — so a sketch stays static and the flow still shows what happens.
- **A flow** is a named set of sketches with a first one ("Checkout: cart → details → confirmation"), laid out on the
  canvas as the person likes; the canvas may hold several. Played from a review link, a client clicks through it.
- **Seen on the canvas**: the links drawn as arrows between sketches when asked (a flow's map), hidden otherwise.
- **An agent links too**: "the Pay button goes to b9" is one operation; its lines say `[goes to b9 "Confirmation"]`;
  `sdk-authoring` refuses a link to a sketch that does not exist, and a sketch deleted takes the links to it with it,
  the confirmation saying which.
- **Converted with the pages**: when the sketches of a flow become pages together, each link becomes a link of the
  page to the page its sketch became — a real navigation, written as any link. A link to a sketch that is not
  converted is dropped, and the review lists it.

## 5. Decisions

| # | Question | Proposed |
| --- | --- | --- |
| D1 | Where sketches live | A collection of their own (`sketch`), never in `space` or `style`; nothing on a sketch writes to the space until a person chooses it (§4.2) |
| D2 | What a sketch is | Layers (what become containers) holding free objects, each an element kind of the space with its box and look, after Pizarra's model (§4.1) |
| D3 | How an agent reads and writes one | Its picture and one line per layer and object, together; operations on objects and layers by id — never the JSON, never a markup to reparse (§4.3) |
| D4 | How things are placed | Freely, overlapping, ordered within their layer; a layer may arrange its members (column, row, grid) |
| D5 | How it is edited | Directly on the canvas, as on Pizarra or Miro: drag, resize, turn, layers, guides, a floating bar; the builder's inspector beside |
| D6 | Converting a sketch | Layers and kinds mapped; free layers laid out by the person's agent from the sketch's picture, rules only where sure; shown at phone width before it is written (§4.7) |
| D7 | Looks on a sketch | Tokens by name; looks become classes when converted, matching the space's own where they can |
| D8 | A token tried on a sketch | The sketch's; the space's design is written only change by change when chosen (§4.6) |
| D9 | Who chooses | A person, always |
| D10 | Plans | Sketches on every plan, with a ceiling per space (a `plan` column: few on Free); review links of a canvas with the rest of review links (Team) |
| D11 | Metering | A sketch's pictures and renders are what it costs Plitzi; counted per space against the plan, the model being the agent's |
| D12 | Branches | Sketches belong to the space, not to a branch; a chosen sketch is written into the environment open (main or a branch) |
| D13 | Who validates a sketch | `sdk-authoring`, for every write: an agent's write with any problem refused whole unless that object carries an intent for it, shown to the person; a person is told, not stopped; nothing with open problems is converted (§4.4) |
| D14 | How long a sketch lasts | As long as someone keeps it: ephemeral, deleted for good at will, no history beyond its undo (§4.2) |
| D15 | Talking about a sketch | The space's comments (a thread pins to a sketch's object; agents work assigned threads; guests on review links wait for approval) and its activity (a `sketch` kind read off the sketch records) — nothing of its own (§4.8) |
| D16 | Pictures | In Mongo, in the `sketch` collection: the bytes a document of their own beside the sketch (binary WebP at twice the shown size, capped), a tiny base64 preview inline on the object; never copied into the space — a chosen sketch leaves empty images to set (§4.2) |
| D17 | Realtime | As on Pizarra and in the builder — presence, cursors in the sketch's coordinates, objects moving live, an agent's work played, following — on the builder's own connection; Mongo keeps, realtime only carries (§4.9) |
| D18 | What a sketch does | Nothing: it is static — a mockup of the space's elements, with no data, interactions or states; another state is another sketch |
| D19 | Navigation between sketches | Links of the canvas from an object to a sketch, played as a prototype (the view moves to the sketch reached); flows named with a first sketch; converted together, links become the pages' links (§4.10) |

## 6. Phases

1. **Sketches and the editor**: the sketch model and its collection; its linter and codes in `sdk-authoring`; the canvas module with pictures and one live
   sketch; direct editing (free placement, the layers panel, guides, arranged layers, the floating bar, the inspector, undo);
   sketches empty or duplicated; notes; discard; the MCP's lines and operations; comments pinned to a sketch's objects
   and the `sketch` kind of the activity (both the space's own, a new anchor and a new kind); realtime on the builder's
   connection (presence, cursors, objects moving live, an agent's work played); links between sketches and playing a
   flow; the plan's ceiling.
2. **Into the space**: converting a sketch — layers and kinds mapped, looks into classes, free layers laid out by the
   agent from the picture (rules where sure), the phone and tablet check; make a page, replace a page; a token tried
   decided change by change; a flow converted
   at once, its links made the pages' links.
3. **From the space**: an existing page onto a sketch as layers (measured from its render), and back with only what
   changed; phone sketches as a page's phone layout.
4. **Together**: comparing sketches, review links of a canvas (clients' threads), threads following a sketch into its
   page, following a person or an agent; blocks
   repeated across sketches offered as components, ticked by the person, never made silently.

## 7. Open questions

- **How well an agent lays out a free layer from its picture**: to be measured on real sketches — the same sketches
  converted by several agents, judged at phone width — before the rules' share and the guide's recipe are settled.
- **One sketch per width, or one sketch with a layout per width**: a design tool keeps a frame per device; a page has one
  tree with styles per breakpoint. Proposed: a sketch per width, matched to the page's breakpoints when converted — to
  be tried.
- **Elements whose nature is to change**: a list over data, a disclosure, a carousel, a form. On a sketch they are
  drawn as they look at one moment — three cards written out, the disclosure open or closed, the form filled in — and
  the conversion makes them the page's element with that content, for the person to wire to data and flows on the page.
  Whether it should offer "make these three cards a list over data" is to be decided with the conversion.
- **How many sketches and objects a canvas holds well**: a limit per canvas for the store and the MCP's listing,
  measured.
- **Sketches nobody comes back to**: deleted only by a person. Should the canvas offer, never do silently, to clear
  the sketches untouched for months? Proposed: yes, as a list to confirm.
- **Exporting a project** (`plitzi create --from`): does a project carry its canvas? Proposed: no — sketches are
  experiments in the space, and a project is the space as code.
