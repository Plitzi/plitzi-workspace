---
'@plitzi/cli': patch
---

## Shared

- **Plitzi's icon is named by its drawing**: the tab of a space that names no icon points at
  `/_plitzi/favicon.svg?v=<fingerprint>` (`DEFAULT_FAVICON`), the fingerprint of the mark's own drawing
  (`PLITZI_MARK_VERSION`). A new mark is a new address: after the mark was drawn again, a CDN's edge and the browsers
  kept showing the old one for a day under the address it always had. `DEFAULT_FAVICON_PATH` is the address alone.

## SDK

- **A link to a section of the page on screen lands at once**, however it says to scroll (smooth, centred): with view
  transitions on it waited a second for a transition nothing ended, with server data it asked for the page again, and
  under maintenance or in a widget it went nowhere.

## Server

- **A header a response cannot carry is refused as it is saved**, naming the character (`“`, `❤`): kept, it answered
  500 to every request of that domain. A Content-Security-Policy source with a `;` or a `,` is refused too — it would
  write a directive of its own.
- **`https` turned off on a domain sends no HSTS**: the server's own header went out all the same. A stage takes a
  header back with `res.removeHeader(name)`, new on `SSRResponseHelpers` and `RawResponse` — a response of your own
  needs it, and so does what is handed to the OAuth routes (Express has it).
- **Listing `style-src`, or `default-src` alone, keeps the page's own styles** — its fonts, a tenant's colours, an
  element's `style`, a plugin's stylesheet: enforced, the page was drawn without them. `'none'` is refused for
  `style-src`, as it is for `script-src`.
- **`createOidcProvider` and `discoverOidc` take `outbound`**, for an issuer a customer writes: its requests keep to
  the public network, but for the origins named.
- **A malformed address (`//[`) is answered 400 by a functions runner and a space's runtime**, instead of stopping the
  process.

- **The icon under its fingerprint is kept for good** (`Cache-Control: public, max-age=31536000, immutable`); asked
  without it, or by an older one — a page cached from before — it is today's drawing, kept for a day as before.

- **`plitzi page` keeps serving after an address that does not decode** (`100%.png`): it answers 400 instead of ending
  the command.

## Authoring

- **A link's `href: '#plans'` is held to a section of its page**, as `hash` already was (`anchor-missing`,
  `anchor-invalid`): such a link went nowhere and nothing said so. A space with one says it in its problems and is not
  published until the section has that `anchor`; what a page draws out of sight (a plugin, raw markup, data) is never
  refused.
- **A style variable's name may start with a digit** (`2xl`, `3xl`): every place that takes one now reads the same rule
  and suggests a name it accepts. The MCP deletes a token kept under a name it would refuse.
- **`tw()` in Tailwind v3 draws the reset's border colour per breakpoint**: a colour at one width left the others the
  text's, and a wider border on hover went grey over the element's own colour.
- **`@keyframes` inside a CSS comment are no animation**, and a comment between frames no longer keeps one from the
  motion editor.

## Agents (MCP guide, skills)

- **An agent reads what its task needs, not everything at once.** The first read (`plitzi://primer/{env}`) names the
  element types, flow steps and transformers there are instead of carrying their catalogues, and each is read alone:
  - `plitzi://guide/<topic>` is one topic of the guide (`styling`, `bindings`, `connectors`…); `plitzi://guide`, which
    was the whole 118 KB, is its start and the list of topics;
  - `plitzi://types/<type>` is one element type;
  - `plitzi_read` opens `plitzi://explain/<name>` too, beside the resource it already was.
- **The MCP server hands its guide as skills** (the MCP Skills extension): `edit-space`, `style-space`, `connect-data`,
  `automate-space`, `work-with-people` and `render-widget`, loaded by a client that supports them when the task comes up,
  with nothing to install. They are the guide's own topics, which stay for every other client.
- **It speaks MCP `2026-07-28`** beside the 2025 revisions, on the MCP SDK's second version (`@modelcontextprotocol/server`
  in place of `@modelcontextprotocol/sdk`). `serveMcp` takes a function that makes the server, called once the request is
  known to need one, instead of a server already made. `tools/list` names shared shapes under `$defs`, not `definitions`.
- **Nothing an agent is told on connecting is cut off**: Claude Code keeps 4,096 characters of the instructions and of
  each tool's description, and ours ran past — how to patch a widget, and to list the tools again after an update,
  reached nobody.
