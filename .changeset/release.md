---
'@plitzi/cli': patch
---

## Node

- **Node 24.24.0 at least** (`^24.24.0 || >=26.15.0`, `NODE_RANGE`): December's security release fixes 17 issues, four
  high — an HTTP/2 stream reset that crashes a server (CVE-2026-143941), a TLS 1.2 renegotiation that keeps
  `socket.authorized`, and llhttp, undici and OpenSSL. Every project the CLI makes, every package that runs in Node and
  the examples ask for it, CI runs it (`.nvmrc`), and `plitzi doctor` warns of 24.22.1 now as `node-unpatched`, saying
  `nvm install 24.24.0`.

## Server

- **The grant screen keeps its button in sight**: a member of many spaces saw a list as long as all of them, "Allow
  access" far below it. The list scrolls in a room of its own, shadows at its edges saying there is more.

## Builder

- **Sketches**: an entry of the sidebar beside the map that draws, on the builder's own ground and with both sidebars
  kept, a free surface of pages made of the space's own elements and design — at desktop, tablet or phone width —
  dragged, resized and lined up with guides, grouped into layers that stack as rows, columns or grids, undone, played as
  a prototype through their links, compared page with page. Kept by the platform per space (`sketchesPerSpace` and
  `sketchPictureMb` grow with the plan), worked on together — each person's pointer, selection and drag live, a view to
  follow, an agent's writes played as they arrive, one thing at a time as on the canvas — commented on and listed in the
  activity. Nothing of it reaches the space until a person chooses: a page made a page of the space (what of it and
  which layers, its free layers laid out, its looks made classes, seen at three widths first), a flow at once, a
  snippet, or a new space of its pages — blocks drawn more than once offered, one by one, as components. "Explore in a
  sketch" on a page or a container of the canvas draws it into one, the rest of the page dimmed around a part, and
  writes back only what changed, saying what changed in the space meanwhile. A sketch starts fast from a library (+) of
  whole pages and blocks — a top bar, heroes, pricing, forms, a dashboard… — laid out for the page's width and painted
  with the space's own tokens, clicked or dragged in; an empty page offers them in its middle; what a team lays out
  every time is kept as a block of the sketch, and carried to another by its code. A tray drags notes and elements
  straight onto a page, a double click makes a page, tools are numbered as Pizarra's, and the laser (K), words said at
  the cursor (/) and reactions are shown to everyone on the sketch. ⌘K finds and runs anything by its name, a right click opens a menu of the same actions, ⌥ held shows distances to the neighbours, ⌥⌘C/⌥⌘V copy a look onto others, a selected page has a + between its sections and a section is swapped for another block in its place. Another take on a page — another colour, mirrored, its tablet and phone versions laid out again for each width —
  is made beside it to compare (light or dark is the builder's canvas theme, as the space's pages are), a selected page and layer have floating tools of their own, collaborators' selections —
  a page, notes, several things at once — are outlined and named, a rectangle over the sketch's ground selects several
  pages, loose elements and notes to move, line up or delete together, and "Ask an agent" writes the request to paste in
  one, naming the sketch and page. Every layer is free: auto-layout is an act ("Lay them out") that leaves each thing
  where it put it, and whatever is dragged stays in sight and lands exactly where it is let go — onto another layer,
  another page, or loose on the sketch, with no page around it. See `docs/en/sketches.md`.

- An agent's big change — a whole page written at once — is played piece by piece, each about 90 ms and the whole at most 14 s (it was squeezed into 2.4 s), on the canvas and on a sketch alike; following someone on a sketch glides the view to them instead of jumping. Its "Build speed" slows it down: from Auto (as above) to a fixed 60–500 ms each element.
- The canvas and the element previews are drawn in the canvas's theme (its header's switch) whatever the machine's:
  their frame's root wears the theme's class, as a published page wears its visitor's. A space left to the system
  followed the machine inside the frame, and a dark canvas on a light machine was drawn half light.
- A sketch's inspector is three tabs — Properties, Issues, Comments — each with what asks for a look counted: issues
  are cards that say what they mean and how to fix them, a page's listing everything on it a click from its layer;
  comments are read, answered and written in place. A layer's dot opens its issues, its count its comments, and
  "Comment on it" among the selection's tools puts the pointer in a new comment. Properties show only what changes how
  each is drawn — a text's words, alignment and line height, a ground's fill, corners, border and shadow — each with
  its control: colours from the
  space's by name with a swatch to pick any, weights and shadows by name, opacity as a percentage (100% unset), sizes
  with their unit and default; keeping as a block, deleting and starting a flow are icons beside the title, and the
  takes one row. Saying something at the cursor has a bullhorn in the tray, no longer a comment's icon. A sketch's thread in the Comments
  panel no longer reads as on a removed element.
