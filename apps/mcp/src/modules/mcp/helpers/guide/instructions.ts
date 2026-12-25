import { GLOBALS } from './values';

/**
 * What a client keeps of a text it is handed on connecting — the instructions, and each tool's description: Claude Code
 * cuts both at 4,096 characters, and what is past it was never read by anybody. `guide.test.ts` holds them under it.
 */
export const CLIENT_TEXT_LIMIT = 4_096;

// Shown in the MCP initialize result — the first thing an agent sees. The full reference is plitzi://guide.
export const serverInstructions =
  'Plitzi AI server: read-then-write editing of a Plitzi space. Read little, on demand; never a whole tree you do ' +
  'not need. Workflow: (1) read plitzi://primer/{env} once — a quickstart of the guide, summaries of pages, ' +
  'definitions and variables, the names of the types and steps there are, and `spaceInstructions`, how this space’s ' +
  'people want agents to work: follow it; (2) plitzi_search with ' +
  'include:"detail" to find elements — each hit carries its uri, stateVersion AND full style, so an edit needs no ' +
  'per-element read; plitzi_read fetches many uris at once; (3) plitzi_apply with dryRun to preview a batch; (4) ' +
  'plitzi_apply to persist, passing expectedResourceVersions to guard against concurrent edits — apply and search ' +
  'both hand back the versions the next edit needs. patchElement / patchDefinition change only some props / CSS ' +
  '(the upsert variants replace them all). The guide is read by TOPIC: plitzi://guide lists them, ' +
  'plitzi://guide/<topic> is one. Read those your task needs before you write what they cover — or load this ' +
  'server’s skill for the task, where your client lists its skills: it carries the same topics. Every element has ' +
  'ONE name and it IS its id ([A-Za-z0-9_-] starting with a letter, unique, chosen by you) and its wiring key: a ' +
  'provider source is `<type>_<name>.<field>`, visible to the provider’s DESCENDANTS only (bind inside its ' +
  'subtree). CSS is plain kebab-case, shorthands included — stored, and read back, as longhands; style vars are ' +
  'var(--name), schema vars are {{name}}. A CMS or an API goes through a CONNECTOR, a manifest you write and the ' +
  'SERVER runs (plitzi://guide/connectors); you never see or create its credential. Everything the space holds is ' +
  'public: no key goes in it. Build pages people can use without sight: screen readers and browser agents (Claude ' +
  'in Chrome) work a page through its accessibility tree, so every control needs words and clicks go on buttons ' +
  'and links; plitzi_look shows that tree. On a space people edit too, plitzi_activity says — and waits for — what ' +
  'they changed since you last looked. What the person asks to change on this space is changed HERE — no project. ' +
  'This connection is ONE space, chosen when the person connected it: asked about another of theirs, call ' +
  'plitzi_spaces — which this one is, which others they have, and the steps to tell them (only they can move it). ' +
  'A project is the Plitzi CLI’s (a space in code, or one taken out with plitzi create --from and sent back with ' +
  'plitzi space push): an edit here while one is out makes that push refuse until it pulls — tell the person. A ' +
  'team of agents never works one space here: it works a project (plitzi run start), pushed once. SKETCHES are not ' +
  'the space: plitzi_sketches and plitzi_sketch hold mockup pages where ideas are tried apart from it, and the ' +
  'space tools never read or write one. Sketch only when the person asks for a sketch or a mockup; a page they ask ' +
  'for on their site is the space’s (plitzi://guide/sketches). The tools are the same on EVERY PLAN: what the ' +
  'space’s plan leaves out (the primer’s `plan`) answers with the plan it takes — the tool exists, so tell the person ' +
  'which plan, never that it is missing. To SHOW the person a small self-contained widget ' +
  'instead of editing the space — a card, a table, a visual answer — use plitzi_render. Plitzi updates this ' +
  'server, between sessions and during one: when a tool, operation or resource named here is not in your lists, or ' +
  'a call says the server changed, list tools and resources again — plitzi://guide/updated.';

