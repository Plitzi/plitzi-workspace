# RFC 0022 — Sketches: try ideas for a space before they are pages

- **Status:** Accepted (2026-12-13) — no work started
- **Author:** Plitzi
- **Date:** 2026-10-01 (revised 2026-10-06; rewritten 2026-12-13: from "sketch to page" to a canvas of sketches)
- **Scope:** the builder (`apps/builder`: the canvas, the sketch editor, choosing a sketch), the sketch model and its
  conversion to and from the space's schema (`packages/sdk-shared`, `packages/sdk-authoring`), the MCP (`apps/mcp`),
  the CLI (`apps/cli`), `plitzi-sdk-server` (where sketches are kept, who may use them, the canvas's limits), and every
  surface that documents them (§8). No server draws a sketch: browsers do (§4.5)

---

## 1. Summary

A space gets **canvases of sketches** — one per piece of work ("Home redesign", "Checkout"), as a design tool keeps
files — each an open, zoomable surface where ideas for the space are composed freely and laid side by side — three takes
on the home page, a new pricing table, how the product page would look with the reviews moved up. On a sketch **every
object is free**: dragged anywhere, resized, turned, layered over and under the others until the page looks as wanted —
a headline over a picture, a badge tilted across a card's corner, a shape behind a button. Sketches are compared,
commented on and thrown away.

A sketch is for **a new page or a change to one that exists**: a page — or a part of it — is taken onto the canvas,
changed freely there, and seen as the page would look changed, the page itself untouched (§4.1).

**A sketch is static**: a picture of a page — a mockup — made of the space's elements. Nothing on it runs: no data, no
interactions, no forms that send, no states that change. Another state — the menu open, a card hovered, the form with
its errors — is another sketch beside it, and the canvas may link one sketch to another to simulate moving through
them (§4.10). What a page does is wired on the page, once it is one.

**A sketch is ephemeral**: an experiment, not an asset. It is made to try something, and once tried it has given what
it had — people delete sketches freely, one by one or a whole group, and nothing is lost by it. What lasts is what a
sketch becomes when it is moved into the space.

A sketch is **completely apart from the space**: whatever is done on it stays on the sketch. Nothing on the canvas is
published, routed, counted as a page or written in the space's change history, and nothing on it ever writes to the
space. Exploring is free of risk; throwing an idea away leaves no trace. When one is right, a person **chooses it**
and it is **converted into the space's schema** — a new page, a page's content, or the part of a page it was taken
from: the one way from the canvas into the space.

A sketch is **a set of objects in layers**, after Pizarra's board and Miro's: each object is a Plitzi element kind (a
heading, a button, an image, a component of the space…) with its box, its order and its look; each layer stands for a
container of the page. An agent reads a sketch as its **picture and one short line per layer and object**, as
Pizarra's agent reads Pizarra, and changes it with operations by id — every one checked by `sdk-authoring` before it
lands. Because every object is already an element kind and every layer a container, converting a sketch into a page is
a mapping, never a guess at what a rectangle meant. Plitzi runs no model for this: agents are the person's own,
through the MCP.

## 2. Why, for Plitzi

- **There is no place to explore.** Today an idea is tried on the page itself — every attempt a change in the space's
  history, the live page one publish away from it — or on a branch, which is for changing the space, not for comparing
  five takes on one page side by side.
- **A change is judged by seeing it.** "What if the reviews came before the specs, in the darker blue?" is answered by
  looking at the page changed — on a copy, beside the page as it is, never at the page's risk.
- **A page is built in flow; an idea is composed freely.** Containers, stacks and grids are how a page stays right at
  every width, and the wrong tool for "what if the photo bled under the headline". Sketches give the free composition
  first, and the conversion turns it into a page.
- **Exploring is what agents do best.** Asking for three directions is one sentence; reading them is a glance at the
  canvas. The bottleneck today is where to put them, in a form an agent reads at a glance and cannot break.
- **It is for designers, and the start of the work.** A designer explores without touching what others build; a first
  session that ends with four takes on a home page, one a click away from being the page, shows what Plitzi is.
- **It serves the plans that sell collaboration.** An agency shows a client three directions on one link, the client
  clicks through them and comments on the one they like (reviews, review links and comments exist — Team and Partner).

## 3. What exists already

| Piece | Where | What it gives this feature |
| --- | --- | --- |
| A free board of objects, and an agent that works on it | Pizarra (`plitzi-sdk-server` seed `showcase/pizarra`): `board/model.ts` (each element's box, `z`, `group`, `parent` frame, a frame's `layout: 'column'`, colours stored by name), `agent/describe.ts` (a board as one line per element), `agent/place.ts`/`tools.ts` (what an agent places, answered with what it did not say) | The model and the agent's reading to follow. Pizarra is a space, not a platform package: the sketch model is written in the workspace after it, not imported from it |
| Element kinds and their attributes | `sdk-elements` declarations, `plitzi explain <type>` | What an object of a sketch can be, and what it carries |
| Authoring's rules | `sdk-authoring` (lint, `AUTHORING_CODES`, did-you-mean refusals), `decompile` beside it | Where a sketch is validated and converted (§4.4) |
| Editing a page | the builder: `BuilderOverlay`, `Elements` (`useDragElement`), the StyleInspector (`sdk-style/builder`), the element settings panels | The side of the sketch editor: the inspector, the settings, the elements to drop |
| A pan-and-zoom canvas | plitzi-ui's `TreeCanvas`, used by the builder's space map (`App/components/SpaceMap`) | The surface to start from |
| Collaboration | the builder's `modules/Collaboration` (`presenceAnnouncer`, `CollaborationHelper`, `agentReplay`), `@plitzi/sdk-shared/websockets` | Presence, cursors and an agent's work played, on the builder's own connection (§4.9) |
| Comments and activity | `@plitzi/sdk-shared/comments` (threads, assignees, mentions, review links, guest approval), `@plitzi/sdk-shared/activity` (`plitzi_activity`, kinds read off their own records) | Talking about a sketch and following it (§4.8) |
| Who may do what | `plitzi-sdk-server` `services/auth/roles.ts` (`SPACE_PERMISSIONS`, `PLATFORM_SPACE_ROLES`) | Who may sketch and who may convert (§4.11) |
| A browser of the CLI's own | `apps/cli` `src/browser` (`playwright-core`, as `plitzi page visit` uses it) | Drawing a sketch where there is no builder open: an export, an agent's look (§4.5, §4.13) |
| Mongo, a collection per concern | `plitzi-sdk-server` `services/mongo/models` (`space`, `style`), `spaceDocuments.ts` | Where sketches are kept, and removed with their space (§4.2) |

`plitzi_render` is not this: it draws a self-contained widget outside any space. A sketch belongs to a space, uses its
design and becomes its page.

## 4. The design

### 4.1 What a sketch is, and where one starts

A sketch is a **surface at a width** — desktop in the first phases, tablet and phone later — holding **layers and
objects**. Each object is:

- **a kind** — an element kind of the space: `heading`, `text`, `button`, `link`, `image`, `icon`, `input`, a `shape`
  (a rectangle or an ellipse: a background, a divider, a blob), or a **component** of the space with its props;
- **its box** — `x`, `y`, `width`, `height` in its layer, a `rotation`, and its **order** in the layer (`z`: higher is
  on top);
- **where it is** — its **layer** (it moves with it);
- **what it says or shows** — its text, its picture (§4.2), a field's label and placeholder: all of it written as it
  should read (realistic words, never "Lorem ipsum"), never bound to data;
- **how it looks** — fill, colour, type (font, size, weight, line height), radius, border, shadow, opacity — colours
  and fonts **by the space's token names** (`primary`, `surface`, `display`) as Pizarra stores colours by name, so a
  sketch follows the space's design and both schemes; a value picked by hand is stored as picked;
- optionally **a name** a person or an agent gives it ("hero", "plan card"), which the conversion keeps.

**Layers are the sketch's structure.** Objects live in **layers** — a layer is a box of its own that holds objects and
other layers, as a design tool's layers panel nests them ("hero" holding "background", "headline" and "tag"; "plans"
holding three "plan card" layers). A layer stands for what will be a **container** of the page: the layer tree a
person or an agent builds is the page's tree, declared, never inferred from where things happen to sit. Inside a layer,
objects are free — placed, overlapped, turned at will — and moving a layer moves all it holds.

