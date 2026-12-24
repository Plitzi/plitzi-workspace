# AI agents and the MCP server

A practical guide to letting an AI agent — Claude, or any client that speaks the
[Model Context Protocol](https://modelcontextprotocol.io) — **read and edit a Plitzi space**, and to what it can and
cannot do once it is connected.

The server is [`@plitzi/sdk-mcp`](../../apps/mcp/README.md). Embedding it (adapters, topologies, OAuth wiring) is in
that README; how it is built inside is in [its module README](../../apps/mcp/src/modules/mcp/README.md). This page is
about using it.

---

## 1. What an agent gets

Two things, depending on what the connection was granted:

- **A space.** The agent reads the space — pages, elements, styles, bindings, interactions, feature flags,
  connectors, server actions — finds what it is asked about, and edits it in batches the server validates and saves. It sees the result
  as HTML or as a screenshot before or after committing.
- **Widgets only.** No space at all: the agent can still **show** the user a real rendered UI — a card, a pricing
  table, a checklist — built offline with `plitzi_render`. Nothing is read or stored anywhere.

A connection with a space can do both.

**The MCP or the CLI — what the person asks decides.** A change to a space that lives on Plitzi — the one the builder,
collaborators and publishing work on — is the MCP's, made on the space with a signed-in account and no project. A space
that lives in code (`plitzi create --source local`), self-hosted, is written with `@plitzi/sdk-authoring` and the CLI,
with no account and no MCP; `plitzi create --from <space>` turns the first into the second, and `plitzi space push`
sends it back. Not both at once: an MCP edit while the project is out moves the draft, and the push is refused
(`409 DRAFT_MOVED`) until `space pull`. The skills, the server's instructions and a generated project's `AGENTS.md`
say the same, so an MCP waiting for a sign-in never blocks a project in code.

## 2. Connecting an agent

### Claude (desktop or claude.ai)

Add a custom connector pointing at the MCP host **with a path**, e.g. `https://mcp.example.com/mcp`. The server
answers on every path, but Claude only completes its sign-in against a URL that has one.

Claude then opens the sign-in page. After logging in, the consent screen lists the spaces the account can reach;
picking one grants that space, and picking **Widgets only** grants none. **Continue without an account** (when the
deployment enables guests) is a widgets-only connection too.

What the agent may change follows the account: a member who can only view a space gets a connection that reads it
and is refused at every write.

**A connection is one space.** To work on another, the person disconnects Plitzi in their app and connects it again,
choosing that space on the consent screen — the agent cannot, and no call will. Asked for another space, an agent
calls `plitzi_spaces`: which space it is on, the person's others (`authoring.spaces`), and those steps to tell them.

### Claude Code, OpenCode and other terminal agents

Add the server once, for every folder:

```bash
claude mcp add --transport http --scope user plitzi https://mcp.example.com/mcp
opencode mcp add plitzi --url https://mcp.example.com/mcp
```

`--scope user` matters: Claude Code's default scope is the folder the command ran in, so a server added without it
is missing everywhere else ("Claude says it has no Plitzi tools"). `claude mcp list` shows whether it is connected.
Sign in from `/mcp` inside Claude Code. It opens the same sign-in and consent screen the Claude app shows. A session
started before the server was added does not see it; start a new one.

### Skills

The server hands its guide as **skills** too (the MCP
[Skills extension](https://modelcontextprotocol.io/extensions/skills/overview)): the client shows its agent one line
for each, and loads one when the task comes up. Nothing is installed.

| Skill | For |
|---|---|
| `edit-space` | Pages, elements, layouts, components, settings, feature flags, accessibility, the space's tests |
| `style-space` | Classes, breakpoints, states, design tokens, light and dark, motion |
| `connect-data` | Bindings, connectors to a CMS or an API, data files, live updates |
| `automate-space` | Interaction flows, server actions, the space's own server code |
| `work-with-people` | Comments, reviews, branches, publishing, sketches |
| `render-widget` | A widget drawn in the conversation — the only one on a connection with no space |

They load in Claude's chats and in Claude Code (2.1.331 or later, `/plitzi:edit-space`), on the plans and models
[Claude lists](https://code.claude.com/docs/en/mcp#use-skills-from-mcp-servers). On a Team or Enterprise plan an
administrator turns them on, and there are two switches: **Skills over MCP** in the organization's connector settings
covers Plitzi added as a connector; a server added with `claude mcp add` needs `"disableDirectMcpSkills": false` in the
organization's managed settings. Claude Code's log (`--debug`) says `Skills not used` and why.

Elsewhere — `claude -p`, the Agent SDK, another client — nothing is lost: each file of a skill is a topic of the guide,
`plitzi://guide/<topic>`, which every client reads.

### What a space tells its agents

A space's people write what every agent on it has to know, in the builder's **Server → Skills**, so nobody says it again
in each conversation:

| File | What it is | When an agent reads it |
|---|---|---|
| `AGENTS.md` | What always holds: what the site is, how it is written, what not to touch — 8 KB at most | In the primer, as it starts |
| `skills/<name>/SKILL.md` | How one task is done here: its name, when to use it (`description`), the steps — 32 KB at most | When the task comes up |
| `skills/<name>/references/<file>.md` | What a skill needs only sometimes | When the skill sends it there |

A skill is followed best in parts, and the builder asks for them: `## Goal`, `## Steps`, `## Rules`, `## Example` and
`## Before you finish`, in that order and any of them left out (steps alone need no heading). A skill of another shape is
as valid: the builder shows it as one text and offers to split it.

At most 30 skills and 512 KB in all. The format is the open one for skills: a `SKILL.md` written elsewhere is imported,
and one written here works in other tools.

- **How they arrive.** The primer carries the notes whole and one line for each skill (`spaceInstructions`). The skills
  join the server's own, each as `space-<name>`, so none passes for one of Plitzi's. A client without skills reads them
  at `plitzi://instructions` and `plitzi://instructions/<file>`, by the same names.
- **A project has them too.** `plitzi create --from` and `plitzi space pull` write the notes as `SPACE.md` and the skills as
  `.claude/skills/space-<name>/`; `plitzi space push` sends them back
  ([projects from spaces](./projects-from-spaces.md#plitzi-space-push)).
- **Who writes them.** Whoever may write the space's code, a person always: what an agent reads as instructions is never
  written by an agent over the MCP. Whoever may view the space reads them. Every save is in the space's history.
- **They grant nothing.** An agent is told whose words they are, that the person's own request comes first, and that they
  lift no rule of the server. A secret, a command a client would run on somebody's computer (`` !`…` ``), an import of a
  file of theirs (`@~/…`), and what a skill's header may switch on (`allowed-tools`, `hooks`) are refused as they are
  saved.
- **They are not the site.** Never served to a visitor, not frozen with a publish, and one copy whatever the branch.

The format, its limits and its checks are `@plitzi/sdk-shared/instructions`; a deployment hands them over with the
`authoring.instructions` adapter, and one without it has none.

### Claude in Chrome

Claude in Chrome needs no connector. It works the builder, or any published page, as the person who has it open,
through the page's accessibility tree. It is the right tool for using a space. It is not the tool for editing one:
the MCP server edits the space as a document, and the builder is a canvas of drag and drop an agent would fight.
What makes a page easy for Claude in Chrome (names on every control, clicks on buttons and links, state that is
announced) is in [Accessibility and browser agents](./accessibility.md).

### Other MCP clients

A client that can send headers skips OAuth: pass a space token as `Authorization: Bearer <token>` (or
`x-access-token`). Without one, the server still answers the handshake, the tool list, the guide and the CSS
catalog, and asks for a space only when a tool needs it.

### Locally

`yarn start` in `apps/mcp` serves the tools on `http://localhost:3003/` against a sample space on disk — point the
MCP Inspector (`yarn inspector`) or any client at it. Writes land in `apps/mcp/dev/sample`; `git restore` resets it.

## 3. How an agent works a space

The server is designed so the agent pays only for what it touches. A 5 000-element space is worked in the same few
calls as a small one:

1. **`plitzi://primer/{env}`** — one read that carries a quickstart of the guide, summaries of pages, styles and
   variables, and the names of the element types, flow steps and transformers there are. What a name takes is read when
   it is needed — `plitzi://types/<type>`, `plitzi://explain/<step>`, `plitzi://guide/<topic>` — several at once with
   `plitzi_read`. On a large space a section may arrive as a pointer to its own resource instead of its contents.
2. **`plitzi_search`** — finds elements by label, type or attribute, and each hit already carries what an edit needs
   (its URI, its version, and with `include: "detail"` its props), the CSS of the classes they wear said once for all.
3. **`plitzi_apply` with `dryRun`** — checks a batch without saving (and, with `look`, renders the page as it would
   leave it — HTML, an image or the accessibility outline — in the same call), and answers with
   **suggestions**: a shorter way to what the batch wrote — a header copied onto a third page that a layout would
   hold once, a `text` inside a button that is the button's own `content` — each with the elements it saves. Only what
   the batch opened up is said, and none of them blocks the save.
4. **`plitzi_apply`** without `dryRun` — saves the same batch. A change one intention says whole — an element's
   attributes, its classes, a binding, a component placed, a page — has a tool of its own that writes the batch.

| Tool | What it is for |
|---|---|
| `plitzi_search` | Find elements, pages and style classes; returns the names every edit takes |
| `plitzi_read` | Read several resources at once by URI |
| `plitzi_apply` | Apply and save a batch — all of it or none of it; answers with its `effects` (every change it made, read off the space before and after — a batch that changed nothing, or a store with nothing to save it in, is said first) and its suggestions. A store the batch left as it was is not written: a write sent again — a retry after a timeout — changes nothing, adds nothing to the history, and says `Nothing changed`; a delete sent again is refused, its element already gone. `dryRun` checks it without saving, `look` renders the page as the batch leaves it |
| `plitzi_set_attributes`, `plitzi_set_classes`, `plitzi_bind_attribute`, `plitzi_place_component`, `plitzi_add_page` | One change by its intention, the element named by its ref alone, saved as `plitzi_apply` saves it and answered with its `effects`, whether it was `saved`, and what was already so; classes are added or removed, the rest kept. A class it does not wear cannot be taken off, nor a value written under a binding |
| `plitzi_describe_operation` | One operation's schema by its type, or every type there is. A field an operation does not have is refused naming the one meant; the same batch refused a third time says so (`repeated`) |
| `plitzi_look` | See a saved page: its accessibility outline (default), its HTML, or an image |
| `plitzi_render` | Show the user an offline widget; never touches the space |
| `plitzi_try_function` | Run one task of the space's [functions](./functions.md) against the draft, in the sandbox: its value, logs and error |
| `plitzi_activity` | What happened on the space since a cursor — edits by people and other agents, versions out, actions failing — waited for; see [activity](./activity.md) |
| `plitzi_spaces` | Which space the connection is on, the person's others, and the steps to tell them to move it — on a connection with no space too |

**What an answer costs.** The defaults keep a read cheap, and each says how to ask for more: `plitzi_search` answers
50 element hits a page (`limit`, `offset`, and `nextOffset` when there are more) without their props and styles —
`include: 'detail'` inlines them for an edit with no follow-up read; `plitzi_read` takes up to 50 URIs a call; the
primer (`plitzi://primer/{env}`) keeps 24,000 characters of what the space grows (pages, classes, flows) and points to
its own resource for each section past that. On a space of 30 pages of 100 elements, a page reads in about 3,600 tokens,
a search in about 4,600 (8,300 with detail) and the primer in about 4,000, a small space's in about 3,500; each answer is held to a ceiling there
(`apps/mcp/src/modules/mcp/answerBudgets.ts`), which watches what an agent is handed and never drops a field.

Every tool that only reads is marked `readOnlyHint` (from its `access`), so a host can run it without asking and ask
before the ones that change something — `plitzi_apply`, the intent tools and `plitzi_try_function`.

The resources (`plitzi://…`) are the catalog the agent browses: pages, layouts and components, element types, style classes,
tokens, fonts, keyframes, variables, [feature flags](./feature-flags.md) (`plitzi://flags/{env}`, written with `upsertFlag` /
`deleteFlag` and gated with `flag` on an element or a page), settings, the interaction and data-source vocabularies,
connectors, server actions, the space's functions (written with the `upsertFunctionFile` / `deleteFunctionFile`
operations of `plitzi_apply`) and its data (`plitzi://data/{env}`: the JSON its server providers read as
`/data/<file>`, written with `upsertDataFile` / `deleteDataFile`, or in part with `patchDataFile`). The
full list, with what each one answers, is the agent's manual at `plitzi://guide/resources`.

A look — `plitzi_look`, or `plitzi_apply`'s `look` — needs the deployment's SSR render service (and the screenshot
service for an image or an outline); where they are missing, it says so instead of failing silently. It opens the page
where a link to it goes, its route parameters given as `routeParams` (`{ "spaceId": "42" }`; one left out is refused
naming it) — `plitzi_apply`'s opens the page the batch changes, the first of several, unless `pageRef` says which — and
it is signed out: a look at a page for signed-in visitors says that what it shows is where they are
sent. Its outline of a 1,400-element page is about 6,600 tokens, its HTML the markup alone, cut at 100 KB (about
26,500).

## 4. What the server guarantees

- **Every batch is atomic.** If any operation in it fails, nothing is saved.
- **Concurrent edits are not lost.** Every read hands back a version; a batch that names the versions it read is
  refused if someone — a person in the builder, or another agent — changed those resources in between.
- **An agent is held to the same rules as the builder.** A save runs the same linter every writer of a space runs.
  Anything an edit would break is refused — wherever it lands: a link on an element the batch never named, left
  pointing at an anchor it renamed, is said as the batch's (`lintDraft`) — and so is a problem already present in an
  element the batch touches (every element it writes, a tree's children however deep: `createdIds`), so an agent
  cannot build on top of it. It fixes the problem in the same batch; the refusal says exactly what to change.
- **Every refusal has a code and a step.** Each error of a refused batch carries a `code` of the list the CLI's
  commands share ([refusals](./refusals.md)), its `path` and a `hint` that names what to do — never an empty one or a
  "nothing to delete": a delete of what is not there is refused as `missing`, so a mistyped name is never read as
  done. A tool that cannot act at all answers `{ error: <code>, message }` from the same list.
- **Secrets never reach the agent.** It writes [connector](./connectors.md) manifests and
  [server actions](./server-actions.md) that *name* a credential; the space owner attaches the secret in the builder.
  An integration an agent builds saves without one and works once the owner adds it.
- **The agent is told what is public.** Every document of a space and every file on its CDN reaches anyone
  who opens it, so the guide sends a secret to a credential and data for some visitors only to a server-rendered
  provider or an action that checks who asks — never into a page, a variable or a public file.
- **A space is reached through a member's consent alone.** Only an `agent` grant attaches one. A site's own credential
  — the `render` token every published page embeds, a self-hosting `host` key — names a space too, but its draft, its
  history, its functions' source and its private data are not a site's to read: such a connection has no space, and
  offers `plitzi_render` and the public guides only.
- **The people in the builder see the agent work.** An agent's tool call — a read as much as a write — joins it to the
  builders open where the call works — the draft, or the branch it names — as a collaborator — its application by name (`Claude · for ana`, `SSRGrant.client`), a
  robot in the header, what it changed last outlined on the canvas — and it leaves once it has called nothing for a
  minute. The deployment shows it (Plitzi's `services/mcp/agentPresence`, from `authoring.admit`); the agent hears the
  people back through `plitzi_activity` (naming the `branch` it works on, that branch's). A change of the agent the
  person follows is played on the canvas as it arrives — each element on the page open in turn, its cursor on each —
  when the deployment says who made it (`SPACE_UPDATED`'s `by`): the builder's `useAgentReplay`, which the Agent panel's
  "Watch it build" turns off, and its "Build speed" paces: `auto` fits a change in a few seconds by its size, or each
  element takes the milliseconds chosen (`ReplayPace`). Everyone else's change lands at once, so many at work never slow
  the canvas; and any other change — another's write, a person's edit, one made in this builder — ends a play first,
  what it had yet to show landing whole under it (`useReplayedDispatch`). Followed from the header, the canvas goes
  with it: scrolled to what its cursor goes to, to the page it changed, into a sketch and out of it, and into or out of
  a branch or environment, without reloading (`CollaboratorPlacesProvider`, `useWorkingPlace`) — as it joins, when it
  works for the person (its `user.id` is theirs), unless they follow someone already or turned "Follow my
  agent when it joins" off. Another member's agent is followed only when the person chooses it. The person moving on their own — a
  wheel, a finger, a press or a key that moves the canvas, a page the follow did not open — stops following, as Esc
  does (`onOwnMove`, `Collaboration/helpers/ownMoves.ts`).
- **Names are ids.** The agent names every element it creates, and that name is the element's id and its wiring key.
  Renaming one repoints every binding and interaction that referred to it.

## 5. What the agent is told

Everything an agent knows about Plitzi comes from text this package serves, so that text is part of the product:

| Text | Where | When the agent reads it |
|---|---|---|
| Server instructions | `helpers/guide/` → `serverInstructions` | In the handshake, before anything else |
| Quickstart | `helpers/guide/` → `guideQuickstart` | Inside the primer, on cold start |
| The guide | `helpers/guide/` → `guideTopics` (`plitzi://guide/<topic>`; `plitzi://guide` lists them) | On demand, the topics its task needs |
| Skills | `skills/index.ts` → the guide's topics by task, and the widget guide | When its client loads one, by the task |
| The space's own instructions | `resources/instructions.ts` → what its people wrote ([above](#what-a-space-tells-its-agents)) | Its notes inside the primer, a skill when its task comes up |
| Operation and field descriptions | the `.describe()` on each op's zod schema | In every tool's input schema |
| Widget guide | `resources/renderGuide.ts` (`plitzi://render/guide`, each section at `plitzi://render/guide/<topic>`; `renderGuideCore` for a host that counts tokens) and `skills/plitzi-render` | Before a `plitzi_render` call |

A client may cut what it is handed on connecting: Claude Code keeps 4,096 characters of the server instructions and of
each tool's description, so both stay under it (`CLIENT_TEXT_LIMIT`, held by `tests/guide.test.ts`).

Whatever can be generated is: the interaction callbacks and their params, the global binding sources and the
transformer names all come from `@plitzi/sdk-authoring`, the same catalogs the linter checks a save against.
`tests/guide.test.ts` fails when an operation, a registered resource or a global source is missing from the guide —
so a new operation or resource is not finished until the guide explains it. A new `## ` section is a topic: it is named,
with what sends an agent to it, in `helpers/guide/index.ts`, or the server does not start.

### Which revision of the protocol a client speaks

One endpoint serves both (`handler.ts`): a client of the 2025 revisions (`initialize`) and one of `2026-07-28`
(`server/discover`), the one skills need. Each request builds its own server and gets one JSON answer; there is no
session and no stream — the server says its lists do not change (`listChanged: false`) and refuses a subscription, so
no client holds a connection open for nothing.

## 6. Deliberately left open

- **Quality beyond validity.** The linter guarantees a space is well-formed and wired, and warns about what makes a
  page unusable without sight: controls with no name, pictures with no `alt`, clicks on things that are not
  controls, headings that skip a level ([Accessibility](./accessibility.md)). The suggestions judge one thing more —
  economy: the same page written with fewer elements (layouts, components, lists, an element's own `content`, a
  class's states instead of `customCss`). The rest is not judged. Contrast, focus order and hardcoded values where a
  design token exists are not checked, so "make this page better" still rests on the agent's judgement, the
  screenshot and the accessibility view.
- **Intent.** Nothing tells the agent what a page is *for* — its audience or goal — beyond what the user says in the
  conversation.
- **Evals.** There is no golden corpus of spaces and edits that measures whether an agent's change improves a page
  without regressing it. Tests pin the contract of every tool, not the quality of what an agent does with them.
- **Built-in types a space has not used yet.** `plitzi://types` describes the types a space already uses plus those
  its plugins declare, one at `plitzi://types/<type>`. The full built-in catalog is in `plitzi://render/types`.