- **`plitzi_search` with `include: "detail"` says each class's CSS once**, under `resolvedStyles` (and `globalStyles`)
  beside the hits, instead of inside each hit's `detail`. An element read keeps its own `resolvedStyle`.
- **A page's summary says `default` and `enabled` only when they say something** (`default: true`, `enabled: false`).
- **What agents are taught caught up with the last releases**:
  - a link to a section of the page shown is `aria-current="location"` while that section is read;
  - a batch is refused for what it breaks anywhere, and every element it writes is checked, a tree's children however
    deep;
  - `styleSelector` and `styleVariant` bindings land only at their own targets;
  - standard CSS the style inspector does not edit goes in `customCss`, under the class;
  - a schema variable holds what its type does (`5`, never `"5"`, for `number`);
  - a picture no class gives a width is drawn 140px wide (`image-default-width`);
  - a Markdown picture names what it shows (`![…]`);
  - suggestions are the agent's call: take one that tidies, ask before one that reshapes.
- **A grant may write the design and not the code**: `SSRGrant.codeRefusal` says why, and a batch with a function, an
  action or a connector in it is refused whole, before anything is saved (`CODE_NOT_ALLOWED`).
- **Authoring codes**: `first-image-not-prioritized` and `images-not-lazy` say they look in the block a page opens
  with; `repeated-shape` says the same sections on mostly the same pages come as one suggestion.

## CLI

- **A new browser-rendered project (`plitzi create --mode client`) passes its own `plitzi verify`**: its `src/main.ts` did
  not typecheck, the dev tools' two stylesheets and the first page's mark answered 404, and its page for an address
  nothing answers was asked a 404 no Vite server sends. In a project made before: type the plugin modules with
  `PluginComponent` (now exported by `@plitzi/plitzi-sdk`), and hand `render` `sdkDevToolsStylePath` and
  `sdkIconsStylePath`, each a `?url` import of the SDK's sheet — `plitzi upgrade` shows the entry point as it is now.

## Builder

- **An edit is saved on the element it was made on**: typed and followed at once by a click on another element, it was
  written over that one. Only what was changed is saved, so what somebody else changed of the element stays.
- **A page or a folder somebody else adds is put in place, never added again**: two builders open on one space added
  folders to each other without end.
- **A change the server refuses is taken out alone**, and every later one stays: the whole canvas went back to before it.
  Writes go one at a time, in order, and leaving the page warns while one is on its way.
- **What others changed while the connection was down is read once it is back**, before an undo or a save writes over it.
- **The branch and the environment stay in the address** from page to page: a reload or Back opened the draft, and
  edits meant for a branch were made there. Back between two pages no longer reads the space again.
- **A second space opened without a reload shows its own documents**, not the first's.
- **Following an agent goes on across pages**; it stopped at the first one the agent changed.
- **The custom CSS editor shows what changes under it** (an undo, somebody else, the Keyframes panel) and keeps what is
  being written.
- **A binding turned off stays off when it is edited**, and opening another shows that one's values.
- **Style variables take any name the space does** (`2xl`, `ink`), and one already kept opens and saves whatever its name.
  Its category is no longer offered to change: it saved nothing.
- **A snippet dropped can be undone whole**: its elements, then its classes.
- **A panel whose read fails says so** instead of loading for ever; a branch that could not be removed says why. Enter
  makes the branch its form names.
- The motion summary names the header's motion button as what holds the motion still, not a pause glyph.
- **The header's buttons are 28 px squares**, not 16 px icons: easier to press, lit under the pointer, reached by a
  keyboard (the element outlines and the page's name were not). The motion's is a film strip — the agent's wand was
  drawn twice — and Activity is opened from the right rail alone, where it already was.
- **The page bar's controls are buttons too** — the space's theme, every page at once, the page's settings — which a
  keyboard did not reach. Its cog says "Page settings", what it opens, not "Domain settings"; the house is drawn on the
  home page alone, where it stood on every page.
- **A toast follows the theme and covers no control**: under the header and beside the right rail, where it hid Publish.
  Needs the plitzi-ui release that draws it with the UI's tokens.
- **The element's tabs show their whole names** (Style, Settings, Bindings, Motion, Interactions): half a pixel short,
  every one was cut.
- **Unchecked boxes are seen**: the map's legend, Publish, a branch's comparison and sharing a comment drew none.
- **The Pages panel opens on one row** — find a page, new folder, new layout, new page — and the State Manager gives its
  room to the names of the keys; what its signs mean is on each column's heading.
- Labels are in sentence case throughout ("Set as home page", "Line height"), and no words are smaller than 11 px.