- Sketches fit smaller windows: the toolbar is one row (its search folds into a button, its actions into icons) and
  the layers, library and inspector sit under it; the layers fold to their header; the minimap is smaller on a
  narrower sketch; the inspector is compact (several values to a row); a page zoomed far out keeps its Play button in
  its title bar; and on a touch screen the handles stay small, reaching further than drawn. Playing a flow, any page is
  a step away — ← → or the player's list — and ↑ ↓ scroll it; going to another page no longer breaks the builder.
- The Agent panel is in two tabs, Set up and Prompts, under the agent (a select) and the way — as a collaborator, or on
  your computer — chosen above them; how an agent's changes show here (Watch it build, Build speed, Follow it when it
  joins) opens from its gear, for any agent and either way. It keeps the agent, the way and the tab for next time.
- Following a collaborator on the canvas looks at the page at their zoom too, as they change it; an agent's replay
  keeps the person's own zoom. A sketch page made a page of the space keeps its links in the preview, takes its comments
  with it, and is no longer refused when its top layer is named as the page (a snippet named as the page it goes into
  kept pointing at that page — \`fitSnippet\`). The canvas's link to the space is named for a screen reader.

## Authoring

- **Drafts on a sketch**: a page is drawn as a design or as a draft (`fidelity`, `SKETCH_FIDELITIES`) — a wireframe in
  plain greys or hand-drawn in pencil, the same layers and objects as their structure alone, switched from the page's
  tools; the library says how new pages are drawn, and what is dragged onto a page drawn another way is drawn as it will
  be there. A draft converts as structure (`SKETCH_DRAFT_LEFT_OUT`, `asStructure`); an agent makes one with `addPage {
fidelity: 'wireframe' | 'hand-drawn' }`. Moving something, a middle lines up before a nearer edge, so centring shows
  down a page as across it.
- **An agent tells a sketch from the space**: the MCP's first words, the guide (§ Sketches) and `plitzi_sketches`,
  `plitzi_sketch` and `plitzi_add_page` each say a sketch's pages are not the space's and which tool makes which; the
  guide lists `add`'s own `id` (what a layer holds names it in the same write), `textAlign`'s values and the sizes a
  sketch holds controls and words to.
- **A sketch's words measured fairly**: `sketch-text-overflow` counted a space after a line's last word, so a line that
  fit was broken and a box that held its words was refused (a 60px two-line heading read as three lines). A space is
  counted between words only.
- **A sketch's link lays its words down the middle of its box** (`sketchWordsCss`, `@plitzi/sdk-shared/sketch`), as a
  button's are — drawn so on the sketch, written so when it is converted or written back: a link at least as tall as a
  finger no longer has its words on its top.

- **`image-without-picture`**: an `image` with no `src`, no `fallbackSrc` and nothing bound to its picture is an empty
  frame. Written and warned — and, as the first code that holds a space from publishing (`holdsPublishing`), listed
  with the space's errors by `spaceIssues`, so Space Issues, the MCP and the publish gate stop on it until it is set.
- **`declaredClasses`** (`authorSpace`/`authorSnippet` option): the classes the space a snippet goes into declares
  already — named by its elements without being declared again, and never written. `addSpec` passes the space's: a
  tree wears the space's own classes as they are, where naming one was refused (`class-undeclared`) and declaring it
  again replaced it.
- **Previews with operations** read the space whole (`adapters.space.editableDocument`, optional): a page server whose
  `document` hands renders only their part of the style answered them 500.
- **Sketch blocks** (`SKETCH_BLOCKS`, `SKETCH_PAGE_TEMPLATES`, `blockOperations`, `sketchTemplateOperations`): blocks
  and page templates as the operations that write them — laid out, then written as free layers — at any page width
  and in a space's tokens
  (`sketchBlockPalette`) — every one written by an agent with nothing to look at. A sketch keeps blocks of its own
  (`keepBlock`, `pasteBlock`, `updateBlock`, `deleteBlock`; `Sketch.blocks`), in the MCP's operations too.
- **`sketch-positioned`** replaces `sketch-side-by-side`: a free layer is said only when what it holds overlaps — the
  one layout the conversion keeps where it was drawn; what sits side by side converts as a row that stacks on a phone.
- **`plitzi_sketches` and `plitzi_sketch`** over the MCP and **`plitzi space sketch`** in the CLI: a space's sketches
  read as lines and written by operations, held to every check of `sdk-authoring`.
