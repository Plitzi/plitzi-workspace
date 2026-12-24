---
'@plitzi/cli': patch
---

## Shared

- **A page never sends a visitor round in a circle**: two pages for members that named each other as where a guest goes, or one that named itself, were followed until the browser gave up. `matchRoutePath` answers `accessDenied` there.
- **A folder can go inside one made after it**: `validateSchema` looked for its parent among the folders before it and refused the move. Folders inside each other in a circle are a problem of their own (`FOLDER_CYCLE`).
- **A space's settings are held to what reads each** (`settingProblems`): a text saved as the settings themselves, or a
  list where a text goes, is found wherever a space is checked.
- **`SpaceBranchMerge` takes no `choices`**, nor does the `merge` of `authoring.branches`: an update settles a branch's
  conflicts, and `BranchComparison.approved` is false while it has any.
- **An action keeps its own name when its trigger is titled with its id**, as an agent writes one: runs and lists said
  "start".
- **Plitzi's icon is named by its drawing**: the tab of a space that names no icon points at
  `/_plitzi/favicon.svg?v=<fingerprint>` (`DEFAULT_FAVICON`), the fingerprint of the mark's own drawing
  (`PLITZI_MARK_VERSION`). A new mark is a new address: after the mark was drawn again, a CDN's edge and the browsers
  kept showing the old one for a day under the address it always had. `DEFAULT_FAVICON_PATH` is the address alone.

- **A change made to a document as it is now**: `stepSchema`, `schemaClashes`, `readEntries` and `mergeValue`
  (`@plitzi/sdk-shared/history`), `stepStyle` and `styleClashes` (`@plitzi/sdk-style`). They do what a change did, part
  by part, to a document others went on changing, and tell which parts somebody else changed since. `SpaceUpdateSchema`
  and `StyleUpdate` take those `entries` in place of the whole document: a GraphQL server of your own reads them with
  `readEntries`.
- **Two versions of a document made from one are joined**: `joinSchema` (`@plitzi/sdk-shared/history`) and `joinStyle`
  (`@plitzi/sdk-style`) take the version both started from and the two, keep what each did, and ask which stays of what
  both changed. The tree they give is always whole. `BranchConflict` says what each side left (`inDraft`, `parts`,
  `draftBy`), and `BranchComparison` what would need fixing once joined (`breaks`).
- **A GraphQL server of your own has to follow**: `SpaceUpdateElement`, `SpaceUpdateElements` and `SpaceUpdatePage` take
  `before`, the element as it was, so that only what was changed is saved. `SPACE_BRANCH_CLOSED` carries `createdAt`,
  `STYLE_UPDATED` the fonts, and `SPACE_ROLLED_BACK` is new. An added element whose name is taken is refused with the code
  `NAME_TAKEN`, which the builder answers by giving it another.
- **A single CSS value somebody else sets arrives live**: the event was held to a whole class and dropped.
- **An element moves from where it is now**, not from where whoever moves it last saw it: moved by two people, it was left
  in two places.
- **A cookie that does not decode is skipped**: one another site of the same domain wrote (`100%`) answered every page
  and sign-in with an error. `cookieFromHeader` reads one, the first of two with a name.
- **A page whose address has accents, spaces or an emoji opens**: the browser asks for it encoded, and it matched no page.
- **What a change did is said in words**: “Changed sub type of heading”, not the property's name in code.
- **`AssetPickerContext`** (`@plitzi/sdk-shared/builder/contexts`): what an element's settings ask the space's files
  through. A plugin's settings may use it for any address of an image or a video.
- **An export says which files it could not read** (`filesUnread`) instead of leaving them out in silence, and `plitzi
create --from` repeats it.

- **A style is written only by names that are its own**: `StyleMap` refuses a width, a category, a class or a variable
  called what every object already has (`__proto__`, `constructor`) and a value that is no variable's. One such name,
  written through, stayed in the server's memory and broke every request after it until a restart: **if you run your own
  server, update**. `isStyleVariableValue` tells a value.
- **An element sent without its definition or its attributes is refused**, and `validateSchema` says it instead of
  failing on it.
- **A page address too long to be one matches nothing**: at some thousands of letters it failed for every page of the
  space.

## SDK

- **An image nobody gave a picture draws nothing to a visitor**: it keeps its room, without the builder's grey box. One
  whose picture failed still shows it.
- **What a tenant has not set is empty on its pages**: `{{ tenant.brand.logo }}` in an image drew an address with the
  braces in it. In the builder, with no tenant tried, a template still says what it will read.
- **A link to a section of the page on screen lands at once**, however it says to scroll (smooth, centred): with view
  transitions on it waited a second for a transition nothing ended, with server data it asked for the page again, and
  under maintenance or in a widget it went nowhere.
