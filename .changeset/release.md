---
'@plitzi/cli': patch
---

## Builder

- **The space's keyframes have a panel**: Assets → Animations lists them — global, any class plays one by name — each
  with the classes that play it, seen played on a square, and edited frame by frame (`from`, `50%`, `to`…) with the
  style inspector's own controls (opacity, transforms, filters, shadow, colours, then any property of the vocabulary).
  A new one starts as a fade; one is renamed only while no class plays it, and deleting one says which classes still
  do. Those written by hand in the space's CSS are listed too, played and counted as the rest, and moved into the
  editor with "Edit here" when their frames read as such. A class's Animations offer every one of them. The draft's,
  as the settings are: locked on a branch.

- **The style inspector edits a class's animations**: Effects has an Animations list beside Transitions — a row per
  animation (a class may play several), its keyframes picked among the space's own (one it names that the space does
  not declare is said to play nothing), its duration, delay, curve, repeats, direction, what it keeps and whether it
  runs. They were the `animation-*` longhands, editable in Raw Style alone. The advanced CSS editor shows the space's
  CSS without its keyframes and keeps them as it saves, as it keeps the notifications' look.

- **A rule under a layout's class is no longer called unused**: the style inspector walked an element's ancestors up
  to its page and stopped, so a class on the layout the page is drawn in (`stage`, around every element of its
  pages) read as around none — marked in amber, with "Remove unused" offering to delete rules that played. It walks on
  from the container the page goes into, through every layout around it.

- **A link to a section lands on it in the preview**: the canvas is a frame of the builder's page, whose code runs in
  the builder's window — a page and its section (`/` + `#plans`) scrolled nothing, the section looked for in the
  builder's document, and a link to a section of the same page (`#plans`) was read against the builder's own address
  and took the frame there. The canvas scrolls to the section the address names while it is previewed
  (`useScrollToHash`, now in `@plitzi/sdk-navigation`, with the window the space is drawn in), and a section link goes
  through the router there.