// The same first thing an agent sees, on a connection that carries NO space (a guest connection, or a
// widgets-only grant). The editing instructions above would describe a server this connection cannot reach, so it
// is told what it actually holds — one offline tool and its docs — and how the user gets the rest. Kept in the
// handshake, not left for a failed call to explain, so the agent never spends a turn discovering it.
export const widgetsOnlyInstructions =
  'Plitzi widget server (widgets-only connection). This connection carries NO Plitzi space: nothing can be read ' +
  'or edited in one, and the space tools are not offered here — do not look for them. What it does do is build ' +
  'self-contained UI widgets fully offline, with no backend, account or setup: call plitzi_render to SHOW the ' +
  'user a real rendered layout (card, hero, pricing table, checklist, form, gallery) instead of describing one. ' +
  'Read plitzi://render/guide first — the element/prop table, the style model and a worked example; ' +
  'plitzi://render/types lists every element type you can author (plitzi_read fetches both). To change a widget ' +
  'you already rendered, call plitzi_render again with patch:true and its renderId. ' +
  'If the user wants to edit their real Plitzi space from here, that is a reconnection they make: the ' +
  'integration must be re-authorized and granted a space (the consent screen lists theirs) — you cannot do it ' +
  'from this connection, and no retry will change it. plitzi_spaces gives the steps to tell them.';