- **A page left open for days stays live**: its realtime channel closed for good on a server that answered 5xx — every
  release of it — and never noticed a connection lost while the computer slept or the network changed. It asks again in
  each, and opens a stream anew that has gone silent. `refreshSeconds` asks at once when a page is shown again behind its
  time, instead of a whole interval later.
- **A date told as an age by a binding (`dateConverter` with `asAge`) reads the page's clock**, as `|ago` does: the
  server and the browser say the same, and it moves on each minute while the page is open. It read each machine's own
  time, so a page drawn as the minute turned was thrown away and drawn again in the browser.
- **A field that takes the focus as it is shown takes it every time**: in a panel that hides with a transition, opened
  again as that transition ended, the browser refused it without a word and what was typed went to the page behind. A
  modal and a dialog ask for it the same way.
- **A notification's styles come with the SDK's stylesheet** instead of being written into the page as the first one is
  shown.

- **An open dropdown keeps the page's text**: its menu is drawn at the root of the space, above everything, and took the
  browser's font there — a menu in Times on a page in another. It has the font, size and colour of where it is written.

- **Removed, as nothing used them**: from `@plitzi/sdk-shared` `hexToRGB`, `isRefusalCode`, `isStyleCondition`,
  `isConsentCategory`, `SKETCH_EVENTS`, `getCacheStats` and the `SpaceCloneElement` operation with its event (a clone is
  an added element); from `@plitzi/sdk-schema` `assertSchemaValid` and `isSchemaValid` (`validateSchema` answers both);
  from `@plitzi/sdk-style` `selectorToString` and `cssToSelectors`; from `@plitzi/sdk-authoring` `getTransformer` and
  `suggestTransformer`; `emitWithResponse` of the event bridge.
- **The notice of a site past its plan names no period**: it said “monthly”, and Free's allowance is a day's.
- **A notification's words stay clear of its close button**: a long one ran under it on a phone. A space's own
  `notifications.padding` still holds, so leave some 30px on its right.
- **A form says it was sent only when the server says so**: a page put in between (a hotel's Wi-Fi, a proxy) answers 200
  to everything, and the visitor read "sent" with nothing kept. The call is now kept for later, as with no server.
- **What is typed in a form a flow sends never goes in the address**: sent by the browser before the page's code was
  there, an email ended in the history and in the servers' logs.
- **A tab named with what does not decode** (`#100%`) no longer breaks its page.
- **Your classes always win over Plitzi's own styles for its elements**: a rule of the SDK's could beat a class of the
  space's by being more specific.
- **An element with nothing in it is drawn at a size one can see and press** while editing, and takes none on the page.

## Server

- **A refresh of server data is held back when the page would be**: where `metering` answers `unavailable`, `/_rsc` answers
  503 with its words, uncached, and resolves nothing. A page left open went on spending what its site had no more of.
- **Without Redis, what needs it is answered 503**, as passing, instead of a 500 (`redisClientOf`).
- **A MySQL that hangs is answered 503 too**: Prisma's MariaDB adapter keeps why under an error with no code of its own,
  and `failureOf` reads it there.
- **What fails is answered on purpose** — `failureOf` (`@plitzi/sdk-kernel/http`), the one reading of whatever was
  thrown: a refusal in its own words, a store out of reach as a 503 that says to try again (`Retry-After`), a value no
  column takes as a 400, and a defect as a 500 that carries only a `reference`, the same one its log line has. The
  dispatcher, `/auth`, single sign-on, OAuth, `/_rsc`, `/_plitzi/space.json` and webhooks answer through it.
- **An account's id that is none answers 404** in the accounts' administration, and a negative page of them the first.
- An adapter's own refusal keeps its words when its error carries a `status` under 500 or an `extensions.code`; the words
  of any other error go to your log alone.
- **A page with no title of its own is called by its name and the site's** — `Menu — Café Lumen`, the home by the
  site's alone (`settings.siteName`) — in the tab, in a search result and in a shared link, on the server and after
  every move in the browser. It said “Plitzi App”, which is left for a space that names neither. A deployment's
  `templateProps.title` still goes first.
- **Each tag of a page's head is there once**: the browser added its own beside the ones the server had written — the
  title and picture of a shared link, the description, the icon — and the first page's stayed as the visitor moved on. It
  writes over them now, those marked `data-plitzi-head`, and a page with its SEO off keeps the site's name, icon and
  picture too. A template of your own marks the tags it writes from `head` and `structuredData` the same way, or they
  are repeated as before.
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
- **A step's param written as an object has its templates resolved**, each value of its own type, as the browser's flows
  do: `flow.output` with `values: { total: '{{ step.total }}' }` answered the template itself. `resolveStepParam`
  takes any value.
- **A trigger's `input` kept as an object is refused**: it read as no fields at all, and what a visitor sent was dropped
  without a word. It is JSON text.
- **A visitor's malformed cookie is not an error**: the page is answered without it.
- **A function that waits for what never comes is ended** by the clock of its own code, saying so, instead of holding its
  runner's place until the request's limit.
- **`/_action` with an `actionId` that is no text is refused (422)**, where it answered 500.
- **A picture of a space's 404 page is not read as a page that failed**: looked at by name, it answers 200. Its visitors
  still get a 404.

- **`/revoke` answers a token that is no text as it does any other**: it was a 500. Every field the OAuth routes read is
  text or was not sent.

## Authoring

- **`redirect-loop`** refuses pages that send a visitor they are not for to each other, or to themselves.
- **`setting-value`** refuses a setting written as another thing than what reads it takes, and **`setting-unknown`** warns
  of one nothing reads.
- **A field a connector does not have is said** (`connector-field-unknown`): a read of `item.values.prices` is held to the
  `fields` its manifest declares, with the nearest one — in the builder's Space check, for an agent and with
  `connectorFields` in code. A connector that declares none is held to nothing.
- **An attribute written beside `attributes` is told where it goes**: `subType` on a heading was answered with "did you
  mean `type`?".
- **A sketch's page converts as a page of the space should be**: its largest heading is its `h1`, a row or a grid that
  does not fit a phone stacks there, the empty board under it is no padding, and no id is one the space already has.
- **A page fed by a connector says when it reads what its provider does not publish** (`connector-answer-path`): a
  connector gives `records` — each `{ id, values }` — or `record`, never the service's own shape. Bound to that, the page
  was drawn empty and nothing said why.
- **An element's own field written among its `attributes` is told where it goes**: `runtime: 'server'` beside them.
- **An action made in the builder or by an agent comes out as code**: `defineAction`'s steps and ways in take a `title`,
  and the answer is read whatever its step is called. Each such action used to stay JSON in a project.
- **An element written by its type alone is called as the builder calls it** — "Heading", not "heading" — so a space
  taken out as a project no longer names every element an agent wrote.
- **A step reading an earlier one without its name is refused** (`template-step-unnamed`): `{{ values.email }}` after a
  submit is empty, so the form posted blanks. The refusal says the name to write: `{{ sent.values.email }}`.
- **A flow that says it worked without asking is warned of** (`action-outcome-unread`): a flow goes on after a step that
  failed, so a notice or a redirect after `runServerAction` told visitors "Booked" over a refused booking.
- **A link's `href: '#plans'` is held to a section of its page**, as `hash` already was (`anchor-missing`,
  `anchor-invalid`): such a link went nowhere and nothing said so. A space with one says it in its problems and is not
  published until the section has that `anchor`; what a page draws out of sight (a plugin, raw markup, data) is never
  refused.