- **A sketch's page is one page for every width**: resized — by its handles, a breakpoint picked, `updatePage { width }`
  — a page or a free layer takes what it holds with it, each by its anchor per axis (`start`, `end`, `both` to
  stretch, `center`, `scale`; read off where it is across, the top down; said in the inspector's "Follows the width" and
  in the operations' `anchor`). Made narrower than its anchors fit, the page is laid out again for its width as "Tablet
  and phone" lays out its copies — what has no room stacked, headings smaller — and grows as tall as that needs. A row
  goes on to a next line and a grid to fewer columns where they no longer fit, an arranged layer drawn around what it
  holds takes the height that needs, and the handles show all of it live. Undo puts a resized page back with what it
  holds where it was. "Tablet and phone" keeps an arranged layer's arrangement in its copies.

- **"Token values" reads the space's style tokens, as the canvas shows them**: `var(--x)` was looked up among the
  schema's variables only, and a colour — kept per scheme — never read as one; the inspector's values, swatches and
  gradient bars now read each token in the canvas's scheme (its `default` where it has none for it), a selector's own
  over the space's, a token named by another read through it. A control whose value a token gives is read-only while
  "Token values" is on, and says which token: the value is the token's, not the element's — a colour's picker opens
  no more and takes no typing. With them off, a colour written as a token (`var(--cta)`) paints its swatch with the
  token's colour, where it was empty (plitzi-ui 1.6.53).

- **A sketch's flow plays without a render loop**: the player fits the page to its stage's width, and the stage's
  scrollbar came and went with the scale — a page about as tall as the stage lost its bar, grew, brought it back, until
  React stopped it ("Maximum update depth exceeded"). The stage keeps the bar's room (`scrollbar-gutter: stable`).

- **Advanced style is locked on a branch**, as the settings are: the space's custom CSS is one of its settings, the
  draft's, which a branch never carries — the platform refused it there. A branch's classes and global and id styles mark
  the Tools panel, where the style inspector edits them, and no longer the Advanced style.

- **A layout's shade no longer dims the page it frames**: loaded with a cold cache, or hovered as it finished loading,
  the canvas stayed dimmed below the height the shell was first drawn at — the shade was a `clip-path` with a hole,
  whose mask kept that first size. It is four bands of shade around the page now (`--plitzi-mask-*`), drawn only once
  measured (`data-plitzi-mask`).

## Elements

- **An embed's `allow` is a few features, said and ticked**: what the page inside a frame may use was free text no
  catalogue named, so an agent found no way to let a player start by itself. It is declared, ticked in its settings
  ("What the page inside may use"), and held to `autoplay`, `encrypted-media`, `fullscreen`, `picture-in-picture`,
  `clipboard-write` and `web-share` (`FRAME_FEATURES`, `@plitzi/sdk-shared/frames`): another is refused when written
  (`embed-allow-unknown`) and never given to the frame — the visitor's camera, microphone or location are not another
  site's to ask for in this site's name. A space whose embed allows another feature is refused until it is taken out.

- **An SVG's shapes drawn again with `<use>` show in the builder's canvas**: where the page's script policy is enforced
  — the canvas — the markup is cleaned by DOMPurify, which leaves `<use>` out, and a flower repeating its petal came
  out empty there while the published page drew it whole. `<use>` is kept, naming a shape of its own markup alone
  (`href="#petal"`); one that names another document loses that address.

- **A link says how it scrolls to its section**: `scrollBehavior` (`smooth`, or `auto` — at once, as the page's CSS
  says) and `scrollBlock` (where the section lands: `start`, `center`, `end`, `nearest`), the "Scroll to" step's words,
  in its settings as "Scroll" and "Lands at" once it names a section. A navigation carries them (`NavigateHow.scroll`,
  in the router's state) to where the section is scrolled to; a section of its own page that the link says how to
  scroll to goes through the router too, resolved against the page it is on — read as an address alone, `#plans` was
  the home's. A link that says nothing is left to the browser, as before.

## MCP

- **Keyframes are written by their own operations**: they were raw CSS in `customCss`, unchecked — a typo in a frame
  animated nothing, and a renamed one stopped every class that played it, with nothing said. `upsertKeyframes { name,
  frames }` declares one or replaces it whole, checked as authoring checks one (its name, its offsets, every property
  in the style vocabulary), and `deleteKeyframes { name }` removes it; both are the draft's, refused on a branch. They
  read back as `keyframes` in `plitzi://settings/{env}`, apart from `customCss`, and `patchSettings` keeps them when it
  writes the space's CSS again; one written by hand in `customCss` under the name is replaced, and removed by name.
  The tool listing's budget is raised to 100.9k for them.

- **A binding's `styleSelector` puts the class it names**: not appended — what it is by default, to replace the class —
  it answered nothing, and the element was left with no class. It answers the class it names, or, naming none, the one
  the bound value says.

- **Twig reads a nested object to its own end**: `{{ {stage: {base: 'playing'}}|json_encode }}` ended at the inner
  object's `}}` and printed the rest as text, as did a string holding `}}`; an expression ends at the close outside its
  braces and quotes.

- **An ancestor rule's weight is said**: it weighs what its class does — beats that class's base, never another class
  the element wears — in the guide and the authoring skill: put it on the class that sets the property.

- **A CSS property outside the vocabulary says where it goes**: `contain`, `line-break` were refused as "Unknown CSS
  property", with nothing to write instead. The refusal says the vocabulary is what the style inspector edits and that
  standard CSS outside it goes in the space's `customCss`, under the class; a prefixed property whose standard one is
  in it (`-webkit-backface-visibility`) names that one. The guide and the authoring skill say the builder's canvas is
  hydrated in preview and Play only, so loops keyed on `[data-hydrated]` stand still while it is edited.

- **A sketch's layers and objects take an `anchor`** (`add`, `update`; `null` reads it off where it is again), and
  `updatePage { width }` answers how many followed the page, or that it was laid out again for its width.

- **A value of the wrong kind says what to write**: a style variable given a number, a scheme other than default, light
  and dark, a CSS value that is neither text nor a number, a schema variable given an object were answered "Invalid
  input" by the input's own check; each now says the shape it takes, before any operation runs.

- **A branch's change says when its lines are cut short**: `plitzi_branches` lists each change's first 12 lines
  (`lines`), and now `linesLeftOut` says how many more there are — in the Activity. The builder's branch graph ends the
  list with "…and N more, in Activity".

- **An agent looks again for what is new after Plitzi is updated**: the server's instructions and the guide
  (`plitzi://guide` § When Plitzi is updated) say to list tools and resources as a session starts, again when a tool,
  an operation or a resource the guide names is not there or the version changed (`serverInfo.version`,
  `server.version` in the primer), and to tell the person to reconnect when their client keeps an older list.