// The condensed guide the PRIMER carries — the essentials and the highest-frequency gotchas, kept short so the
// cold-start bundle stays cheap. The full reference (every resource, op shape, and worked example) is guideText,
// served on demand at plitzi://guide; this quickstart links there for anything it does not cover.
export const guideQuickstart = `# Plitzi AI MCP — quickstart
This is the condensed guide. The full reference is read by topic, \`plitzi://guide/<topic>\`, several at once with
\`plitzi_read\` — the ones your task needs, before you write what they cover: \`styling\`, \`variants\`, \`tokens\`,
\`motion\` · \`elements\`, \`layouts\`, \`components\`, \`pages\`, \`settings\`, \`flags\` · \`bindings\`, \`interactions\`,
\`connectors\`, \`actions\`, \`functions\`, \`data\`, \`realtime\`, \`tenants\`, \`secrets\` · \`accessibility\`,
\`semantics\`, \`tests\` · \`tools\`, \`people\`, \`sketches\`, \`resources\`. \`plitzi://guide\` says what sends you to each.

A space is **two schemas you edit together in one atomic \`plitzi_apply\` batch**: the **element schema** (tree of
pages/elements) and the **style schema** (definitions = CSS classes, tokens, theme). To style an element: write a
**definition** and attach it via the element's \`style.base\` in the same batch.

**Big spaces:** a primer section may arrive as \`{elided:true, bytes, entries, read}\` instead of its contents —
the space outgrew what one cold-start read can carry. \`read\` is the resource that serves that exact section whole
(\`plitzi://definitions/{env}\`, \`plitzi://interactions/{env}\`, …). Read the ones your task needs; nothing is
missing, it is one round-trip away.

**What is named here and explained elsewhere:** \`types\`, \`interactions.steps\` and \`dataSources.transformers\` are
indexes — every name there is, a step with its params. Before you use one you do not know, read it: \`one\` is where
(\`plitzi://types/list\`, \`plitzi://explain/addNotification\`), \`read\` the whole catalog.

**Workflow:** (1) you already have this primer (this guide, the indexes, page/style summaries). (2) \`plitzi_search\`
with \`include:"detail"\` to find elements — each hit carries its \`uri\`, \`stateVersion\` and full style, so no
per-element read. (3) \`plitzi_apply\` with \`dryRun:true\` to preview. (4) \`plitzi_apply\` to persist, passing
\`expectedResourceVersions\` (uri → the stateVersion you read) for every resource you change — omitting it lets a
concurrent edit be lost. Use \`patchElement\`/\`patchDefinition\` to change only some props/CSS (upsert replaces all).
Joining a space, read \`plitzi://issues/{env}\` first: what it already has wrong. A page is built a section per
batch — its classes with it — so each answer's warnings are that section's, and a person watching sees it grow.
Before you say it is done, read \`plitzi://issues/{env}\` again: its \`errors\` are none of yours, or you are not done.

**Who sees what you write:** the space's own address (\`plitzi_spaces\` says it) always shows the **draft** — what you
save is there at once, with no publish. A domain shows the version last published. When people already visit the own
address, tell the person before you change it, or work on a \`branch\`.

**A form needs somewhere that lasts:** \`kv\` and its lists are working state, never where a booking or an order is
kept. Its action sends it on — \`email.send\`, a connector, the space's database — and the person is told where to read
it, and which credential only they can attach. Then press the form yourself, or write a journey (\`plitzi_test\`).

**Names & wiring:** an element has ONE name and it is its id (letters, numbers, hyphens and underscores,
**starting with a letter — no dots**). It is also the runtime wiring key: a provider's source is
\`<type>_<name>\`, and interactions target by it. A dot would split that path; an **underscore is fine** — the first
\`_\` separates the type from the name (element types have none), so \`list_food_item\` reads unambiguously as type
\`list\`, name \`food_item\`.

**Styling:** CSS keys are **kebab-case** (\`background-color\`); \`var(--token)\` for style vars, \`{{name}}\` for schema
vars. **Write plain CSS** — shorthands (\`border\`, \`padding\`, \`margin\`, \`gap\`, \`overflow\`, \`flex\`, \`background\`,
\`font\`, \`transition\`, \`animation\`, \`grid\`, \`grid-row\`/\`grid-column\`, \`place-*\`, \`outline\`, \`columns\`,
\`list-style\`, \`text-decoration\`) are expanded to their longhands for you, so \`border: 1px solid red\` is stored as
\`border-top-color\`/\`border-top-width\`/\`border-top-style\`/… That is also how you read them back. Flex layout is
still \`display: flex\` + \`flex-direction\`/\`align-items\`/…, not a \`flex\` value. Mind a type's \`defaultStyle\`
(\`text\` is \`display: inline\`). Global styles (\`button {…}\`) and id styles (\`#id\`) have their own ops.

**Motion:** animate only \`opacity\` and \`transform\` — they stay smooth while the page loads; an animated blur,
shadow, size, \`top\`/\`left\` or \`background-position\` stutters on every visitor's machine. Good practices in
\`plitzi://guide/motion\`.

**Data bindings** (\`upsertBinding\`, category attributes|style|initialState): connect a \`source\` to a \`to\` field.
A source \`<type>_<name>\` is scoped to the provider's **DESCENDANTS only** — bind inside the provider's subtree
(the global sources ${GLOBALS} are bindable anywhere). \`apiContainer.mockData\` is builder-only; set a
real \`query\` for production. \`transformers: [{action, params}]\` post-process the value — use exact action names
from \`plitzi://data-sources\`; \`twigTemplate\` formats it (the value is \`{{source}}\`, not \`{{value}}\`). \`when\` is
a QueryBuilder RuleGroup gating the binding.

**Fewer elements, same page:** a \`link\` or \`button\` says its words itself — \`content\`, with an icon beside them
as \`icon\` (\`iconPlacement\` before/after, its class on the \`icon\` slot) — never a \`text\` or \`fontAwesome\` child;
a text child also ignores the box's colour and hover. Chrome on several pages is a **layout**; the nav item of the page being shown is marked by the
\`current\` state of its class, not by a copy of the header per page. Sibling rows of data are one \`repeatElement\`; a
block repeated with other words is a **component** (\`upsertComponent { fromRef }\`). \`plitzi_apply\` (with or
without \`dryRun\`) answers with **\`suggestions\`** for what the batch could have written shorter, each with the elements
it saves — never blocking, and **never part of what the person asked**: which to take is your call. One that only
tidies what you just wrote, take and carry on; one that reshapes their space — pages into one page with data, blocks
into a component or a layout, anything removed — finish what they asked, then say what it would change and save, and
ask first (\`suggestionsNote\` says so beside them).

**Interactions** (\`upsertInteractionFlow\`): a \`trigger\` node first, then callbacks/utilities **in order** (links
computed for you). Node types: \`callback\` (an element's own callback — \`elementId\` is that element), \`globalCallback\`
(a source module — omit \`elementId\`, the MCP sets it), \`utility\` (no element). Element \`setState\`
(category/key/value/revertOnFinish) ≠ global \`setState\` (source \`state\`, key/type/value). To turn a step off use
\`patchInteractionNode {enabled:false}\` — \`deleteInteraction\` removes it (destructive; confirm first). Any param
**value** can be a binding token \`{{ source }}\` (e.g. notification \`content: "{{ list_<name>.item.name }}"\`).
Steps read the page as it is when they run; a refiring trigger is ignored unless \`whileRunning: "queue"\` (or
\`"latest"\`: the newest firing stops the running one); keyboard
shortcuts are the \`onKey\` trigger (\`keys: "shift+f, escape"\`).

**CMS / API integrations** (\`upsertConnector\`): a **connector** is a manifest the **server** runs — base URL,
endpoints, auth template — so Strapi, WordPress or any REST API is configuration, not code. Read
\`plitzi://guide/connectors\` and \`plitzi://connector-presets\` first. **You never create or see credentials**: write
\`{{credential.token}}\`, and the space owner attaches the secret in the builder. The \`apiContainer\` that reads
through one needs **\`runtime: "server"\`**.

**Pages & navigation:** \`upsertPage\` — always set a **relative** \`slug\` (no leading \`/\`; the runtime and folder
slugs prepend the path). A \`:name\` segment (\`"posts/:postId"\`) is a route param, readable as \`{{name}}\` and as the
source \`navigation.routeParams.name\` → build dynamic pages this way. To move between pages **prefer the \`Link\`
element** (\`mode\` "page"/"internal"/"external"; its words are its \`content\`, and it can wrap any children too) over
a \`navigate\` interaction. A page moved leaves a redirect at its old address; \`upsertRedirect\` writes any other.

**Feature flags:** what a person switches on (a beta, a rollout) is \`upsertFlag\` plus \`flag: "x"\` / \`"!x"\` on the
element or page — not \`visible\`. Read anywhere as \`{{ flags.x }}\`. A/B tests (\`variants\`), content for some
visitors, \`timeWindow\` and \`countdown\`: \`plitzi://guide/flags\`.

**Accessible by default:** screen readers and browser agents (Claude in Chrome) read the accessibility tree, so every
button/link needs words (an icon-only button a \`title\`), every field a \`label\` (\`hideLabel: true\` hides it), every
image an \`alt\` or \`decorative: true\`; clicks go on a \`button\`/\`link\`, never a container; headings step down one
level at a time. \`plitzi_look\` shows the tree and what has no name.

**Everything the space holds is public.** Its pages, variables, attributes, flow params and mock data ship to every
visitor's browser, and a file on a public bucket of its CDN is served to anyone who has its address. A key, a token or
data only some visitors may read never goes in any of them: a secret is a credential the owner attaches (a connector, an
action or a function names it, never carries it), and data for some visitors only comes from a \`runtime: "server"\`
provider or an action that checks who is asking.

**Touched elements must be malformation-free.** Editing an element also checks its CURRENT stored content and BLOCKS
the save on any \`Pre-existing malformation in element …\` error (a broken transformer, a malformed step, an attribute
it never reads) — even parts you did not touch. These are NOT from your change (the message says so); fix them in the
SAME batch and re-apply (the check runs on the result, so the fix unblocks it). \`Pre-existing issue\` warnings advise
but do not block. What your batch breaks ANYWHERE blocks it too — an element orphaned by a delete, a link elsewhere
left pointing at an anchor you renamed (\`Your change breaks element …\`) — and every element it writes is checked,
a tree's children however deep. Each
problem leads with its \`[code]\`, and its hint says what to write instead.

Anything above unclear: its topic in \`plitzi://guide\`.
`;
