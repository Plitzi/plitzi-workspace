# Sketches

A **sketch** is an open surface of the builder where ideas for a space are tried apart from it — three takes on a
page, a new pricing table — and nothing of it reaches the space until a person chooses one of its pages. A person draws
in the builder's Sketches view (the canvas's dotted ground, both sidebars kept: comments and activity work there); an
agent reads and writes a sketch over the MCP; the CLI reads and deletes them.

## The words

One set, in code names, MCP tools, CLI commands, the builder's labels and every doc — never "canvas", "board",
"artboard" or "frame" for any of them:

| Word | What it is |
| --- | --- |
| **sketch** | the surface: a title, its pages, notes, references and flows |
| **page** | a mockup of one page of the space, at one width (desktop, tablet, phone), placed on the sketch |
| **layer** | what becomes a container: it holds objects and other layers; `free`, or a `column`/`row`/`grid` that places what it holds |
| **object** | an element kind of the space — `heading`, `text`, `button`, `link`, `image`, `icon`, `input`, `shape`, `component` — with its box, its order (`z`) and its look |
| **flow** | pages linked into a navigation to try, played as a prototype |
| **note**, **reference** | words, and pictures, loose on the sketch outside every page: never converted |

The model is `@plitzi/sdk-shared/sketch` (types, the operations' schema, layout, guards); everything that writes or
checks one is `@plitzi/sdk-authoring` (`sketch/`). Looks name the space's tokens (`primary`) so a page follows the
space's design and both schemes; a value is stored only where no token fits.

## Apart from the space

Sketches live in Mongo's `sketch` collection (`plitzi-sdk-server` `services/sketches/store.ts`): a record per sketch,
one per page (its layers and objects, its tries, where it came from), one per picture (WebP bytes, never base64, never a
file), and `gone` records that keep, for the activity, that a sketch or page was deleted — by whom, when, under what
title, nothing of its content. Everything names its `spaceId`, so removing a space removes its sketches with no code of
their own. A write takes a short lease per sketch and is refused when a layer or object it names changed since it was
read (each carries a `version`).

A sketch is deleted after one confirmation, which says what goes with it and who made it when it is someone else's; a
page at once — ⌘Z brings it back whole — unless comment threads are on it, which no undo brings back, and it is asked
the same way; a sketch also offers clearing its pages nobody has changed in three months, as a list to confirm. A page the
sketch lists that does not read — kept in a shape this version does not know — is said (`sketch-unreadable`): nothing
else is written to the sketch until it is deleted, which always works. One write that deletes a page and makes one again under its id
replaces it: the page it had is gone — its threads and a `gone` record with it — and the new one is kept.

Nothing of a sketch reaches the space — not its pages, its pictures, its tries — until a person chooses a page:
publishing, the sitemap and the plan's page count never see one. **A sketch's pictures never reach the space** (nor a
snippet or a new space made of it): where one was, the space gets an empty `image`, its size and words kept, to set from
the space's media. Until it is, `image-without-picture` holds the space from publishing (see below).

## Checks: told, not stopped — unless an agent

`lintSketchPage` (`sdk-authoring` `sketch/lint.ts`, the `sketch-*` codes in `AUTHORING_CODES`) reads what a page is made
of (a token, class, component or page that does not exist; `{{ }}`, a sketch being static; a place given to a member of
an arranged layer) and how it reads and will convert (`sketch-outside`, `sketch-covered`, `sketch-contrast`,
`sketch-positioned`…). A person is told and never stopped but for what a page is made of; an agent is refused whole on
any problem in what it wrote, unless an **intent** on that object says the break is on purpose (`intents: {
'sketch-covered': 'the headline sits on the photo' }`), which the person sees. Words are measured for whether they fit
only when the look gives their size (`sketchTextFits`: their letters at that size, a space between words and never after
a line's last): sized by the space's classes, a server cannot lay them out. A button, link or field is at least 44px
each way (`sketch-small-control`), and a link's words sit down the middle of its box as a button's do (`sketchWordsCss`,
`@plitzi/sdk-shared/sketch`) — drawn so, converted so and written back so; a heading's or a text's start at its top.

## The editor

`apps/builder` `modules/Sketches`. The sketch is drawn on the builder's own ground (`CanvasGround`); its zoom and undo
are the header's (`CanvasControlsContext`) too. It moves as Pizarra and Figma do: two fingers or the wheel pan (Shift
across), ⌘/Ctrl + wheel or a pinch zoom around the pointer (`wheelZoomFactor`: a pinch followed closely, a mouse's notch
a step; drawn once a frame), space held, the middle button or the hand (H) drag the view from anywhere (the empty
ground, dragged with select, draws a selecting rectangle); ⌘+ / ⌘− / ⌘0 zoom, ⇧1 shows everything. Its tools run down
the left edge (`SketchRail`), in three groups: the pointers — select (V) and the hand (H), the one in use as the sketch
opens, which nothing on the sketch answers, so nothing is moved by mistake; what holds things — a page (P), a layer on
the page under the pointer (A), a note (N); and the elements (T text, R shape, B button, I image, L link, F field…),
each put down where the next click is. Every tool but the hand is also numbered down the rail, as Pizarra's are (1
select, 2 page…).