- **Every problem somebody can meet without writing code is said in plain words too** (`plain: { title, text }` on what
  `spaceIssues` answers): what a visitor meets and what to do, before the code and what to write instead.
- **An empty page is not asked for its `main`** (`page-without-main`): there is nothing in it yet.
- **A style variable's name may start with a digit** (`2xl`, `3xl`): every place that takes one now reads the same rule
  and suggests a name it accepts. The MCP deletes a token kept under a name it would refuse.
- **`tw()` in Tailwind v3 draws the reset's border colour per breakpoint**: a colour at one width left the others the
  text's, and a wider border on hover went grey over the element's own colour.
- **`@keyframes` inside a CSS comment are no animation**, and a comment between frames no longer keeps one from the
  motion editor.

- **An action's answer can be written as the object it is**: `output: { total: '{{ rate.total }}', note: 'For
{{ input.name }}' }`, each value that is one token with its type and none able to break the JSON. An action read back
  into code (`plitzi create --from`) comes out that way when it means exactly the same, and as its template when not.

- **`authorSnippet` for a space already there**: `readInPlace` leaves what the snippet names to the reading of the space
  it goes into, and `declaredSources` are that space's elements its bindings may name.
- **An anchor that is no text is an `anchor-invalid` error**, where the check of the whole space ended there.
- **An issue says it can be fixed only when `fixSpace` settles it**: some were offered a fix that changed nothing.

## Agents (MCP guide, skills)

- **What a space holds is never read as empty because it could not be read**: with the database away an agent was told there were no connectors, actions or functions, and could write them again over the ones there. A token nobody could look up is a failure too, not a connection without a space.
- **A tool that fails says so in words an agent can act on**: a store away as passing, a defect by a reference to give the
  person — never the words of the code. `plitzi_render` names the field an operation lacks.
- **A name no element has is said to be missing, whatever it is**: reading an element called `constructor` or
  `__proto__` failed the whole read with JavaScript's own error.
