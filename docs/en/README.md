# Plitzi documentation (English)

Guides for working with the `plitzi-workspace` monorepo.

| Guide | Description |
|-------|-------------|
| [Onboarding](./onboarding.md) | **Start here.** The map: what exists, how the repositories fit together, and a stack running end to end |
| [Getting started](./getting-started.md) | Clone, install dependencies, and run apps |
| [Local setup](./local-setup.md) | Dev servers for contributors; optional local hosts/HTTPS for maintainers |
| [Repository structure](./repository-structure.md) | Apps and packages layout |
| [Development](./development.md) | Stack, commands, and contribution workflow |
| [Testing](./testing.md) | Vitest for units, Playwright for what a browser opens |
| [A space's own tests](./space-tests.md) | Element checks and journeys kept in a space's document: one engine, read by the builder's Tests area, the CLI, the MCP and the publish gate |
| [Releases](./releases.md) | Versioning and publishing with Changesets |
| [Components](./components.md) | Reusable subtrees: where they live in the schema, how an instance renders, the operations every writer shares, and what is left open |
| [Authoring spaces](./authoring-spaces.md) | Writing a space — or a publishable template — as TypeScript instead of exported JSON: elements, style, bindings and flows |
| [Tools for building with an agent](./agent-tooling.md) | The project's loop — author, check, fix, look, import — what each tool answers, and why each is shaped the way it is |
| [Connectors](./connectors.md) | Reading from (and writing to) a CMS or any REST API: the manifest, the provider element, paging and SSR preloading |
| [Server actions](./server-actions.md) | Work a page cannot do in the browser: authoring flows the server runs, and calling them from a page |
| [Functions](./functions.md) | A space's own server code: TypeScript tasks and `/fn/` routes the platform runs in a sandbox, written in the builder, a project or by an agent |
| [Your backend, behind adapters](./backends.md) | Putting `@plitzi/sdk-server` in front of what already exists — a headless CMS, a customer's SSO, your API, your database: the seam for each question the server asks, native tasks as the intermediary for business data, and how the backend learns who is asking |
| [Why the server is in packages](./server-packages.md) | The kernel, the runtime, the actions engine and the page server: the decisions behind the cut, what was measured, what waits for its trigger |
| [A space as a project](./projects-from-spaces.md) | Taking a space on Plitzi out as a self-hosted project of its own (`plitzi create --from`), keeping it in step (`plitzi space pull`), and putting it back (`plitzi space push`) |
| [Space runtimes](./runtimes.md) | A space's own server code as a process of its own beside the platform: Node and its packages, open connections, routes that stream |
| [A/B tests, audiences, time windows and countdowns](./ab-tests.md) | The `variants` (by chance or by rules), `timeWindow` and `countdown` elements across the stack: who decides a visitor's variant and where it is kept, the page cache, hydration, testing them in the builder, authoring |
| [Feature flags](./feature-flags.md) | Switching parts of a space on or off: the model, who decides each flag (space, server, SDK, tester), gating elements and pages, server actions, and publishing flags alone |
| [Realtime channels](./realtime.md) | Pages that see each other: declaring channels, the `channel` element and `useChannel`, publishing from a server action, state every screen shares (`retain`), and the pub/sub adapter a deployment picks |
| [Tenants](./tenants.md) | One space serving many tenants: the contract a space declares, how a request's tenant is resolved (domain, sub-domain, path), branding, the space's own accounts, roles in a tenant, the `tenant.*` tasks, a tenant's data, and where tenants are kept — Plitzi, self-hosted, a project |
| [Accessibility and browser agents](./accessibility.md) | Pages screen readers and browser agents (Claude in Chrome) can use: what the elements do, what an author says, the linter's rules, canvases, and checking a page |
| [AI agents (MCP)](./mcp.md) | Connecting Claude or any MCP client to a space: what an agent can do, how it works a space, and what the server guarantees |
| [Several agents on one project](./agent-runs.md) | Multi-agent mode, only when a team is asked for — `plitzi run start` opens one, the team starts by itself (`options.launch`) or `plitzi run agent` starts each; `plitzi run` and `plitzi task`: one run at a time with an agent limit; who owns which file, read off the imports; each task in a copy; turns, requests, integration and agreements between tasks; the file checked before anything is written; one merge a person confirms after the coordinator's report |
| [Refusals](./refusals.md) | Every code a command of the CLI, a tool of the MCP and a run's commands refuse with, what it means and what to do next — generated from the tables they are raised with |
| [Improving the CLI from what runs report](./improving-the-cli.md) | For whoever changes the CLI from a run's `feedback.md`: what is Plitzi's to change and what is not, the questions that decide it, and the smallest change when it is |
| [Space activity](./activity.md) | What happened on a space after a cursor — edits, versions out, actions failing — read off the records the platform keeps and waited for: what `plitzi_activity` and `plitzi space activity --follow` follow a space by |
| [Sketches](./sketches.md) | Ideas tried apart from a space: the words, where sketches live, their checks, the editor, making a page of one (and a snippet, a flow, a new space), exploring a page of the space in one and writing it back |
| [Change history](./history.md) | Every save of a space's draft — who, from where, what exactly —, how to go back, and how edits made at once are joined |
| [Fonts](./fonts.md) | What a space loads type from: the manifest, the four sources, hosting faces yourself, and what a deployment configures |
| [Motion](./motion.md) | Good practices for animation: what moves cheaply, what stutters while a page loads, and how to keep decoration out of the way |

## Package documentation

Some packages maintain their own README next to the source:

| Package | Path |
|---------|------|
| SSR server | [apps/server/README.md](../../apps/server/README.md) |
| Store (Nexus) | Its own repository: [Plitzi/nexus](https://github.com/Plitzi/nexus) |

## Related files (repository root)

| File | Also in Spanish |
|------|-----------------|
| [README.md](../../README.md) | — |
| [AGENTS.md](../../AGENTS.md) | — |
| [CODE_OF_CONDUCT.md](../../CODE_OF_CONDUCT.md) | — |
| [CONTRIBUTOR_TOS.md](../../CONTRIBUTOR_TOS.md) | [CONTRIBUTOR_TOS.es.md](../../CONTRIBUTOR_TOS.es.md) |
| [COMMERCIAL_LICENSE.md](../../COMMERCIAL_LICENSE.md) | [COMMERCIAL_LICENSE.es.md](../../COMMERCIAL_LICENSE.es.md) |