**Starting fast** — a new space has nothing to bring in, so a sketch starts from what `sdk-authoring` `sketch/blocks/`
lays out: **blocks** (a top bar, heroes, features, logos, numbers, testimonials, pricing, questions, a call to action,
forms, posts, an article, a dashboard, a footer, and the pieces wireframes are drawn with most — a video, a gallery, a
map, a team, a table, tabs, a search, steps, a newsletter (`blocks/interface.ts`) — `SKETCH_BLOCKS`) and **page
templates** of them (landing, pricing, sign in, dashboard, blog, contact — `SKETCH_PAGE_TEMPLATES`). Each is built for
the page's width (desktop, tablet, phone) out of column, row and grid layers that convert as they read, and painted with
the space's own tokens by their usual names (`sketchBlockPalette`: `background`, `foreground`, `card`, `primary`,
`primary-foreground`…), plain values where it has none; every block at every width is written by an agent with nothing
to look at (`blocks.test.ts`). The builder's library (+, the rail) shows them drawn small in the space's colours,
searched as typed and starred per person: a click puts a block under what the page in hand holds (a page of its own when
there is none) or makes a page from a template clear of the rest; a drag puts either where it is let go. An empty page
offers the templates in its middle. What a team lays out every time is **kept** on the sketch (`keepBlock`, "Keep as a
block" in the inspector): its layers and objects whole, the top ones held by the block (`SKETCH_BLOCK_ROOT`), at the top
of the library for everyone on the sketch, put down again as copies with names of their own. A kept block's code
(`plitzi-block:…`) carries it to another sketch's library, of this space or another (`pasteBlock`, checked as a tree);
kept, renamed and deleted blocks are undone like any write. Along the foot, a **tray** as Pizarra's: a note, a heading,
a text, a button, an image or a field dragged straight onto a page (or clicked, then placed); a double click on the
empty ground makes a page there. **Another take** (the page's floating tools or its inspector, `helpers/variations.ts`)
makes a copy beside it to compare, named after the page and numbered: its main colour token tried in another hue (the
copy's `tries`, so the space is untouched), its layout mirrored (free members from the other side, rows turned round),
or its tablet and phone versions (`helpers/responsive.ts`): copies at each narrower width laid out again by
`sketchReflowed` (sdk-authoring) — its rows and, in each, its columns (a hero's words beside its picture) kept side by
side while each has room, else wrapped as words wrap, cards of one width sharing a line; words as tall as they come
out, pictures their shape, headings smaller on a phone; every layer written free. A copy keeps its width, note and
tries. **Light or dark** is the builder's: every page is drawn in the canvas's theme (its header's switch) by the same canvas the space's pages are
(`PageCanvas` is the builder's `BuilderArea`) — a page has no scheme of its own, so a sketch never says one thing while
showing another. **Ask
an agent** (the toolbar) writes the request a person pastes in their agent — the space, the sketch and the page in hand
by name and id, the tools to read and write them — the agent joining over the MCP as the header's Agent sets up, its
writes played on the sketch as they arrive. A page selected has its own over its title — its width (desktop, tablet,
phone), duplicate, another take, light ↔ dark, play, into the space, delete. What is selected on it has its tools
floating over it, as Figma's (`SelectionTools`), so the inspector is seldom needed: for words — a heading, a text, a
button, a link — their words written in place (a double click, `InlineText`: an editor over them in their own look),
their font, size, weight, alignment and colour from the space's fonts and tokens; for a ground — a layer, a shape, a
button, a field — its fill and corners; for a layer, its members laid out once in a column, a row or a grid; for all,
duplicate, make a layer of it or undo the layer, bring to front, send to back, lock, hide, delete. A rectangle dragged
over a page's ground selects what it touches (⇧ adds) — a selected page's ground moves the page instead, as in a design
tool; over the sketch's own ground, the pages, loose elements, notes and references it touches (`helpers/group.ts`, ⌘A
takes them all) — moved together by the rectangle around them or the arrows, lined up by an edge or a middle, deleted in
one write that ⌘Z brings back; ⌥ held as a drag begins lets go copies. Everything moves: a page by its title, or by its
own ground once selected, and once selected is resized by its handles, a layer with all it holds (drawn with it while it
moves), anything where it is let go. **Every layer is free**: auto-layout is an act, never a rule kept on a layer — "Lay
them out" (the layer's floating tools or its inspector, `helpers/autoLayout.ts`) puts its members in a column, a row or
a grid once, and each then keeps its own place, so nothing moves without being asked. Blocks and templates are laid out
that way and written free (`blockOperations`). A column, row or grid an older sketch kept is made free, everything where
it is drawn (`freeLayer`), the moment something is taken out of it or moved in it. What is let go outside what holds it
goes into the innermost free layer that holds all of it, or the page (`helpers/landing.ts`), exactly where it was let
go. Let go off its page (`carriedOut`), it goes onto the page under it — into the layer there under its middle — or, on
the empty ground, **loose**: onto the sketch's loose page (`source: { kind: 'loose' }`, one a sketch), drawn with no
page around it — no ground, no border, no title, its ground letting the pointer through — fitted to what it holds and
gone once it holds nothing, to sort by hand. It is never a page of the space: conversions, flows and the pages offered
leave it out, and the MCP refuses to convert it. While it is dragged it is drawn as a copy over the page (`dragGhost`):
the page's edge cuts what leaves it, and draws what it holds in its own order, so the element itself is hidden until it
is let go and shown again where the page has it — never apart from its handles. The minimap drags the view, and shows
where each of the others looks and points. A page added without a place goes clear of everything (`sketchClearSpot`:
every page with what is drawn around a part, every note and reference); a page that sits on another is said in its
inspector's Issues, with "Move it away"; "Tidy up" (`sketchTidy`, the toolbar) lays the whole sketch out in rows, nothing on
anything, as one change ⌘Z undoes. The header's element outlines draw every layer dashed and every object dotted — dark,
light or not at all — as on the canvas. Nothing selected, nothing stands open beside the sketch: its name is the
toolbar's picker, and the rest of its own — a new space of its pages, its flows, the pages nobody touches, what the plan
allows — is behind the toolbar's "…". The toolbar is one row: as wide as it holds on a wide window, the sketch's whole
width below 1080 px, and narrower still its search folds into a button and its actions keep their icons alone; the
open panel (layers or library) and the inspector sit under it. The inspector of a page, or of one layer or object, is
three tabs (`InspectorTab`): **Properties** — only the look's values that change how it is drawn (`lookFieldsOf`: words their alignment and line
height too, a ground its border — width and colour together, `borderOperation`),
each with its control: colours by token name with a swatch to pick any, weights and shadows by name, opacity as a
percentage, sizes with their unit and default; **Issues**, what reads wrong there — a page's own and all on it, each a
card with what it means and how to fix it in its code's words and a click from its layer, an overlap among them; and
**Comments**, its threads read and answered in place and a new one written. Each tab's count is what asks for a look
(issues not on purpose, threads waiting). The sketch's marks open them (`SketchInspectContext`): a page's "to look at"
its issues, a layer's dot its issues, its count its comments, and the selection's "Comment on it" the field of a new one. A page's title bar gives up, as the page shows
narrower, the problems' words, its title and their count, never Play (`titleBarOf`); on a coarse pointer a handle is
drawn a little larger and reaches further than drawn (`usePointerReach`). The sketch's keys are heard while the focus is on it or on nothing (a press on the
sketch focuses nothing): Escape lets go of what is selected, then of the page. Each page is drawn by the space's
renderer at its width (`PageCanvas`, the breakpoint's styles), so it looks as the space's page would. Every change is
applied here first through `applySketchOperations` — the same function the server writes with — and then written: what
the person sees is what is kept. Guides and snapping (a middle within reach of another's, or the page's, before a nearer
edge or gap: `snapMove`), groups and arrangements, the layers tree (the builder's own `Tree`, open while a page is in
hand: each layer with what it holds, picked, renamed, dragged above, below or into another, hidden, locked or deleted
from its row — `treeMove`, folded to its header as the minimap folds), a minimap (smaller on a narrower sketch:
`minimapSizeOf`), search that dims what does not match, notes and references, pictures pasted or dropped (encoded as
WebP in the browser), flows played with their links as hotspots — and any page a step away, the one before or after
in the sketch's order (← →, `pageBeside`) or any from the player's list, ↑ ↓ scrolling the one shown; the player hears
its keys before the sketch does, so an arrow never moves what is selected behind it —, comments pinned to objects, and
**comparing** a page with another (`sketchPageDifferences`: what only one holds, what differs, what each tries).

**One page for every width.** A page or a free layer resized — its handles, a breakpoint picked, `updatePage { width }`
— takes what it holds with it, each by its anchor per axis (`SketchAnchor`: `start`, `end`, `both` to stretch,
`center`, `scale`; `anchors.ts` in `@plitzi/sdk-shared/sketch`). One not said is read off where it is across (`anchorOf`:
taking most of the width is stretched, a middle on the middle centred, nearer the right edge the end) and is the top
down: a page grows with what it holds, and what was low on it stays where it was drawn. Made narrower than its anchors
fit — something past its holder's side, or on another it was not on —, the page is laid out again for its width
(`sketchReflowed`, sdk-authoring): what has no room side by side stacked, headings smaller, as tall as that needs. An
arranged layer places its own: a row goes on to a next line and a grid to fewer columns where its members would be
narrower than they were drawn (`arrange`); one drawn around what it holds takes the height that needs, and what is
below it moves by as much. `updatePage` resizes with `resizePage`; the handles show it live with the same function
(`sketchPageResized`), and undo sets a page's size back before its layers and objects, put back whole. The inspector
says and sets a node's anchor ("Follows the width"). "Tablet and phone" lays out copies with the same `sketchReflowed`.

**Faster at it**, as a design tool is: one set of actions (`useSketchCommands`, named in `helpers/keys.ts`) run by the
keys, by the menu a right click opens (`SketchContextMenu`: copy, paste, duplicate, the look, a layer, the order, delete
— a right click on what is not selected selects it first) and by **⌘K** (`SketchPalette`, `helpers/palette.ts`), which
finds by name every action that does something now, the tools, the pages to go to and the library's blocks and whole
pages. ⌥⌘C copies what is selected's look and ⌥⌘V puts it on others whole (`styledLike`: what they had and the look has
not is let go of). ⌥ held shows how far what is selected sits from what is beside it in what holds it, or from its edges
(`helpers/distances.ts`). A selected page draws a **+** between its bands — the layers straight on it across its width
(`helpers/bands.ts`) — that puts a block there and moves what is under it down; a band selected is swapped for another
block in its place (its own section's first), what is under it moved by what the two differ.

**Together**, as Pizarra and the builder are: on the builder's realtime connection (`RTEvent.SKETCH`, relayed and never
kept), each person's pointer in the sketch's own coordinates, their selection — objects and layers, a page in hand,
several pages, notes and references (`pageIds`, `noteIds`, `referenceIds` beside `nodeIds`) — (outlined in their colour,
their name at its top left corner — or their initial, or nothing, as the room there allows: `helpers/peerLabel.ts`),
what they are moving while they move it, and their view to follow — the builder's one following
(`collaboration.following`: a header avatar, an agent as it joins, a peer's chip): in a sketch it moves the sketch's
view, never the canvas's page behind it, and its bar sits over the tray; an agent's write is played as the canvas plays
one (`useSketchAgentReplay`, `SPACE_SKETCH_UPDATED`'s `by`): each layer and object it added or changed arrives in the
order its page draws it, page after page, the agent's cursor and selection on each — drawn, named and followed as any
collaborator's, told to this builder's sketch presence as the agent's. The same choice as the canvas's
(`AGENT_REPLAY_KEY`) and a system's less motion apply it at once; the play only shows, what is kept is the whole write,
so an edit meanwhile shows it all. And **moments**, shown to everyone and kept by no one (`helpers/moments.ts`, read
from others as no more than they are): the laser (K) as a fading trail where it points, words said at the cursor (/) in
a bubble with who said them, and reactions rising where someone points.

**Drafts**: a page is drawn as a design (the space's tokens and fonts) or as a draft (`fidelity`, `SKETCH_FIDELITIES`,
`isSketchDraft`), its structure alone: a **wireframe** in plain greys or **hand-drawn** as a sketch on a pad (after
rough.js/Excalidraw, Doodle.css and Balsamiq): black ink on cream paper ruled with dots, each outline drawn apart and
twice — a firm line in a `::before` and a lighter one past the corners in an `::after`, each through its own SVG pencil
(`feTurbulence` into `feDisplacementMap`, `ensurePencil`) so lines wobble while words stay crisp — what is filled
hatched, links underlined with a wave, a picture a box crossed in ink, things a little askew (half a degree at most, the
same each time), handwriting (Balsamiq Sans, OFL, carried in the builder itself — `helpers/handFont.ts` — never asked of
another server) (`helpers/wireframe.ts`, one set in both schemes) — a heading dark, a text lighter, a button and a field
outlined, a picture crossed, nothing in colour (the page greyed: a component, a word's emoji), sizes, weights and
alignment kept, nothing tried. The same layers and objects every way, switched from the page's floating tools or its
inspector; the library says how the pages a person makes are drawn (`helpers/fidelity.ts`, kept per person) — a page, a
template, a double click on the ground. What is dragged over a page drawn another way is drawn as it will be there
(`DragGhost.restyle`, `paintOf`, the page's `data-fidelity`), and is once let go. How a draft's looks read is not
checked (`sketch-contrast`), and it converts as structure (`SKETCH_DRAFT_LEFT_OUT`: its looks and tries left out,
`asStructure` said), to be designed in the space.

**Widths**: a page per width. A tablet or phone page is drawn with that breakpoint's styles; written back to the space,
its looks go to that breakpoint, its words and structure being one for every width.

## From a sketch into the space

A page is made one of the space's by a person (`sketchPageToSnippet`, the builder's conversion view, or an agent the
person asked through `plitzi_sketches { convert }`). **Mapped, never guessed**: each layer a container, each object its
element kind, a component its instance. What is judged is how each **free layer** places what it holds: as the person
(or their agent, looking at the page) says, else by the rules that are sure — a band of what shares a height a row that
stacks on a phone, bands a column, the inset it was drawn at kept as padding — and kept positioned where things overlap,
which the review marks. **Looks become classes**: the same look one class, the space's own where it matches; a font
the space has as a token (`custom`) is its `var(--name)`, any other its family. **A field's label is the words drawn
just above it** (`sketchFieldLabelsOf`: a text in the same layer, at most 24 px above, over half its width): its
`label`, and no element of its own — written back the same way.

What converts is chosen: which top layers, and which parts — structure (always), style, content, design tries,
components, images, links, comments — with the presets "Structure and style" and "Everything". It is seen first, drawn
at the page's width, a tablet's and a phone's, with the classes it writes, the images to set and the links it cannot
write. The view asks first **what it becomes** (`convertTargetsOf`: the page it was taken from, a new page, a component),
one button for each, and folds the choices above under how they are set — most take everything as found:

- **Make it a page** — a new page holding the conversion as one snippet; the tokens taken changed; the sketch's page
  marked `converted` (the activity's `page-converted`); its open comment threads moved onto the elements they were on.
- **A flow at once** — every page of the flow, named before any is written, so each one's links and buttons go to the
  others (a link in page mode, a button by a click that navigates).
- **A snippet** — what converts, as chosen, saved to the space's assets.
- **A new space of its pages** — `sketchSpaceFrom`: the pages chosen, linked to each other, on this space's design
  system and the components they use, the tries taken when asked. **Blocks drawn more than once** across the pages
  (`sketchRepeatedBlocks`) are each listed, unticked, and made a component — its other places instances of it — only
  when the person ticks it. The new space is a space like any (it counts as one); once its images are set and it is
  published, its Template panel offers it as a template.

- **As a component** — the person decides what it becomes: **a new component** of the space, named; or **one of the
  space's updated**, chosen from a list that says how many places show each. The component a page was taken from is
  chosen by default, and written back where it changed (below); any other has what it holds replaced by the page as it
  converts — after a confirmation naming how many places show it, its props kept, refused when it declares slots its
  instances fill. The sketch's page is marked `converted` with the `componentId`.

Conversions never decide for the person: who chooses a page is a person, never an agent on its own.

## From the space into a sketch

"Explore in a sketch", on a page or a container of the canvas (`sketchNodesFromSpace`), and "Explore its component in a
sketch" on an instance or on an element of a component open on the canvas (`space-component`: its tree, measured where
the canvas draws it): what the canvas drew of it,
measured in place, becomes a sketch page — each container a layer as it stacks, each element an object where it was, its
classes and look (colours by the space's tokens), every node keeping its element's id. A part keeps where it sat on its
page, and the rest of that page is drawn around it, dimmed, from the space as it is now.

Such a page records **what was taken** (a digest of each element, each node's look as drawn). Its conversion view then
offers **writing it back** (`sketchWriteBack`) where it changed and only there: words, pictures and fields as attributes,
a look as the element's own class (`<id>--own`, so no shared class is touched), the members of each container in their
order now, what was removed, what is new converted into its container. Positions inside a free layer are the space's
page's to lay out, and said so. What changed in the space since it was taken is shown, and written over only when the
person says so — never silently.

## Agents and the CLI

- MCP: `plitzi_sketches` (the space's sketches, a sketch, or a page in lines — every id and `v`ersion — or, with
  `convert`, a page as an `addSpec` and the steps after it) and `plitzi_sketch` (`create`, `write` operations whole or
  not at all, `delete` with the person's words). The operations and their fields are the guide's § Sketches. An agent
  places pictures from the space's media (`src`): a sketch's own pictures are a person's, encoded in their browser.
- **Not the space**: an agent is told so in the MCP's first words (`serverInstructions`) and on each tool: a sketch's
  tools (`plitzi_sketches`, `plitzi_sketch`) never write the space, the space's (`plitzi_apply`, `plitzi_add_page`)
  never reach a sketch, a page asked for on the site is the space's and a sketch is worked on only when the person asks
  for one.
- CLI: `plitzi space sketches`, `plitzi space sketch <id> [--page <page>] [--json]`, `plitzi space sketch delete <id>
  [--page <page>] --yes`.

Sketches are not exported or printed, and have no review links: decided so, to keep them simple. Their team talks about
them in the space's comments.

## Who may, and how much

- Anyone who may open the space sees its sketches; anyone who may edit anything of it (`spaceContent`, `spaceUpdate`,
  `spaceCode`, `spaceTests`) makes, changes and deletes them (`SKETCH_WRITE_PERMISSIONS`).
- Making a page of the space asks what that write asks; marking a sketch page `converted`, and moving its threads, ask
  `spaceUpdate`; a new space of its pages asks `spaceCreate` and to administer its workspace.
- A space holds as many sketches, and as much of their pictures, as its workspace's plan says (`sketchesPerSpace`,
  `sketchPictureMb`; `sketchAllowance`); a sketch is the same bounded surface on every plan (`SKETCH_LIMITS`). A write
  past a limit is refused with what is used and the plan that has more.

## Comments and activity

A thread can be pinned to a sketch page's object (`CommentThread.sketchId`); it is the space's thread, listed under
"A sketch's page", and deleted with the sketch or the page. The activity's `sketch` kind is read off the sketch's own
records — made, deleted, a page made, changed (its latest change, never each operation), converted, deleted.

## `image-without-picture`, the first code that holds publishing

An `image` with no `src`, no `fallbackSrc` and nothing bound to its picture is an empty frame. It is a warned code that
declares `holdsPublishing`: authoring writes the page and says it, and `spaceIssues` lists it with the space's errors —
what the Space check, the MCP and the publish gate read — so the space is not published until it is set.