- **`addSpec` writes what leans on the space**: its tree was read apart from it, so a `channel` of a topic the space
  declares, an element behind one of its flags, a binding to data it is put inside of and a step run against an element
  already there were all refused as unknown. They are held to the space with the tree in it, and refused only when it
  has none.
- **The guide and the skill say who a channel counts**: only pages that announce themselves (`presence`) are `members`.
- **An operation given a field by another name is told which one it has**: `name` on a page is its `label`.
- **`addSpec` keeps each element's own `css`**: only the classes it declared were saved, and every rule written on an
  element was dropped with nothing said. A page an agent wrote that way was drawn unstyled; written again with
  `replaces`, it is styled.
- **`plitzi_sketch` answers the id of the sketch it makes**, and a new layer may say only how it places what it holds
  (`arrangement: { mode: 'row', gap: 24 }`). The guide gives its shape.
- **The guide shows a tenant's roles and sign-up as they are written**, and a wrong role is answered with an example of
  that setting, not of `visitorRoles`.
- **`plitzi_search` finds an element by its name**, and a page by its own: the one of exactly that name first. It looked
  in labels, types and attributes only, so the name an element is written by found nothing.
- **An agent reads the server tasks it needs** — `plitzi://actions/{env}/tasks/kv` a namespace's, `/kv.set` one — rather
  than all of them (30 KB), and `flows` of the wrong shape are refused with the right one, where the answer was
  `steps is not iterable` (`flow-shape`).
- **A warning an agent's batch brings is no longer called pre-existing**, nor said twice: every warning about a space's
  structure — a form the browser would submit itself — read as somebody else's.
- **A step written by hand need not name its module**: `{ type: 'globalCallback', action: 'addNotification' }` runs on
  the one that registers it, as the step builders write it.
- **`plitzi_apply`'s `look` shows the page the batch changes** (the first of several, a new one included) when no
  `pageRef` says which. It showed the home, whatever the batch wrote.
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
- **A space tells its agents how its people work**: notes every agent reads as it starts, and skills, each one task done
  their way, read when that task comes up. An agent gets them in the primer (`spaceInstructions`), as skills named
  `space-<name>`, and at `plitzi://instructions`. They grant nothing, and an agent never writes them over the MCP. The
  format is `@plitzi/sdk-shared/instructions`; a deployment hands them over with `authoring.instructions`.
- **An agent writes what a page says to search engines and in a shared link**: `upsertPage` takes `seoTitle`,
  `seoDescription`, `robots`, `seoImage`, `seoImageAlt`, `seoType` and `structuredData`, as a project's page does, and a
  page read says them back. The guide said they were `upsertPage`'s, and it had none of them.
- **A tool refuses a field it does not have**, naming the ones it takes, as an operation already did:
  `plitzi_look { page: "menu" }` showed the home as if that were the answer.
- **A layout or a component is read at the address its list suggests** (`plitzi://schema/{env}/layouts/<ref>`), and a
  space's skill goes by one name, `space-<name>`, wherever an agent finds it.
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
- **What a server action's trigger takes is said where an agent looks** — the operation's own description and the guide:
  `access`, `input` with its fields, `cron`, `signatureCredential`. `input` may be sent as the object it is.
- **An action is refused problem by problem**, each with where it is and what it takes instead; they came as one sentence
  with neither.
- **A batch refused twice is run again when it is sent again**: it was held for ten minutes after the person had put right
  what refused it, on the very plan it had asked for. Refused a third time it says `repeated` with its reasons, and what
  the platform itself did not answer is not counted.
- **An agent's write keeps what people saved while it worked**: an adapter's `schema.save` and `style.save` are given the
  document as the agent read it (`read`), to bring only what the agent did to the document as it is now. The whole
  document it wrote was saved over theirs.
- **`plitzi_branches` says what each side of a conflict left**, who did on the draft, and what would need fixing once the
  branch is joined. A conflict's key goes with what it is about: it is asked again when either side changes.
- **Less is read before the first change**: the tasks an action may use are a list of names, each one's params a read
  away (30 KB before), without those the plan leaves out; an issue says how it is fixed once, not on every element.