**A layer may arrange what is in it**, as Pizarra's column frame does: free (the default — members stay where they are
put), or a `column`, `row` or `grid` with its gap, padding and alignment. A sketch mixes both: a free hero of
overlapping objects above a row of cards that arranges itself.

A sketch starts:

- **empty**, to compose a new page;
- **from a page** — "Explore on the canvas" on a page draws it onto a new sketch: each container a layer, each element
  an object where the page's render puts it, stacks kept as arranged layers, the space's pictures as they are. The
  page is untouched; duplicate the sketch to try several changes to the same page;
- **from a part of a page** — "Explore on the canvas" on a container (a section, a hero, a card grid) draws only that
  part as the sketch's layers, with **the rest of the page drawn around it, dimmed and not editable**: what is tried is
  seen in the page as it would look changed. Choosing it replaces that part and nothing else (§4.7);
- **from another sketch** — duplicated, to branch an idea;
- **by an agent** — from a brief, a picture, a page, a part of one or a sketch (§4.3).

### 4.2 Completely apart from the space

Sketches are stored **in a collection of their own**, never in the space's: the space's document is in `space` and its
classes in `style` (`plitzi-sdk-server` `services/mongo/models`); canvases and sketches go in `sketch` — a document per
canvas (its title, its notes, its flows) and one per sketch (its layers and objects, its tries, its links), each naming
its canvas and its space by `spaceId` — so removing a space for good
(`spaceDocuments.ts`, which asks every collection by `spaceId`) removes its sketches with no code of their own. Each
object carries a version and a write changes one object, so a person and an agent working on the same sketch at once
collide only on the same object.

**Pictures live in the sketch's collection, never as files.** A picture pasted, dropped or placed onto a sketch is kept
in Mongo in the `sketch` collection itself: its bytes in a document of their own there (marked a picture, naming its
sketch and space), so the sketch's document stays small and reading a sketch never carries the bytes of its pictures;
the object names the picture and carries a **tiny preview inline** — a few hundred bytes of base64, drawn at once
while the picture loads. The bytes are binary, not base64 (a third smaller), compressed (WebP), at twice the size the
object is shown — sharp on a high-density screen — within the canvas's limits (§4.12). Deleting a sketch deletes its
pictures, by `sketchId`; removing a space removes them, by `spaceId`.