- **The guide says who sees what is written** (a space's own address shows the draft at once) and that a form has to
  send what it takes somewhere that lasts.
- **`plitzi_test` says when nothing ran, and why**: an empty run read as a pass.
- **`patchElement` takes a class's variants away** with `null`.

## CLI

- **A project carries what its space tells agents**: `create --from` and `space pull` write `SPACE.md` and the space's
  skills (`.claude/skills/space-<name>/`), and `space push` sends them, alone with `space push instructions`. Somebody's
  change in the builder is never replaced unseen. `NOTES.md` stays the project's own. In a project made before,
  `plitzi upgrade` brings the `CLAUDE.md` and `AGENTS.md` that read them.
- **`plitzi plugin upload` takes any bucket of the space's CDNs**: they are all public now, so there is no private one to
  refuse. An older CLI finds none on Plitzi: upgrade it.
- **A new browser-rendered project (`plitzi create --mode client`) passes its own `plitzi verify`**: its `src/main.ts` did
  not typecheck, the dev tools' two stylesheets and the first page's mark answered 404, and its page for an address
  nothing answers was asked a 404 no Vite server sends. In a project made before: type the plugin modules with
  `PluginComponent` (now exported by `@plitzi/plitzi-sdk`), and hand `render` `sdkDevToolsStylePath` and
  `sdkIconsStylePath`, each a `?url` import of the SDK's sheet — `plitzi upgrade` shows the entry point as it is now.
- **`space pull` that meets the same file changed on both sides says how to go on**: commit yours, take the space’s copy
  with `--force`, and put back what you want of yours from git. It said to pull first, which is what was refused.
- **`space push` sends nothing unless its space can be sent**: the space, its actions and its connectors are read before
  anything goes up. Its functions had already been pushed when it said that nothing was.
- **An error in a project's file is said at its line**, `src/actions/` included, and one of the CLI's own no longer
  prints the source around it.

## Builder

- **Escape keeps the words typed on the canvas**: it threw them away with nothing asked. The first press ends the
  editing, the second lets go of the element.
- **The words inside an instance of a component are not typed over on the page**: they were shown changed and never saved.
  They are edited in the component, or by the props it declares.
- **A folder is not offered the folders inside it as its parent**: choosing one made a circle, refused on saving.
- **A site whose page views are used up says it is paused**, until when, and that nobody is charged for it.
- **The zoom list is eight steps, from 25%**, where it was twenty-six from 50%.
- **A variable's token is copied with a button**, reached by keyboard. `plitzi-ui` 1.6.56.
- **The top bar fits every width**: between 1,280 and 1,600 px the View menu was cut in half.
- **Losing access to a space closes it, saying so**: whoever was removed went on editing what no longer saved.
- **An edit waits while Plitzi cannot answer** — its database restarting, an update going out — for as long as it takes:
  after a few tries it was taken off the canvas.
- **A branch in conflict with the draft is neither reviewed, approved nor merged**, as in git: its card offers
  `Update the branch` alone, once you choose what to keep. Settling a conflict withdraws the review it had, approved or
  not: nobody approved what was chosen.
- **Tools says you are in a sketch** instead of "Nothing selected" beside the sketch's own inspector.
- **Adding a sketch's page to the space asks one thing first**: what it becomes — a new page, a component, or the page it
  came from, updated — with one button, always in sight. What to include is folded under how it is set.
- **A sketch opens with its page clear of the tools**: it was centred under the toolbar and the rail, which covered its
  first words. The inspector's tabs are no longer squashed when what it shows is taller than it.
- **A tenant is added with the roles your space has**: its owner was always invited as `owner`, and refused where the
  space calls that role something else. The address is written from the name, and the filters come with the first tenant.
- **A list with no rows on the canvas still shows the one they are all drawn from**, each text named by the field that
  fills it (`{title}`): a list the page server fills was an empty box in the builder, with nothing in it to pick or style.
- **A new page starts as a copy of one you have**: _New page_ asks what to start from — a blank page, or a copy of any
  of the space's, with its sections, look and data. Its title and description for search are left to be written, and
  everybody with the space open sees it at once.
- **Tests somebody else saves are read at once**: the list is stored whole, so one saved from an old list dropped theirs.
- **The header says _Save version_** at every width it has room for, and is the icon with that name below.
- **A list's items are written in its settings**: a menu's dishes, a team's people — each one opened, changed, added,
  copied, put in order or removed there, with the fields its row shows. They were in the space and nowhere in the
  builder. An element whose words come from data says which, and one inside a row leads to the items.
- **The repeated rows of a list look as they do on the page**: from the second on they were faded, bold and labelled
  “List Item - 2” over their own words.
- **The words of a button or a link are edited on the canvas**, with a double click, as a text's are. Words that come from
  data no longer open to be typed over: what was typed there was never shown.
- **_Publish_ says a site is live already** at its Plitzi address while it has no domain of its own.
- **_Page settings_ opens the page's settings**, whichever tab was open last, and **Variables** opens on the colours and
  sizes of a site that has no variables of its own instead of on an empty list. A space with no storage for its images
  says what to connect, and that an image takes any picture's address until then.
- **The Style tab reads as one list, at any width of its panel**: every property is a row, its name on the left and its
  control on the right, all starting where the search box and the titles do and all as tall. A narrow panel puts the two
  sizes of a row one under the other; a wider one shows more properties and not longer fields: rows of one value go in
  two columns first, rows of two later, and only what uses the whole line takes it — the four _Offsets_, the four corners,
  lists and long texts. _Row gap_ and _Column gap_ are one row, _Gap_. No number is hidden and nothing runs past the margin. Choices are
  one bar of buttons a keyboard and a screen reader can use, with the chosen one filled, and reversing a direction or a
  wrap is a button beside it. _Others_ is read in parts: interaction, outline, scroll, form controls, table and SVG. What
  adds a shadow, a transition or a layer opens the same rows.
- **The Style tab rests the eye on what you set**: a default is drawn back, and what somebody set stands out by its name
  and its value. A field is a quiet fill whose edge shows under the pointer, the accent's colour is kept for a choice
  somebody made, and a small dot after a name says where its value comes from: this selector, a token, data or another
  selector. A name that has a value of its own is a button a keyboard reaches, and pressing it takes the value away.
- **One corner for everything in a panel**: the tabs, the class box, the search, every field, list row and card of the
  Style tab share the fields' radius.
- **_Find a property_ stays at hand**: it no longer scrolls away with the categories, marks the rows it found in
  each one it opens, and a button clears it.
- **The Style tab shows and keeps what it should**: _Align baseline_ and _Bottom right_ were never drawn as chosen,
  setting a border on the four sides gave the top one the right one's style, width or colour, and a grid's areas could
  not be typed. Letter spacing, word spacing, indent and offsets take values under zero, a size takes `fit-content` and
  its like, a line height a bare number, an opacity a percentage, and _Origin_, _Perspective_, _Clip path_ and _Will
  change_ show what they are when nothing is set.
- **Every side panel keeps the same margins**: what it holds starts where its title does, as far from one side as from
  the other, with the same room between its controls, and its lines and rows run from edge to edge. Each panel had an
  inset of its own, which showed as soon as several were open one on the next.
- **Dragging the line between two open panels resizes those two**, and no third one. A panel opened beside others gets
  room to be read, and closing the last one leaves no gap under the rest.
- **A colour or a size is never lost by passing through its field**: leaving a colour untouched wrote white over a
  `light-dark()`, `currentColor` or `auto`, and a size made with `calc()` or `clamp()` showed empty.
- **A page's _Search & sharing_ shows the title it will have while none is written**, in the field, the section's header
  and the previews. A new page came with “Title” and “Description” written in, and published them the moment SEO was
  turned on.
- **Server → Skills teaches agents how you work**: skills, each how one task is done, and general instructions, which
  agents read whatever they are asked. A skill is written in plain words — when to use it, the goal, the steps, the
  rules, an example and what to check at the end, which is what an agent follows best. Start from scratch, with every
  part shaped and what to say in brackets, from one of eight templates, or import a `SKILL.md`: one of another shape is
  kept as it is. The list says which parts each skill has, and stays beside the one open. The Agent panel leads to it.
- **A field of a skill with something still in brackets is marked where it is written**, and says which words to change.
  The templates say what each thing is on the page and what to write when nobody said it.
- **A file the space's own functions serve (`/fn/…`) shows on the canvas**: pictures, videos, avatars and backgrounds were
  asked of the builder's host, which has none of them.
- **Plitzi keeps a space's server code**: its functions, runtime, data, sources and kept deploys no longer need a private
  bucket of yours. **Server → Storage** says how much of the plan they take and on what, warns before it is full, and
  removes one thing, several or all that may go — old versions, what nothing loads any more, the draft's own functions,
  data and runtime —, saying first what that frees and what stops working. What is in use says what uses it, and leads
  there.
- **Pressing the open entry of Server or Settings again goes back to its list** from a form, as Back does.
- **The Agent panel numbers its steps right**: the Claude app is another way of connecting, not a third step; what is done
  inside a step goes by letter, and the space's name stands out wherever it is said.
- **A CDN's buckets have no visibility to choose**: they serve the space's images, videos, files and plugins.
- **An edit is saved on the element it was made on**: typed and followed at once by a click on another element, it was
  written over that one. Only what was changed is saved, so what somebody else changed of the element stays.
- **A page or a folder somebody else adds is put in place, never added again**: two builders open on one space added
  folders to each other without end.
- **A change the server refuses is taken out alone**, and every later one stays: the whole canvas went back to before it.
  Writes go one at a time, in order, and leaving the page warns while one is on its way.
- **What others changed while the connection was down is read once it is back**, before an undo or a save writes over it.
- **Undo works with other people on the space**: it was emptied, without a word, as soon as anybody else changed
  something. Undo and redo now take back and forth only what you did, on the space as it is now, and what the others did
  stays. Where someone changed the very same thing after you, that step is left alone and says so; the next undo goes on
  with the change before it.
- **What you have just done stays on the canvas while somebody else's change arrives**: an agent's edit could take the
  last words you typed off your screen, though they were saved.
- **Save version offers the environment of the last version**, rather than Development whatever the space had.
- **What you may not change is not typed over**: on a branch under review, or with a role that only reads, a text opened
  for typing and each word came back refused. It is only read there. A change the server refuses leaves the undo history
  too, and the notice is the reason alone, not the name of the call that failed.
- **A review goes on without opening the builder again**: Merge is offered the moment the approval arrives, and a branch
  asked again is asked of the same people.
- **People & roles speaks to people**: a role and its permission are written from your own words (`Socio VIP` is
  `Socio-VIP`), and it says so when nobody can sign in to the site yet, which leaves a role with nothing to do.
- **What changed since a version is all said**: the space's settings, its variables and its data count as changes of the
  draft — a new way to sign in read “Nothing changes”.
- **A page's access is said in plain words**: who can open it — anyone, only people who are signed in, or only people who
  are not, which read “Public” — and what everyone else sees. A permission no role gives is warned of as it is written, and taking a page's permissions away no longer stops the space from being published.
- **A name in any language makes a whole address**: `Menú del día` is `menu-del-dia`, where it was `men-del-da`; a page or
  a folder is named with up to 80 characters, not 20; and renaming a page keeps its address, so links to it go on working.
- **A feature flag is named in any words** (`Rebajas de enero` is written `rebajasDeEnero`, and said so as it is typed) and
  its form asks in plain ones: on for everyone, on for everyone else once it has rules, different for a percentage of
  visitors. A search that finds no flag says so, where it said there were none yet.
- **An element put under a feature flag that is off leaves the canvas at once**, and is back as it is taken out: it stayed
  drawn until the builder was opened again.
- **The top bar fits at 1440 px while an agent is followed**: the canvas's view menu was cut.
- **The inbox closes as every menu of the header does**: with Escape, or a press anywhere else, the canvas included.
- **A branch is named in your own words**: `Spring menu` is written `spring-menu` for you, where it was refused.
- **A list of the Style panel shows the value the property holds** when it is none of its own: a font given by a token read
  “Arial”, the first of the list, on every page of a template. It names the token and the family it gives, and Weight
  offers that family's.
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
- **Adding an element is a click**: one in the Elements panel goes into what is selected, or after it — Enter and Space
  too, where only dragging did it — and an empty page offers its first ones on the canvas. ⌘/Ctrl+D duplicates.
- **The rails say their panels' names**, every one in sight and in groups: what the space is built from, how it looks, the
  space seen whole, what proves and runs it. **Settings** stays at the foot however short the window is, and a mark says
  which panel needs a look. The right rail starts with **Tools**, the selected element's.
  Under 1440 px both rails are their icons alone, the names in their tooltips, and the canvas takes the room.
- The button for the mobile layout beside the canvas is drawn at the size of the others, and the dev tools' badge no
  longer covers the left rail's last button.
- A binding's kinds are named by what they change (**Visibility and variants**, where it said "InitialState"), Motion's names
  are whole, and a list's order sits beside its count.
- What a collaborator points at stays on its element as this canvas is resized or scrolled; it was left where the page
  had been.
- **What cannot be done is not offered**: an element says where it may go and what it holds before it is dropped, and one
  that cannot be moved, duplicated or deleted shows no button for it.
- **An issue reads as a sentence**: what a visitor would notice, and what to do. The code's name and the terms a developer
  looks for are under "For developers" (`plain`, on `spaceIssues`).
- **What removes something asks first and says what goes with it**, and every message was reread: grammar, one name for
  each thing, no jargon where a word does.
- **Help is in Plitzi's menu**, opening the docs the builder is given (`docsUrl`).
- **Desktop draws the page as a desktop**: at a real screen's width, scaled to fit, not at whatever the panels leave.
- **A new Link says "Link"** instead of being nothing to see or press.
- **The header's buttons are 28 px squares**, not 16 px icons: easier to press, lit under the pointer, reached by a
  keyboard (the element outlines and the page's name were not). The motion's is a film strip — the agent's wand was
  drawn twice — and Activity is opened from the right rail alone, where it already was.
- **The page bar's controls are buttons too** — the space's theme, every page at once, the page's settings — which a
  keyboard did not reach. Its cog says "Page settings", what it opens, not "Domain settings"; the house is drawn on the
  home page alone, where it stood on every page.
- **A toast follows the theme and covers no control**: under the header and beside the right rail, where it hid Publish.
- **The element's tabs show their whole names** (Style, Settings, Bindings, Motion, Interactions): half a pixel short,
  every one was cut.
- **Unchecked boxes are seen**: the map's legend, Publish, a branch's comparison and sharing a comment drew none.
- **The Pages panel opens on one row** — find a page, new folder, new layout, new page — and the State Manager gives its
  room to the names of the keys; what its signs mean is on each column's heading.
- **What you keep is a version, everywhere**: reviews, deliveries, tests, flags and the history called a "snapshot" what
  the header's button calls "Save version". The CLI's command and the API's names stay.
- Labels are in sentence case throughout ("Set as home page", "Line height"), and no words are smaller than 11 px.
- **Whoever edits only the content is offered only that**: no _Upgrade_, no keys that change the design, and the empty
  tools say what a selection is for. Opening the builder no longer asks the server what their role may not read.
- **A space deleted or taken offline says so** when its builder is opened. It said the session had ended, and signing in
  again ended in the same place.
- **An edit made with no connection is kept and sent once it is back**: one request that got no answer took the edit off
  the canvas. The header says _Not saved yet_ or _Offline_ meanwhile. A server in trouble is asked a few times, and an
  edit that is lost in the end says so.
- **Two people on one element keep both their changes**, each part by its own, and the canvas is checked against what was
  saved whenever two saves cross.
- **Two copies of one element made at the same moment both stay**: the second one was refused for its name and lost.
- **The page you are on renamed or removed by somebody else is said**: the first is followed to its new address, and the
  second leaves you on the home page saying so, instead of on the “not found” page, open to be edited. Whoever rolls the
  draft back is named to everybody on it.
- **A conflict of a branch shows both sides**: what the branch and the draft each left, and who changed the draft. The
  card also says what would need fixing once they are joined, before the merge.
- **A branch can take the name of one that was removed** without being hidden as closed.
- **What is refused because somebody else came first says so**: “somebody removed or renamed it”, where it said that the
  element was already added.
- **What is not saved is kept**: a function, data, or a skill half written stays through another section, somebody else's
  save and a refused one, and leaving the builder asks first — text still being typed on the canvas too. A file somebody
  else saved meanwhile is marked, with _Use theirs_ beside it.
- **A list that could not be read says so, with _Try again_**: Functions and Data offered their example instead, and
  saving it took the place of everything the space had.
- **A version holds what you just did**: saving or publishing one waits for the edits on their way, and says when they are
  not saved yet.
- **A save nobody answers is asked again** after 30 seconds, instead of holding every edit after it for good.
- **Live edits come back after the server closes the connection**, whatever its reason; the canvas went on alone.
- **A space that takes long to open says so and offers a reload**, where the window stayed blank; and a server's or a
  Wi-Fi's own error page no longer reads as "Your session has ended".
- **Undo takes back a gesture whole, and what you select, open and undo is where you expect it**: a class made as you
  style is part of the same step, a new element is scrolled to and selected, right-click selects what it opens the menu
  of, and leaving the preview gives back what was selected.
- **One question before something is lost, always the same**: what it is, what goes with it, and a button that says what
  it does. What disappears is _deleted_ and what is only detached is _removed_, with one icon. Putting an environment
  under maintenance asks first.
- **A dialog starts on its first field, with what it holds ready to be written over**: a new page's name can be typed at
  once. Tab stays inside, and closing it goes back to the button that opened it.
- **What can be pressed can be reached with the keyboard, and shows it**: rows, folders, steps of a flow, menus, choices
  and the tools of a page were only a mouse's.
- **A picture is chosen from the space's assets** where an image, a video, its cover or an avatar asks for its address.
- **The color picker follows the theme and starts with your space's colors**: choosing one keeps the variable, so the
  color moves when it does. `transparent` opens on a color one can see.
- **A flow reads as a sentence, _When this happens_ and _Do this_**: steps are added from one searchable menu, each says
  what it is missing, and a new flow is on and takes its name from what starts it.
- **Bindings say what they fill, from where, through what and only when**, each a row that opens to be changed.
- **The Style tab says which value an element inherits and from which width**, and which width what you write is for.
- **An element's settings speak plainly and in one size**: _Goes to_, _Opens in_, _Block the page behind while open_.
- **A click in the rail opens a panel in place of the one on its side; Shift-click opens it beside.** Five could pile up
  until none was usable.
- **Elements are found by what people call them**: _section_, _row_ or _box_ is a Container, _accordion_ a Disclosure.
- **The address over the canvas shows which page it is**: the host gives way first. The controls of the canvas are only
  there while there is a canvas.
- **Element outlines are one switch, in a grey seen on a dark page and on a light one.**
- **The style manager opens beside the panel it is opened from**, and a selection has one color everywhere.
- **Panels say what they are**: _Advanced style_ is _Custom CSS_, _State Manager_ is _State_, and the lock in Settings
  is _Design lock_. Google Fonts says where else a font comes from when a server has no key for them.
- **Words in a state's color read on light and on dark**, and nothing moves for whoever asked for less motion.