**A sketch's pictures never reach the space.** They are visual references — a screenshot to work from, a stand-in
photo, a mood — not the page's content. When a sketch is chosen, each of its own pictures leaves an **empty image** in
the page where it was: an `image` element — its type kept, as every object keeps its kind — with its size, its fit and
its text, only its picture missing, for the person to set from the space's media; the review before the page is written
lists them. Until each is set, a new page code of `sdk-authoring`, `image-without-picture`, says so wherever the
space's issues are read — the builder's Space Issues, the MCP, the CLI — and the publish gate refuses to publish the
page with one, as a hole a visitor would see. A picture that was already the space's (from its media, or on a page
taken onto the sketch) stays as it is: it was the space's all along.

Nothing on a sketch reaches the space until a person chooses it:

| On a sketch | Where it lives | Reaches the space |
| --- | --- | --- |
| Its objects: what they are, say and show, where they sit | the sketch | only when the sketch is chosen and converted |
| A token's value tried, an object's look | the sketch (§4.6) | only change by change, when chosen |
| A component changed on it (its definition, not one instance) | a copy of the component on the sketch | only when chosen, as a change of the component (or a new one) the person decides |
| A picture pasted, dropped or placed | the `sketch` collection, beside the sketch | never: the page gets an empty image in its place, to set from the space's media |
| A page, or a part of one, taken onto it | a copy; the page untouched | only by replacing the page or that part |
| Data, connectors, interactions, server actions | none: a sketch is static | never: wiring is done on the page once it is one |

So publishing never sees a sketch — not in the site, the sitemap, `llms.txt`, the space's JSON sent to visitors, nor a
page count of the plan; the space's history and undo know nothing of the canvas.

**Ephemeral, and kept as such**: a sketch has an undo of its own while it is worked on, and no history or versions
beyond it. Ephemeral is not disposable by the platform, though: a sketch is still the client's work, so it is in the
space's nightly backups as the rest of its data is, pictures included, and a restore brings it back as it was that
night. Only a person ends a sketch: deleting one — or a group, or every sketch of the canvas — deletes its records at
once and for good, after one confirmation; the canvas also offers, as a list to confirm and never silently, to clear the
sketches nobody has touched for months. What remains of a deleted sketch is one line for the activity: that it was
deleted, by whom and when, under its title (§4.8) — no content. The one link kept the other way: a page made from a
sketch names it in its change, and that note outlives the sketch.

The separation is one way, on purpose: the space's design and components reach a sketch (it looks as the page would),
nothing of a sketch reaches the space. A token or component the space removes later shows on the sketch as missing,
and choosing the sketch says so — a sketch is never repaired by changing the space.

### 4.3 How an agent reads and changes a sketch

Never as JSON: **the lines, and the picture when it needs one**. Through the MCP an agent reads a sketch as Pizarra's
agent reads its board, **one line per layer and object**, nested as the layers are, the top of each layer last — what
it is made of, the ground truth a picture cannot give. When it must judge how a composition looks, it **sees the sketch
the way it sees anything else**: in its own browser, opening the canvas as the person it acts for (Claude in Chrome and
the like), or as a picture the CLI draws on the machine it runs on (`plitzi space sketch export <id> --png`, §4.13),
which it then reads. No server draws for it. An agent with neither — the MCP alone — works from the lines, and lays a
free layer out from them and the rules (§4.7); the guide says so, and that seeing the sketch does it better:

```
sketch b7 "Pricing — bold" 1440×2200, desktop, from page "pricing"; tries: primary #1e3a8a
- hero layer "hero" at (0, 0) 1440×640 [free]
  - img1 image "Team at work" at (0, 0) 1440×640 [cover; z 1]
  - h1 heading "Simple pricing" at (120, 200) 620×72 [font display 64 bold, colour surface; z 2]
  - tag text "New" at (700, 170) 80×32 [fill accent, radius 16, turned -6°; z 3; intent: overlaps h1 on purpose]
- plans layer "plan grid" at (120, 720) 1200×480 [row, gap 24, align top]
  - c1 component PlanCard plan="Free" price="€0" 384×480
  - c2 component PlanCard plan="Team" price="€49" 384×480 [goes to b9 "Checkout"]
```

and changes it with **operations on objects and layers by id**, in the words a person would use: add (a kind, a box or
"below h1, 24 apart", what it says, how it looks), move, resize, turn, restyle, bring forward or send back, put in a
layer, make a layer of a selection, set a layer's arrangement, link to a sketch, duplicate, delete; and for the sketch,
try a token's value. Each call answers with what it did not say — where an object landed, how large its text came out —
and the sketch's open problems, as Pizarra's answers do. Every operation goes through `sdk-authoring` (§4.4).

- `plitzi://canvases/{env}` lists the space's canvases (each with its sketches, its flows and how full it is);
  `plitzi://canvases/{env}/{canvas}` a canvas: each sketch with its title, width, notes, where it came from, what it
  tries, its links; `plitzi://sketches/{env}/{id}` is a sketch in lines; an object's every field is there for the one
  that needs it.
- **Pictures**: an agent places one by its address (fetched by the server through the outbound guard, checked, kept as
  the sketch's own like a pasted one — never linked to where it came from), or reuses a picture of the sketch or of the
  space's media; its lines say "image 2880×1280", never its bytes.
- "Three takes" is three sketches in one call, each with a note saying what it tries, grouped under the request.
- A picture, a brief, a page or another sketch as the starting point is the agent's to read; the guide says how to
  compose with the space's tokens and components rather than new values, how to make layers of what belongs together,
  and when a layer should arrange its members.
- A person's hand edits and an agent's land on the same objects: an operation made against an older version of an
  object is refused, as a stale write to the space is.

An agent never chooses: making, changing and linking sketches is its; converting one into the space is a person's, as
a review is approved by a person and never by an agent today.

### 4.4 Everything through sdk-authoring

`sdk-authoring` is the one writer and validator of the space's documents; a sketch is one more document it owns, and
**nothing reaches a sketch without passing through it** — an agent's operation, a person's edit on the canvas, a page
or a part of one taken onto a sketch, a sketch converted into a page. An agent has all the freedom of the canvas, so it
is held to all of it: whatever it writes is checked before it lands, and a mistake is refused with what to do instead,
never left for a person to find.

**Where it lives**: the sketch's types in `sdk-shared` (a `sketch` folder, types only); its linter in `sdk-authoring`
beside the page's; its codes in `AUTHORING_CODES` (`sketch-*`), one test per code as every code has; its refusals
written as authoring's are — where, what, and what to write instead (did-you-mean). The conversion both ways lives
beside `decompile`.

**What is checked**, in three groups:

- **What it is made of** — every kind, token, font, component, prop (against the component's declared props), picture
  and linked sketch exists; nothing is bound to data or carries an interaction (a sketch is static); every layer
  exists, none is inside itself; every object has a size and sits in a layer; an arranged layer's members carry no
  position of their own; the sketch is within the canvas's limits (§4.12).
- **How it reads** — text that does not fit its box (measured with its font, as the page will draw it); text covered by
  another object above it; an object outside its layer or the sketch; a control smaller than 44px; a button or link
  without words, an image without its text; text under 4.5:1 contrast against what is behind it; a picture shown larger
  than it was kept (it would blur); a colour, size or font that is no token where a token is close.
- **How it will convert** — a free layer that will not adapt at phone width; a look that differs from a class of the
  space by a hair (the class meant, or a new one?).

**An agent is held to all of it.** An agent's write with any problem in what it wrote is **refused whole** — nothing of
the batch lands — with every problem, where and what to write. What is meant on purpose is said on purpose: an object
may carry an **intent** for a check of **how it reads or how it will convert** that it knowingly breaks ("overlaps the
photo on purpose: the headline sits on it", "outside its layer: it bleeds off the edge"), and that check passes for that
object alone. **What it is made of has no intent**: a kind, token, component, picture or layer that does not exist, a
binding or an interaction, a sketch past the canvas's limits — refused, whatever the agent says. An intent is shown to
the person beside the object, so nothing the agent chose to break is hidden.

**A person is told, not stopped.** On the canvas the same checks run as a person works; what is wrong is marked on the
object and listed in the sketch's issues (as the builder's Space Issues lists a space's), and the person fixes it, marks
it intended, or leaves it — it is their experiment. What it is made of is refused for anyone.

**Converting is checked twice**: a sketch with open problems is not converted until each is fixed or marked intended,
and the page it becomes is written through `authorSpace` and linted as any page — its accessibility and style rules
included.

### 4.5 The canvas and the sketch editor

The canvas is a **module of its own in the builder** (`apps/builder` `modules/Sketches`), beside the pages: pan, zoom,
sketches with their title, **notes** to group and explain ("Three directions for the pricing page — the second keeps
the table"). It is a new editor, not the page's: the page's overlay places elements in flow, a sketch's places them
freely. What it reuses is the side: the inspector, the settings panels, the elements and components to drop.

Editing a sketch is **direct, as on Pizarra or Miro**:

- **Enter a sketch** (double-click, or Enter): it is live and editable where it sits; **Escape** steps back out, the
  canvas keeping its zoom and place.
- **Select, drag, resize, turn**: an object goes exactly where it is dropped, over or under the others, with smart
  guides and snapping to edges, centres and the spacing of its neighbours; handles to resize and turn; shift keeps
  proportions; dropped into an arranged layer, it takes its place there, the drop line showing where.
- **Layers**: the layers panel shows the sketch's tree — rename, nest, reorder, hide, lock; ⌘G makes a layer of the
  selection; bring forward and send back within a layer; select through to what is under; alt-drag to duplicate.
- **Change it at hand**: a small floating bar on the selection for what is changed most — fill, colour, type, radius,
  shadow, opacity, the text itself (edited in place) — the space's tokens first; the builder's inspector in the side
  panel for the rest.
- **Elements and components** dragged in from the builder's panels; a picture pasted (⌘V) or dropped from the desktop
  becomes a picture of the sketch where it lands.
- **Undo, redo, and the keyboard** a designer expects: copy, paste, duplicate, delete, arrows to nudge (shift: 10px),
  zoom to fit, zoom to the selection.

**Usable without a mouse, and without sight** — as Plitzi holds the pages people build to: every sketch, layer and
object is reached with the keyboard (Tab and the arrows through the layers, in their order); moved, resized and turned
from the keyboard; the layers panel is a real tree a screen reader reads ("heading Simple pricing, in layer hero, 3 of
4"), with what is selected, moved or refused announced; every control of the canvas has words; nothing is said by
colour alone; focus is always visible; and motion follows the person's reduced-motion setting.

**How it is drawn — by browsers, never by a server**: a sketch is drawn as the page will look, each object rendered as
its element with the space's design and the sketch's tries over it, at the place and layer the sketch gives it — static:
a button does not press, a link does not go, a component shows its resting state. The canvas draws the entered sketch
live, and the others as **thumbnails made by the browser itself** when a sketch is left or changes (it has just drawn
it). Where no builder is open — an export from the CLI, an agent that wants a picture — the CLI's own browser draws it,
on the machine that asks. The screenshot service is not involved: sketches add no load to the cluster.

### 4.6 Trying a design without changing the space's

A colour, a font or a look changed on a sketch changes **that sketch only**: a token given another value is the
sketch's try, an object's look is the object's. Nothing is written in the space's classes or tokens, which every page
uses. Each sketch says what it tries ("primary is darker; 3 objects use colours that are no token"); comparing two
sketches, or a sketch with the page it was taken from, shows the differences.

When a sketch is chosen, its tries are listed one by one and the person decides for each: **for the whole space** (the
token changes everywhere it is used, which the list says), **for this page only**, or **not at all**.

### 4.7 Converting a chosen sketch into the space

Two steps: what is declared is mapped, and what is judged is laid out.

**Mapped, never guessed** — every object is an element kind and every layer a container: a heading a heading, a
component its instance, a shape a container with its fill, the layer tree the page's tree. Nothing is inferred from
where things sit.

**Laid out** — a sketch places things at one width and a page must be right at every width; what is decided is how
each layer places its members:

- **Arranged layers** convert as they are: containers laid out the same way, responsive like any page.
- **Free layers** are laid out by **the person's agent, looking at the sketch**: it reads the sketch's lines and the
  mapped tree, sees the sketch (its browser, or the CLI's picture — §4.3), and writes the page through authoring — each
  free layer made a row, a column, a grid or kept positioned (a hero composed over a picture, a decoration, a badge), as
  the picture says it should behave. Rules help it where they are sure (rows of what shares a top, columns of what
  shares a left), and only there. Without an agent, the rules alone, and what they cannot place kept positioned.
- The result is shown at the sketch's width and at phone and tablet width beside the sketch, every area still
  positioned marked; the person accepts it, changes a layer's arrangement on it, or asks the agent again.
- **Pictures are references**: each of the sketch's own pictures becomes an empty `image` element in its place (§4.2);
  the space's own pictures stay; the review lists the images to set.
- **Looks become classes**: objects that look the same become one class, named from what they are ("plan card", "hero
  heading"); a look matching a class the space already has uses that class. The person sees the classes before they
  are written, and renames or merges them.
- **Elements whose nature is to change** — a list over data, a disclosure, a carousel, a form — were drawn as they look
  at one moment (three cards written out, the disclosure open); they become the page's elements with that content, for
  the person to wire to data and flows on the page.

Then, as the sketch started:

- **Make it a page** — slug, title and layout asked for; one change in the space's history naming the sketch.
- **Replace a page** — a sketch taken from a page writes back what changed, layer by layer: the page's address, SEO and
  settings kept, its structure kept wherever it was not changed. If the page changed since the sketch was taken, the
  person sees what changed on each side and chooses — never a silent overwrite.
- **Replace a part** — a sketch taken from a part of a page writes that container and nothing else of the page, with
  the same check if the part changed meanwhile.
- **A flow at once** — the sketches of a flow (§4.10) converted together, its links made the pages' links.

Into the environment open: main, or a branch to go through review first. Whatever is written is checked as any write:
what the space no longer has is refused with what to fix, never half-applied.

### 4.8 Comments and activity: the space's own, not the sketch's

A sketch brings no conversation of its own: it joins the one the space already has, so a sketch is talked about,
followed and handed to an agent the way a page is.

**Comments** (`@plitzi/sdk-shared/comments`, the builder's `modules/Comments`, the MCP's comments tool). A thread pins
to an object of a sketch as it pins to an element of a page — where `pageId` names the page, layout or component it is
in, it names the sketch — and everything a thread is comes with it unchanged: its status, who it is assigned to, `@`
mentions, its breakpoint and theme, internal notes, the agent that wrote for a member (`client`). So:

- **A sketch's review is a conversation**: "the darker one, but with the photo of the first" pinned on the object it is
  about; a thread assigned to a member is worked by their agent, which reads it, changes the sketch (§4.3, held to
  §4.4) and answers in the thread, as it works a page's threads today.
- **A client comments on a canvas** through a review link (Team and Partner): their threads are `shared`, and what a
  guest writes waits for the team's approval before an agent may act on it — the rule that holds for pages holds here.
- **Feedback follows the idea**: when a sketch becomes a page, its open threads move to the elements its objects
  became, so what was said about the hero is still on the hero; resolved ones go with the sketch.
- **Ephemeral includes its talk**: deleting a sketch deletes its threads with it — the confirmation says how many.

**Activity** (`@plitzi/sdk-shared/activity`, `plitzi_activity`, the builder's activity). A `sketch` kind joins
`change`, `publish`, `action`, `access`, `comment`, `branch` and `review`, **read off the sketch records themselves** —
never a second log. A sketch keeps no history, so the activity says what its record says:

- **a canvas made or deleted** — by whom, under its title;
- **made** — by whom, through which agent, from what (empty, a page, a part, a sketch);
- **changed** — that it changed since the reader last looked, and who changed it last; never each operation;
- **converted** — into which page (also the page's `change`, naming it);
- **deleted** — by whom and when, under its title: the one line a deleted sketch leaves, so whoever follows it knows
  the subject is closed.

So **an agent follows a canvas as it follows a space**: it makes three takes, then waits on the activity
(`plitzi_activity { wait }`) for the person to change one or comment on it, and picks up from there. **A person sees
what an agent did** in the builder's activity, beside what was done to the pages, and opens the sketch from it.

**Connected, not copied** — what else a sketch uses of the space, each kept where it lives:

| The space's | What a sketch takes from it |
| --- | --- |
| Design system: tokens, fonts, classes | its looks by name (§4.1); a try on a token decided change by change when chosen (§4.6) |
| Components | instances on a sketch with their props; a component changed on a sketch is a copy until chosen |
| `sdk-authoring` | every write checked (§4.4); the page a sketch becomes written as any page |
| Branches and reviews | a chosen sketch written into a branch, to go through review before main |
| Change history | the page a sketch became names it in its change |
| Comments and activity | above |
| Review links | a canvas, or a group or flow of it, shown to a client |
| Roles and permissions | who may sketch, who may convert (§4.11) |

### 4.9 Realtime: as on Pizarra, as in the builder

Several people and agents on one canvas see each other work as they do on Pizarra and in Plitzi's builder today —
live, without saving or reloading:

- **Presence**: who is on the canvas and in which sketch, with their colour and name, an agent named by its
  application; joined and left said once, never again for a reconnection (the builder's `presenceAnnouncer`).
- **Cursors and selections**: each person's pointer and what they have selected, in their colour. On a page a pointer
  travels anchored to an element (`CollaborationHelper`: peers lay a page out at different widths); a sketch has one
  width, so on a sketch it travels as the sketch's own coordinates, as Pizarra's does — exact on every screen at any
  zoom.
- **Objects moving live**: a drag, a resize, a turn or text being typed is seen as it happens, streamed while it lasts
  and written once when it ends (one object, its version — §4.2). An object in someone's hands shows whose, and a
  second person grabbing it waits for the drop rather than fighting it.
- **An agent's work, played**: an agent's operation arrives as the builder plays an agent's change on a page today
  (`agentReplay`) — its cursor going to each object as it is made or moved.
- **Following**: click a person or an agent to follow their view.
- **Comments and activity**, live as they are everywhere in the space (§4.8).

**On the builder's connection, not one of its own**: all of it travels on the connection the builder already holds
(its subscriptions, `@plitzi/sdk-shared/websockets` events), with new events for sketches; the canvas opens no second
socket. The platform's realtime channels (`docs/en/realtime.md`) are for spaces' pages — Pizarra is one — and stay
theirs.

**Realtime carries, Mongo keeps**: what travels live is only what is happening; what lasts is each object's write to
the `sketch` collection. A connection that drops loses nothing — on reconnecting, the canvas reads the sketch again —
and Redis, which carries the messages between servers, holds nothing a sketch needs to survive.

### 4.10 Flows: sketches linked into a navigation to try

The canvas holds a whole site's worth of sketches — the home, the pricing, the sign-in, the checkout's three steps —
and they can be **linked** to simulate moving through them, as a design tool's prototype does:

- **A link is the canvas's, not the element's.** A button, a link or any object of a sketch may go to another sketch.
  The sketch stays static: nothing on it runs; the canvas knows that this object leads there.
- **Playing a flow**: "Play" on a sketch, or on a flow, shows it alone, as a visitor would see it; pressing an object
  that leads somewhere moves the view to the sketch it goes to — a short pan and zoom across the canvas, or straight to
  it — and back goes back. Escape returns to the canvas at the sketch reached.
- **States are sketches, reached by a link**: "open the menu" leads to the sketch with the menu open, "send" to the one
  with the errors — so a sketch stays static and the flow still shows what happens.
- **A flow** is a named set of sketches of one canvas, with a first one ("Checkout: cart → details → confirmation"); a
  link never leaves its canvas; the canvas may
  hold several. Played from a review link, a client clicks through it.
- **Seen on the canvas**: the links drawn as arrows between sketches when asked (a flow's map), hidden otherwise.
- **An agent links too**: "the Pay button goes to b9" is one operation, its line `[goes to b9 "Checkout"]`;
  `sdk-authoring` refuses a link to a sketch that does not exist; a sketch deleted takes the links to it with it, the
  confirmation saying which.
- **Converted together**, the links become the pages' links (§4.7); a link to a sketch that is not converted is dropped,
  and the review lists it.

### 4.11 Who may use the canvas

After the space's own permissions (`SPACE_PERMISSIONS`, the roles of `PLATFORM_SPACE_ROLES`), a little more open where
it is safe to be: a sketch changes nothing of the space, so making one asks less than changing a page — converting one
asks exactly what the write it makes asks.

| Who | On the canvas |
| --- | --- |
| Anyone who can open the space (`spaceView`) | sees the canvas, plays its flows, comments where they may comment |
| Anyone who can edit anything of it — content, design, code or tests (`spaceContent`, `spaceUpdate`, `spaceCode`, `spaceTests`) | makes, changes, links and deletes sketches — a content editor may explore a layout, and a designer the words |
| Converting into a page, a page's content or a part | what that write asks: `spaceUpdate` (structure, pages) — and `spaceContent` alone for a sketch that changes only words and pictures of a part |
| A token tried, written for the whole space | `spaceDesignSystem` while the design system is locked, as for any change of it |
| Making a canvas; deleting someone else's sketch or canvas | anyone who may make sketches; the confirmation names whose it is and, for a canvas, how many sketches go with it |
| A client on a review link | the canvas, group or flow shared with them: sees, plays, comments — their threads waiting for approval |
| An agent | what the member it acts for may |

### 4.12 Canvases and their limits

A space holds **canvases**, one per piece of work, each named and opened from the canvases' list; deleting a canvas
deletes its sketches, after one confirmation that says how many. **How many canvases a space holds, and how much of
pictures they keep between them, grow with the workspace's plan**; a canvas itself is the same bounded surface on every
plan — **what fits on it fits**, as on a whiteboard.

| Limit | Free | Team | Business, Partner |
| --- | --- | --- | --- |
| Canvases in a space | 1 | 10 | 30 |
| Pictures of all its canvases | 25 MB | 250 MB | 1 GB |
| One canvas | 50,000 × 50,000 px — about thirty desktop pages side by side and fifteen rows of them | same | same |
| Objects in one sketch | 2,000 | same | same |
| One picture, as kept | 1 MB (WebP, at twice its shown size) | same | same |

The values are a start, to be measured before they ship — against Mongo's cache and the nightly dump (plitzi-platform
`docs/09-scaling.md`), the size of a sketch's document, and how a canvas draws at its fullest. They are kept as the
plans' other numbers are (a `plan` column), so a plan changes them without a change of code. A write past a limit is
refused with what is used and what is left, and the plan that has more, as the platform's other plan refusals say it;
each canvas shows how full it is, and the canvases' list how many are left. A workspace that moves to a smaller plan
keeps what it has — nothing is deleted for it — and makes no new canvas, picture or sketch past the new limits until
it is under them.

### 4.13 Exporting

A sketch or a flow can be taken out of Plitzi as a picture: **PNG** of a sketch, **PDF** of a sketch or of a flow (a
page per sketch, in the flow's order). From the builder, the browser makes it from what it draws; from the CLI
(`plitzi space sketch export`), the CLI's own browser draws it on the machine that asks — the one an agent uses to see a
sketch. An export is a picture — no link back, no content to import again.

## 5. Decisions

| # | Question | Proposed |
| --- | --- | --- |
| D1 | Where sketches live | A collection of their own (`sketch`), never in `space` or `style`; nothing on a sketch writes to the space until a person chooses it (§4.2) |
| D2 | What a sketch is | Layers (what become containers) holding free objects, each an element kind of the space with its box and look, after Pizarra's model (§4.1) |
| D3 | What a sketch is for | A new page, a change to a page, or a change to a part of one — seen in the page around it (§4.1) |
| D4 | What a sketch does | Nothing: it is static — a mockup of the space's elements, with no data, interactions or states; another state is another sketch |
| D5 | How an agent reads and writes one | One line per layer and object, and the sketch seen in its browser or as the CLI's picture when it must judge the look; operations by id — never the JSON, never a markup to reparse (§4.3) |
| D6 | Who validates | `sdk-authoring`, every write; an agent refused whole on any problem, an intent allowed only for how it reads or converts, never for what it is made of; a person told, not stopped (§4.4) |
| D7 | How it is edited | Directly on the canvas, as on Pizarra or Miro, usable with the keyboard and a screen reader; the builder's inspector beside (§4.5) |
| D8 | How it is drawn | By browsers only: the builder's (thumbnails included), the agent's own, or the CLI's local one; no server draws a sketch (§4.5) |
| D9 | A token tried | The sketch's; written for the space only change by change when chosen (§4.6) |
| D10 | Converting | Layers and kinds mapped; free layers laid out by the person's agent from the picture, rules only where sure; checked at phone width; a new page, a page or a part replaced, a flow at once (§4.7) |
| D11 | Pictures | Kept in the `sketch` collection (binary WebP, a tiny base64 preview inline); never copied into the space — empty images to set, `image-without-picture` holding the page from publishing (§4.2) |
| D12 | Who chooses | A person, always |
| D13 | Talking about a sketch | The space's comments and activity; the activity says made, changed, converted and deleted, read off the sketch's record (§4.8) |
| D14 | Realtime | As on Pizarra and in the builder, on the builder's own connection; Mongo keeps, realtime only carries (§4.9) |
| D15 | Navigation | Links of the canvas between sketches, played as a prototype; flows; links become the pages' links when converted together (§4.10) |
| D16 | Permissions | The space's, a little more open: anyone who may edit anything of it may sketch; converting asks what its write asks (§4.11) |
| D17 | Limits | Canvases per space and pictures per space growing with the workspace's plan (Free 1 canvas); each canvas the same bounded surface on every plan, what fits fits (§4.12) |
| D18 | How long a sketch lasts | As long as someone keeps it: deleted for good at will, nothing kept but a line in the activity (§4.2) |
| D19 | Widths | Desktop first; tablet and phone sketches in a later phase |
| D20 | Branches | Sketches belong to the space, not to a branch; a chosen sketch is written into the environment open |
| D21 | Exports | PNG and PDF of a sketch or a flow — from the builder's browser, or the CLI's local one (§4.13) |
| D22 | Sketches nobody comes back to | Only a person deletes; the canvas offers, as a list to confirm, never silently, to clear the sketches untouched for months |
| D23 | Backups | The `sketch` collection is in the space's nightly backups, pictures included: ephemeral, but the client's work; a restore brings it back |
| D24 | A project (`plitzi create --from`) | Carries no canvas: sketches have no value outside the cloud, where they are worked, played and converted |

## 6. Phases

1. **1a — Sketches, alone**: the sketch model, its collection and its limits; its linter and codes in `sdk-authoring`;
   the canvas module with browser thumbnails and one live sketch; direct editing (free placement, layers, guides,
   arranged layers, the floating bar, the inspector, undo, the keyboard and a screen reader); sketches empty or
   duplicated; notes; links and playing a flow; delete; the MCP's lines and operations; the CLI's export; permissions.
   What it proves: that people and agents explore well on it.
2. **1b — Sketches, together**: realtime on the builder's connection (presence, cursors, objects moving live, an
   agent's work played, following); comments pinned to a sketch's objects; the `sketch` kind of the activity.
3. **2 — Into the space**: converting — layers and kinds mapped, looks into classes, free layers laid out by the agent
   from the picture (rules where sure), the phone and tablet check, empty images and `image-without-picture`; make a
   page; a token tried decided change by change; a flow converted at once; threads following a sketch into its page.
4. **3 — From the space**: a page and a part of a page onto a sketch, the rest of the page drawn around a part; replace
   a page or a part, writing only what changed.
5. **4 — Further**: tablet and phone sketches; review links of a canvas; exports; comparing sketches; blocks repeated
   across sketches offered as components, ticked by the person, never made silently.

Two things are measured before their phase is built, not after: **the editor** (a throwaway prototype of the free
canvas drawing a full sketch of real elements, zoomed and dragged, before 1a), and **the conversion** (ten real
sketches laid out by agents and judged at phone width, before 2).

Every phase ships with its surfaces (§8): a phase is done when its docs, MCP guide, CLI, skills and checks say what it
added.

## 7. Open questions — settled when their phase comes

- **How well an agent lays out a free layer from its picture**: measured as said above, before the rules' share and the
  guide's recipe are settled.
- **One sketch per width, or one sketch with a layout per width**, when tablet and phone come: a design tool keeps a
  frame per device; a page has one tree with styles per breakpoint. Proposed: a sketch per width, matched to the page's
  breakpoints when converted.
- **"Make these three cards a list over data"**: whether the conversion offers it for repeated objects, to be decided
  with the conversion.

## 8. What changes where

A feature is not done until every surface that describes it says it (`AGENTS.md` § Documentation — one owner per
fact). The code owns what is true; each surface says it once, in the owner's words:

| Surface | What changes |
| --- | --- |
| The code | `sdk-shared` `sketch/` (types); `sdk-authoring` (the sketch linter, `sketch-*` codes and `image-without-picture` in `AUTHORING_CODES`, the conversion both ways beside `decompile`, `explain` for sketches); `sdk-shared` `activity` (the `sketch` kind) and `comments` (a sketch as an anchor); `sdk-shared/websockets` (the sketch events) |
| Authoring skill (`packages/sdk-authoring/skills/plitzi-authoring`) | a `reference/sketches.md` — what a sketch is, its checks and intents, when to use layers and arrangements — routed from `SKILL.md`; `reference/authoring-errors.md` generated with the new codes; budgets held by `skills.test.ts` |
| MCP (`apps/mcp`) | `plitzi://canvases` and `plitzi://sketches` resources, the canvas and sketch operations; the guide (`helpers/guide/`) with the sketch's ops and lines; the `sketch` kind in `plitzi_activity`; comments on a sketch's objects; `tests/guide.test.ts` failing until each is in the guide, the token budget raised with why |
| CLI (`apps/cli`) | `plitzi space canvases`, `plitzi space sketches <canvas>`, `plitzi space sketch <id>` (a sketch in lines), `plitzi space sketch export <id> --png/--pdf`, `plitzi space sketch delete <id>`; the `sketch` kind in `plitzi space activity`; `README.md` (every command and option) and the CLI skill (`skills/plitzi-cli`) |
| Generated project `AGENTS.md` (`apps/cli/src/scaffold/project.ts`) | one line: sketches live in the space, not in a project, and are worked through the MCP |
| `docs/en` | `sketches.md` — what this RFC becomes when it ships (the RFC is then deleted); `activity.md` (the `sketch` kind) |
| This repo's `AGENTS.md` | the rules that go wrong most, once they are known: a sketch never writes to the space; every sketch write goes through `sdk-authoring` |
| `plitzi-sdk-server` | the `sketch` collection and its API; permissions (§4.11) beside `SPACE_PERMISSIONS`; the canvases' limits as plan columns (§4.12); the builder's activity and comments reading the new kind and anchor; its `AGENTS.md` and docs |
| docs.plitzi.com (`plitzi-sdk-server` `prisma/seeds/spaces/platform/docs`) | a reference page for sketches (`docs-*.ts`), the team guide (`docs-guide-team.ts`) for review links of a canvas, and the pricing page's feature list (canvases and pictures per plan); held by `docsAccuracy.test.ts` |
| `plitzi-platform` | Mongo's sizing and the nightly dump's, with the canvas's pictures in both (`docs/09-scaling.md`, `docs/04-backup-restore.md`, the quota's comment) |
| Releases | the pending `.changeset/release.md`, under the areas it touches |
