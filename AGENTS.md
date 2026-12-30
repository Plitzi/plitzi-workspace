<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# plitzi-workspace

Turborepo monorepo with every Plitzi frontend app, the self-hostable server and the shared packages. This file is
for any agent (Claude Code, OpenCode, Codex…) working here; `claude.md` only imports it. Human guides:
[docs/en/](./docs/en/README.md).

## What Plitzi is

A visual platform for building web apps ("spaces"): a person edits a space in the **builder**, an agent edits it
through the **MCP** or as code with **sdk-authoring** + the **CLI**, and the **SDK** renders it — in the browser, or
server-side by **sdk-server**, which anyone can self-host. A space is a JSON document (`schema.flat`, `components`,
style, variables, interactions/flows, data bindings) plus optional plugins, server actions, functions and a runtime.

Five repositories, one product (siblings in one parent folder):

| Repo                      | What it is                                                                                    | Relation                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `plitzi-workspace` (here) | Builder, SDK, sdk-server, MCP, CLI, the `@plitzi/sdk-*` packages                              | Publishes every `@plitzi/*` package at one version                   |
| `plitzi-sdk-server`       | Plitzi's own deployment: MySQL/Mongo/Redis, accounts, workspaces, billing, seeds, the website | **Consumes** `@plitzi/sdk-server` and the rest from npm (or portals) |
| `nexus`                   | `@plitzi/nexus`, the state store the SDK and builder run on                                   | Consumed from npm (or a portal)                                      |
| `plitzi-ui`               | `@plitzi/plitzi-ui`, the React component library + design tokens of the builder/dashboard     | Consumed from npm (or a portal)                                      |
| `plitzi-platform`         | k3s + Argo CD GitOps cluster (dev/staging), screenshot service, AWS Terraform (prepared)      | Deploys `plitzi-sdk-server`'s image                                  |

**The line between the two servers:** `@plitzi/sdk-server` (`apps/server`) is the **mechanism** — what everybody runs,
self-hosters included; `plitzi-sdk-server` is **Plitzi's data and policy**. A self-hoster must get the full cycle
without reimplementing anything, so reusable logic goes up into `apps/server`, never into `plitzi-sdk-server`.

**AI features are for external agents over the MCP** (their own harness: Claude Code, OpenCode…), not an in-builder
chat (retired 2026-10-06). The agent-facing half of a feature goes in `apps/mcp` (tools, `plitzi://` resources, apply
ops); the person-facing half in the builder.

## How we work

The owner of these rules is this section; the other four repos restate them in a line each. Change them here and in
the four `AGENTS.md` in the same change. The person you work with is the maintainer.

**Communication**

- Talk to the maintainer in **Spanish**, always — including the summary after a long English-only tool run. Code, comments,
  docs, RFCs and commit messages are in **English**.
- **This repository is open source**: no person's name, email, machine path or other personal data in code, comments,
  tests, docs or the changeset — a decision is "the maintainer's", an example is `ana@example.com`, `dev-laptop`.
- Report what happened, not what you hoped: failing tests with their output, steps skipped, things not verified.
- Before changing an API/interface, confirm it. Do not modify anything beyond the target of the change.

**Quality**

- **Code quality and zero tech debt come first**, ahead of speed. No TODOs, hacks, half-done work or quick patches;
  if the right fix is bigger, do it or surface the trade-off before proceeding. Readable over clever.
- **Type-safe always**: no `any`, no `as` unless unavoidable (with a comment saying why).
- **One source of truth.** Every concern (code, contract, config, validation, catalogue, limit) has ONE home; the rest
  import it. No second copy, no parallel path that does the same thing. `yarn check:copies` (here and in
  `plitzi-sdk-server`, CI runs both) fails on a function written twice, whatever its names and types; one that has to
  stay goes in its `copies.json` with why.
- **No legacy shims.** There is no production yet: when a contract changes, change it everywhere (types, presets,
  tests, docs) and say which stored records must be redone. No normalisers, silent migrators or dual reads unless
  The maintainer asks. Validating user input is not legacy and stays.
- **Nothing silent.** Errors, changes, no-ops, things not saved, things reached beyond what was asked: every write
  answers with what it actually did (read off before/after state), refuses what it cannot honour, and every message
  names the fix in the docs' terms. Agents (and small models) build on whatever they believe — a silent failure becomes
  a workaround. Write defensive code: validate at runtime against what the type declares.
- **Platform ≠ use case.** Do not change the platform just to make a seed or example work. Fix the seed first; touch
  the platform only when the bug is general (reproducible by a platform test without the seed), and then present the
  evidence to the maintainer _before_ changing it. When fixing a report, find the general rule that produced it and fix that —
  if it fits Plitzi's model.
- **A run's finding is not yet a task.** Before changing the CLI from a run's `feedback.md`, decide whether it is
  Plitzi's and needs a change at all: [improving the CLI](docs/en/improving-the-cli.md).
- Defaults that cost differently per element (e.g. `loadStrategy`) are declared per type after auditing which need
  them; never flip a global default "to save resources".
- **Backend in UTC.** Every `Intl.DateTimeFormat`/`toLocale*` in server code passes `timeZone: 'UTC'` and says "UTC".
- **Light and dark from the first commit.** Every colour token is declared for both themes; never theme-aware text on
  a fixed background. In the builder a neutral is a `ui-*` token (`border-ui-line`, `text-ui-fg-muted`), never a gray
  pair, and the accent is `primary-*` alone; words in a state colour are 700 on light and 400 on dark. When fixing a panel, review all of its colour classes.
- UI is product: check desktop **and** 390 px (`scrollWidth` vs `innerWidth`), grid tracks `minmax(0, 1fr)`, every
  control in an example actually works, and design from the point of view of someone who only has a browser.

**Safety in a shared working tree** (the maintainer and other sessions work in these repos at the same time)

- Never `git stash`, `git checkout -- <path>`, `git restore`, `git reset --hard` or `git clean` unless asked: they
  destroy uncommitted work that is not yours. To compare with the base, copy _your_ file aside
  (`git show HEAD:<file>`) and restore from that copy. Before instrumenting a file, copy it to a scratch dir.
- Temporary scripts live outside the repo (scratch dir; import packages by absolute path). If something must be
  created in the repo, delete it in the same command and check `git status` at the end.
- **Confirm before deleting** anything not on the agreed list, even if it looks dead. A published package's export is
  never deleted just because no repo of ours imports it (barrels `export *`, and `"./*"` publishes every folder
  barrel). Grep a file's name as text, not only as an import — some code is referenced by path.
- Commit, push, publish or release only when asked. The maintainer publishes the packages.
- Kill a server by port with `lsof -ti tcp:PORT -sTCP:LISTEN | xargs kill` — never without `-sTCP:LISTEN` (it kills
  every client of the port, other agents' sessions included).
- One Playwright invocation at a time per repo (a second one empties the shared `outputDir`; the ENOENT on trace
  artifacts that follows looks like a flake and is not).
- Do not spawn sub-agents / parallel agent workflows unless the maintainer authorizes it (current instruction, 2026-10).

**Verifying**

- Verify with the repo's own scripts: `yarn typecheck` / `yarn lint` of the package (its `typecheck` is
  `tsc -p tsconfig.app.json`, which includes the tests — `tsc -p .` does not), or at the root
  `yarn typecheck --continue` so the first failure does not hide the rest.
- **`plitzi-sdk-server` reads this repo's packages from their `dist`** (portals): after changing one, `yarn build:dev`
  here before its typecheck and tests, or they pass against the old packages — six errors of a contract change hid
  behind green checks that way.
- "Local green, CI red" on dev-only behaviour is almost always prod vs dev build: CI runs `yarn build:prod` +
  `build-vendor:dev` + `build-vendor:prod` and serves the SDK in production mode.
- After `yarn bench`, summarize and point at `bench/results/report.md`; do not copy numbers into docs or seeds.

**Process**

- RFCs (`docs/rfc/`) are always English. A shipped RFC is **deleted**: first move what stays true into a `docs/en`
  guide and the why of each rule next to the code; remove "RFC NNNN §x" citations.
- After finishing, add new durable learnings to this file when they apply to whoever works here next.

## Stack

- **Language**: TypeScript + React 19
- **Build**: Vite (per package/app), Turborepo for orchestration
- **Testing**: Vitest + `@testing-library/react`; Playwright for `e2e/`
- **Styling**: Tailwind CSS v4
- **Package manager**: Yarn 4 (workspaces)

## Commands

```bash
# Workspace-level (Turbo)
yarn start                  # start all apps in parallel
yarn build:dev              # dev build (refreshes every dist other repos may consume through portals)
yarn build:prod             # prod build
yarn build-vendor:dev / build-vendor:prod   # plitzi-sdk-vendor.js; without it every SSR page fails ("MIME type text/html")
yarn test                   # run all tests
yarn lint                   # lint all packages
yarn typecheck --continue   # typecheck all packages, reporting every failure
yarn e2e                    # Playwright (e2e/launch.ts starts the servers in parallel); CI=1 yarn e2e:ci for fresh servers
yarn bench                  # load + footprint benchmarks of the self-hosted servers

# Per-package (cd into app/package first)
yarn start                  # start that app
yarn test                   # vitest run
yarn test:coverage          # vitest + coverage
yarn lint                   # eslint ./src
yarn typecheck              # tsc -p tsconfig.app.json --noEmit (tests included)
yarn build:dev / build:prod # vite build
```

## Project Structure

```
apps/
  builder/          # Plitzi visual builder (main app)
  sdk/              # Plitzi SDK app (@plitzi/plitzi-sdk): renders a space; plitzi-sdk.css loads on EVERY published page
  server/           # @plitzi/sdk-server: SSR/RSC, signing in, and the composition (`createPlatform`, a project's server)
  mcp/              # @plitzi/sdk-mcp: MCP server for AI agents (tools, plitzi:// resources, the guide)
  cli/              # @plitzi/cli: projects, plugins, push/pull, doctor/lint/check; owns the project scaffold + skills
bench/              # Benchmarks of the self-hosted servers under hardware limits (`yarn bench`)
e2e/                # Playwright suites (builder, SDK, examples); lint/typecheck run from e2e/
examples/           # browser/ and self-hosting/ examples (each lints with examples/eslint.config.mjs)
docs/               # en/ (contributor guides), rfc/ (only NOT-yet-implemented proposals)
packages/
  sdk-shared/       # Shared configs, the document types (its root: types only), conditions, sharedContext (`react`), the runtime's shared areas
  sdk-auth/
  sdk-actions/      # The actions engine and its worker: actions, functions' host side, connectors, realtime, jobs, stores
  sdk-kernel/       # What every server process is built on: HTTP pipeline, health, fleet, checking who a request is
  sdk-runtime/      # The contract a space's code is written against, and what runs it with no access: runner, isolates
  sdk-authoring/    # The ONLY writer/validator of space documents in code: authorSpace, lintSpace, the skill
  sdk-dev-tools/
  sdk-elements/
  sdk-event-bridge/
  sdk-interactions/
  sdk-navigation/
  sdk-plugins/
  sdk-schema/
  sdk-style/        # The style engine; the builder's StyleInspector under `src/builder/` (`@plitzi/sdk-style/builder`)
  sdk-variables/
```

## Code Style

### Formatting (Prettier — `.prettierrc`)

- `printWidth`: 120
- `tabWidth`: 2, spaces (no tabs)
- `semi`: true
- `singleQuote`: true
- `trailingComma`: none
- `arrowParens`: avoid (omit parens for single-arg arrows: `x => x + 1`)
- Plugin: `prettier-plugin-tailwindcss`

### Linting (ESLint — `packages/sdk-shared/eslint.config.mjs` as base)

- TypeScript strict mode + `typescript-eslint` strict type-checked rules
- `prefer-const` enforced — never use `let` when value doesn't change
- `no-var` enforced
- `curly` enforced — always use braces for `if`/`else`/`for`/`while` bodies
- Quotes are Prettier's (`singleQuote`): no ESLint `quotes` rule — the two disagreed on a string that holds single
  quotes, and Prettier's choice (the fewest escapes) failed lint
- `linebreak-style`: unix
- Type imports: always use `import type` when importing only types
- Import order enforced alphabetically: builtin → external → internal (`@plitzi/sdk-*`, `@pmodules/*`, `@pcomponents/*`) → parent/sibling → type
- Always a blank line between import groups (`newlines-between: always`)
- `max-lines`: 600 lines of code a file (blank lines and comments not counted). Past it, the file becomes a folder of
  modules by what changes together, its `index.ts` exporting what the file did — a class's methods become functions
  that take the instance (`schema/space/`, `decompile/specFromSpace/`), a closure's flows functions of a shared context
  (`core/auth/api/`), a test file one per `describe`, with its helpers in `tests/`

### TypeScript (base: `packages/sdk-shared/tsconfig.app.json`)

- `strict: true`, `strictNullChecks: true`
- `noUnusedLocals: true`, `noUnusedParameters: true`
- `noFallthroughCasesInSwitch: true`
- Target: `ES2023`, module: `ESNext`, moduleResolution: `bundler`
- `isolatedModules: true`
- `emitDeclarationOnly: true` — Vite handles JS output
- `jsx: react-jsx`

## Spacing Conventions

These are enforced by convention, not lint rules:

**After an `if` block**: leave one blank line before the next statement when more code follows.

**Before `return`**: leave one blank line when there is any code above it in the same block.

**Around `useCallback`**: leave one blank line above and below every `useCallback` declaration when there is other code in the same block.

```ts
// Correct
if (condition) {
  doSomething();
}

const result = computeValue();

return result;

// Wrong — missing blank lines
if (condition) {
  doSomething();
}
const result = computeValue();
return result;
```

```tsx
// Correct
const [open, setOpen] = useState(false);

const handleToggle = useCallback(() => setOpen(o => !o), []);

const handleConfirm = useCallback(() => {
  doSomething();
}, [doSomething]);

return <div />;

// Wrong — missing blank lines around useCallback
const [open, setOpen] = useState(false);
const handleToggle = useCallback(() => setOpen(o => !o), []);
const handleConfirm = useCallback(() => {
  doSomething();
}, [doSomething]);
return <div />;
```

## General Rules

- No comments unless the WHY is non-obvious (hidden constraint, workaround, subtle invariant).
- Never explain WHAT the code does — identifiers do that.
- No unused variables, parameters, or imports (enforced by TS + ESLint).
- Prefer `const` over `let`; never use `var`.
- Arrow functions: omit parens for single parameter.
- No trailing commas.
- Semicolons required.
- Always use braces for control flow bodies.
- Use `import type` for type-only imports.
- Avoid `any` in public APIs — only in implementation bodies with `// eslint-disable-next-line`.
- **Code quality and avoiding tech debt are the top priority** — do not leave shortcuts, hacks, or half-finished implementations.
- **Code must be readable and easy to follow.** Prefer clarity over brevity; if a line takes effort to read, refactor it.
- **Type-safe always.** TypeScript strict mode is enabled — every value, parameter, return type, and generic must be properly typed. No `any`, no `as` casts unless there is no alternative (and even then, add a comment explaining why). Let the compiler catch errors, not runtime.

### File & Folder Structure

**A folder per component.** Every component lives in its own PascalCase folder. Sub-components go in a `components/`
subfolder, each following the same pattern (its own folder with `index.ts`):

```
WorkflowNode/
  WorkflowNode.tsx
  index.ts
  WorkflowNode.test.tsx
  components/
    NodeBody/
      NodeBody.tsx
      index.ts
    NodeHeader/
      NodeHeader.tsx
      index.ts
```

**PascalCase** for component and feature files and folders — never kebab-case or camelCase for these.

**`index.ts` is the barrel.** Every folder exposes one, at minimum:

```ts
import ComponentName from './ComponentName';

export * from './ComponentName';

export default ComponentName;
```

The first and third lines expose the named default (IDE autocomplete); the second re-exports the rest (types, named
exports).

**Exported props type** named `ComponentNameProps`:

```tsx
export type ButtonProps = {
  label: string;
  onClick: () => void;
};

const Button = ({ label, onClick }: ButtonProps) => { ... };
```

**Co-located tests.** `Component.test.tsx` sits next to `Component.tsx`. What only tests use — a fake platform,
fixtures, shared setup — lives in a `tests/` folder, never beside the code: the builds leave `tests/` out of `dist`, and `checkDistExports` fails one that ships it. (`testing/` is a package's PUBLIC testing
API, `@plitzi/sdk-authoring`'s, not a place for test helpers.)

### Component Rules

**Split large components.** When a render grows, break it into focused sub-components — the signal is distinct visual
or logical blocks that can be named and reasoned about independently, not a line count. Each goes in its own folder
under `components/`; the parent becomes a thin orchestrator.

**At most 2 levels of nesting.** A sub-component may have its own `components/` subfolder, but the components inside
that second level may not have another one.

```
// Correct — up to 2 levels (modules/Space in the builder)
Space/                                    ← root
  components/
    SpaceIssues/                          ← level 1
      SpaceIssues.tsx
      index.ts
      components/
        IssueGroup/                       ← level 2 ✓
          IssueGroup.tsx
          index.ts

// Wrong — 3 levels
Space/
  components/
    SpaceIssues/                          ← level 1
      components/
        IssueGroup/                       ← level 2
          components/
            IssueRow/                     ← level 3, NOT allowed
```

Exception: tiny sub-components (a few lines, self-contained, no logic) do not need their own folder unless reused.

**No inline arrow functions in JSX event handlers.** Every handler is a named `useCallback`. In a `.map()` where each
item captures its own value, extract the item into a sub-component that owns its `useCallback`:

```tsx
// Wrong — inline arrow, new reference every render
<button onClick={() => setOpen(o => !o)} />;
{
  items.map(item => (
    <button key={item.id} onClick={() => onSelect(item.id)}>
      {item.label}
    </button>
  ));
}

// Correct
const handleToggle = useCallback(() => setOpen(o => !o), []);
<button onClick={handleToggle} />;

type SelectItemProps = { id: string; label: string; onSelect: (id: string) => void };
const SelectItem = ({ id, label, onSelect }: SelectItemProps) => {
  const handleClick = useCallback(() => onSelect(id), [id, onSelect]);

  return <button onClick={handleClick}>{label}</button>;
};
```

**No helpers inside component files.** Helpers, constants and utilities go in `helpers.ts` or a `helpers/` folder.
A component file holds the component and its props/types only.

**No ternaries for rendering complex JSX.** Multi-line or structurally different branches become explicit `&&`
conditionals; a one-liner primitive (`{open ? '▲' : '▼'}`) may stay a ternary.

```tsx
// Correct
{
  isLoading && <div className="spinner">...</div>;
}
{
  !isLoading && <div className="data">...</div>;
}

// Wrong
{
  isLoading ? <div className="spinner">...</div> : <div className="data">...</div>;
}
```

### Styling — Tailwind CSS

Tailwind classes for all styling. `style` only for a truly dynamic value (a computed pixel value, a runtime CSS
variable) — never as a shortcut.

Conditional classes with `clsx`, using the object syntax for the logic part
(`clsx('base', someVar && 'extra', { active: isActive })`); never string concatenation or ternaries in `className`.

**No Tailwind string constants** (`const iconBtn = 'w-6 h-6 …'`): inline the classes; if a set is genuinely shared,
extract a component.

### After-change Verification

After finishing any set of code changes, always run:

1. `yarn typecheck` — fix all TypeScript errors before considering the task done.
2. `yarn lint` — fix all ESLint errors (warnings are acceptable).
3. The tests of what you touched; for documentation, the checks in § Documentation.
4. Touched `apps/server`, `packages/sdk-kernel` or `packages/sdk-shared`: `yarn build:dev` there, then `yarn check:server-footprint` — what the
   server loads at start, held to a budget; a module more fails, naming what imported it. One the server uses: raise
   `BUDGET` (`apps/server/scripts/checkFootprint.mjs`) in the same change; one a barrel dragged in: import from an entry
   without it. Left for CI, it reached the maintainer as somebody else's failure every time.

## Platform rules that go wrong most

- **The server reaches data only through adapters** (D16, `docs/en/backends.md`). On Plitzi the chain is
  `plitzi-sdk-server` (data and APIs) → `@plitzi/sdk-server` → the SDK; self-hosted, the deployment's own adapters take
  that first place. A third party's backend — a headless CMS, a customer's SSO, an API, a database — is integrated with
  the seams that exist (connectors, `auth`/`access`, `TenantDirectory`, native tasks), never with a platform change:
  reach for those before proposing a new mechanism.

- **A place is an environment and, apart, a branch of it** (`WorkingPlace`, `@plitzi/sdk-shared/branches`) on every
  surface: GraphQL fields (`placeArgs`, checked once in `guard`), the builder's headers (`x-plitzi-environment`,
  `x-plitzi-branch`) and its requests (`variablesAt`), the space's live events (`place`), the kernel's adapters, the
  MCP (`Env`), the CLI and the REST API — read with `readWorkingPlace`, one reading and one set of refusals.
  `branch:<name>` (`DocumentsKey`) is only the key a store keeps a branch's documents by: made with `documentsOf`
  where a store reads or saves, read back with `placeOfDocuments`, never sent nor said. A branch made from another
  environment is `BRANCHES_FROM` grown, never a second way of saying a place.
- **Under maintenance nothing of a space runs** — the deployment's (every space) or a space's environment (its owner's):
  looking at pages passes for whoever may, running never does. A new way to start a space's code goes through
  `runAction` (which refuses it, `reason: 'maintenance'`) or asks `maintenanceRefusal` (`sdk-actions`
  `engine/runtime/maintenance.ts`) before it starts — a function's route, a job and a schedule each do.
- **A template is what an author wrote, run once; what it answers is data.** Never render text that holds a value read
  at run time — a visitor's text is in it, and a `{{ … }}` they typed then runs: `ctx.fetch` rendering a request sent
  a credential's token, and a step param read again printed other people's records. A secret is placed by a field of
  its own (`credential: { headers, query, form }`), never by a template over the request.
- **A library package exports its root and its folder barrels, nothing else.** `exports` is `"."` + `"./*"`, each
  leading with `@plitzi/source` (`src/index.ts`, `src/*/index.ts`) before `dist`. Another package reaches a module only
  through its folder's `index.ts`: add the file there (`export *`), or give it a folder of its own when that barrel
  would drag React, Node or an optional peer where it is not wanted (`plugins/bundle`, `project`,
  `elements/declarations`). A type in a public signature leaves through a barrel too, or consumers get `TS2883`.
  `scripts/workspaceBoundaries.test.mjs` (sdk-shared) holds the shape, the declared deps, the acyclic package graph,
  no value-import cycle inside a package (a TDZ waiting to happen) and sdk-shared's root as types only; after a
  build, `yarn check:dist-exports` proves every barrel in `dist` exports what its source does (rollup drops re-exports
  silently; CI runs it after `build:prod`).
- **What only the builder shows lives in a package's `src/builder/`**, imported from `@plitzi/<package>/builder`
  (`sdk-style`: the inspector; `sdk-variables`: the lists and forms; `sdk-elements`: the settings panels). The root is
  what a page and a server load — on Node nothing is tree-shaken, so a panel exported there runs at every boot.
- **`apps/server` leans one way**: `hosts/` (a whole server for one use: a project's page server, the authoring host)
  build on `core/`'s composition root (`createServer`), which assembles `modules/`, which use `core/`'s primitives.
  `src/layers.test.ts` holds it.
- **The workspace checks against sources, never `dist`.** The editor, typecheck, typed lint, every Vitest config and
  the builder/SDK dev server resolve `@plitzi/source`; declaration builds turn it off. The examples are a customer's
  projects and read the published shape (`examples/tsconfig.base.json`). A new test config must resolve it too.
- **A package imports only what it declares.** Portals hide undeclared dependencies (0.37.3 broke consumers without
  `@apollo/client`); nothing with an optional peer in a root barrel.
- **sdk-shared's server folders reach no React, React DOM, nexus or plitzi-ui** (`src/serverSafe.test.ts` lists them):
  they are optional peers of it, which a server does not install. What draws or holds a store goes in a `react` folder
  of its own (`<area>/react`, `react`, `store`), never beside what a server imports from the same barrel.
- **What a request brings is compared with a secret by `sameSecret`** (`@plitzi/sdk-kernel/secrets`), never `===` nor a
  `timingSafeEqual` of one's own; and a plain object is told by `isRecord` (`@plitzi/sdk-shared/helpers`; the kernel's
  and the isolates' code hold theirs, which take nothing from another package).
- **A built-in element's type is a name plugins share**: a new one takes it from any plugin of that type, whose
  documents the linter then reads as the built-in's (Pizarra's own `countdown` met the core's, and its seed was renamed
  `sessionTimer`). Before naming a built-in, grep the seeds' and examples' plugins for the type.
- **`light-dark()` needs a declared `color-scheme`**: the build turns each into custom properties that only a declared
  scheme switches on (`plitzi-sdk.scss` declares `:root` light, then the classes and the dark media query). A
  default written with it and checked only in dark is checked half: `colorScheme.test.ts` (apps/sdk) holds the base.
- **Runtime contexts use `sharedContext(name, default)`** (`@plitzi/sdk-shared/react`), never
  `createContext`: the builder bundles its own runtime while remote plugins import `@plitzi/plitzi-sdk` through the
  import map, and only a shared registry lets both see the same context. Shared by name, a context the builder's host
  page provides reaches the canvas too: the builder's providers set each one the canvas must not read from its host —
  `PluginsContextProvider` sets the `ElementRegistry` absent, or Preview drew none of the space's plugins.
- **`previewMode` is on for every published page** — off only while the builder edits. Whether a page is the builder's
  canvas is `render.builder`; whether it owns the browser's address, also `enclosed`, the render mode and an embed
  (`ownsAddress` in the SDK's `NavigationProvider`). Read as "the builder", `!previewMode` held nothing on a live page.
- **Plugins must behave in the builder**: inert outside preview (`settings.previewMode`), and never the global
  `window`/`document` (plugin JS runs in the builder's realm, its DOM in the canvas iframe) — use the node's
  `ownerDocument.defaultView` or `utils.getWindow()`. The exception is an object that never joins the page and that a
  library of the plugin checks with `instanceof` (a canvas handed to MapLibre as a texture): made by the frame, it is
  no `HTMLCanvasElement` in the builder's realm — Meridian's globe broke on it — so the plugin's own `document` makes it.
- **nexus `StoreProvider` without `inherit` is isolated**: one that overrides a key uses `inherit="live"`.
- **Every element has a `Settings.tsx`** registered in `sdk-elements/src/elements/settings.ts`, even an empty one.
- **sdk-authoring is defensive**: every field validated at runtime against its declaration, refusals say exactly what
  to write instead (did-you-mean), the skill's recipes author with zero warnings (`recipes.test.ts`). After
  tightening, author the `plitzi-sdk-server` seeds and the examples to separate false positives from real bugs.
- **What a page waits for is `awaitedServerElements`, not `collectServerElements`** (`sdk-shared` `schema/serverElements.ts`):
  a deferred server element (`defer: true`) is asked by the browser after the page went out, so whatever the server
  writes before that — the head, the status, a template — reads only the awaited ones. `collectServerElements` is every
  server element of the page, for what asks by id. An awaited one can still be sent after the page (`RSC_DEFERRED`,
  past `rsc.deferAfterMs`) unless the head reads it (`headServerElements`): a new page attribute the server evaluates
  before the page leaves goes into its `PAGE_HEAD_ATTRIBUTES`, or it may read a section the page went without.
- **What works and should be changed is advice, never a warning line** (`serverLog.advise`, `sdk-kernel/log`): a code, what
  it is and its `fix`, said once and counted. A project's terminal lists it, `/health` answers it while developing and
  `plitzi doctor` reads it there. A doctor's error or warning without a `fix` does not compile, and neither does a page
  check's code.
- **A new project starts healthy**: what `plitzi create` writes authors with no warning and no suggestion, and `plitzi
  doctor` finds nothing in it — each template, each mode (`apps/cli` `scaffold/healthy.test.ts`, `e2e/tests/server/created`,
  which runs the CLI packed as it is published). A new suggestion or advice a template earns is answered in the template,
  never hushed; a template's files are read as a folder (`sdk-authoring` `spaces/index.ts`), never listed by hand.
- **One linter, four consumers**: a document rule goes in `packages/sdk-authoring/src/schema/lint/` and is seen by
  `authorSpace`, the MCP, the builder's Space check and the publish gate. One test per code (a meta-test enforces it).
- **A sketch never writes to the space**, and every sketch write — the builder's, the server's, an agent's — goes
  through `applySketchOperations` (`sdk-authoring` `sketch/`): the builder applies a change itself first with the same
  function, so what it shows is what is kept. Its words are one set — sketch, page, layer, object, flow, note,
  reference — never "canvas", "board" or "frame" (`docs/en/sketches.md`).
- **A generated project's `package.json` names commands, never their flags**: what Node needs to run the server is in
  `plitzi-server` (`apps/server/src/launch.ts`), so a change to it reaches every project with the package. The server's
  own folders are one list, `SERVER_CODE_DIRS` (`sdk-shared/project/paths`): what restarts it, and what never re-authors.
- **A snippet is authored in a space of its own**, whose one page is scaffolding: the classes and page ids of the space
  it goes into are said to authoring (`declaredClasses`, `declaredPages`), never declared again — `addSpec` passes the
  space's classes; declared in `classes`, the space's own would be replaced.
- **A warned code may hold publishing** (`holdsPublishing`, `image-without-picture` first): written and warned by
  authoring, listed with the errors by `spaceIssues` — what the publish gate reads.
- **A preview with operations applies them to the space whole** (`adapters.space.editableDocument`): a render's
  `document` may carry only its part of the style, and operations on it failed.
- **Four checks, never confused**: `author` (the document), `lint` (how the source is written), `check` (a rendered
  page), `doctor` (the CLI project, never the space). Each report states its scope and names the others.
- **An MCP tool answers in one JSON reply** (`enableJsonResponse`, stateless): it cannot send progress, so a call that
  waits stays under what clients and gateways hold a request for (`ACTIVITY_WAIT_MAX_SECONDS`, 50 s), and a tool that
  reads none of the space declares `documents: false` so the host loads nothing for it.
- **The MCP shows the agent everything it can write.** A new capability goes into the op schema + guide even if the
  token budget test fails (raise it and say so; trim redundancy, never what is missing). `tests/guide.test.ts` fails
  when an op, resource or global source is missing from the guide.
- **The style vocabulary is what the StyleInspector edits** (`styleConstants`, `@plitzi/sdk-shared/style`): a property
  joins it only with its control in the inspector — never because a run asked for standard CSS the list lacks, which
  is the space's `customCss` (`css-property-unknown` says so). A list no person can edit back is kept up by hand.
- **StyleInspector** (`packages/sdk-style`) is where users spend their time: a redesign changes presentation, never the
  surface — inventory every control per category before, and walk the inventory after.
- **Plitzi's mark is one drawing** (`plitziMark.ts`, `@plitzi/sdk-shared/schema`: its three pieces, their tones,
  `plitziMarkSvg`/`plitziGlyphSvg`), and every surface draws it from there: the favicon of a space that names none
  (`DEFAULT_FAVICON`, whose address carries the drawing's fingerprint, `PLITZI_MARK_VERSION`, so no cache keeps an old
  one), the builder's bar, a static deploy, and plitzi-sdk-server's spaces (its `plitzi-mark` component) and mail. Never
  copy a path of it into another file; a new drawing is redone in the mail's raster there (`scripts/email-mark.ts`).
- The builder loads **Font Awesome 7** (FA6 names render empty). A builder notice is `Notice`
  (`modules/App/components`: one size, soft, `info`/`caution`/`danger`/`success`, announced) — never plitzi-ui's
  `Alert` directly, and red only for what broke.
- **A builder panel is built from the same pieces** (`modules/App/components`): `PanelToolbar` (its search — `PanelSearch`
  — and its one primary action, top right: a "+" beside a search, its name alone), `ViewTabs` (every tab row: the
  segmented theme, real tab buttons, room for a needs-a-look mark), `EmptyState` (`size="panel"` in the sidebar),
  `ViewSection`/`ViewPage` in views that take the canvas' place. Labels in sentence case ("New variable"), no action
  pinned at a panel's foot; what else the panel makes is a named icon beside the "+" (`secondary`). Icon buttons that
  belong together are a `ToolGroup` of `ToolButton`s — 28 px squares a keyboard reaches — never plitzi-ui's `IconGroup`,
  whose icon is 16 px to aim at and, drawn as an SVG, no button at all. A checkbox is plitzi-ui's `Checkbox`: a bare
  `<input type="checkbox">` has no border here, and unchecked it is not seen. Words are 11 px or more
  (`typeScale.test.ts`).
- Design tokens of Plitzi's own UI live in plitzi-ui's `theme.css`, **never** in `apps/sdk/src/assets/tailwind.css`
  (it ships on every customer page).
  Paint the UI with its semantic tokens, never a shade: grounds `bg-ui-backdrop` / `-panel` / `-raised` / `-hover` /
  `-active` / `-overlay` (what opens over the rest: a modal, a menu, a dropdown — a floating panel is a panel) / `-field`, lines `border-ui-line` / `-line-strong`,
  text `text-ui-fg` / `-fg-muted` / `-fg-subtle` — each defined for both schemes, so no `dark:` partner is written. A
  raw `zinc-*`/`gray-*` is for what is deliberately one colour in both (a code block, a swatch). The builder's root sets
  its own text colour: it is mounted in a host page, whose colour would otherwise leak in.
- **plitzi-ui depends on no other Plitzi package**: the helpers it has in common with `sdk-shared` are its own copies,
  kept on purpose. A fix to one is made in the other; never import one to spare the other.
- An editor that shows several documents takes `key={document}` (own undo history).
- **plitzi-ui's `useStorage` keeps a value in an effect after the render**: one set by a component that leaves in the
  same render — a section switched for another, a modal closing — is never stored. Where one part of the builder tells
  another where to open, the always-mounted part keeps it (`SidebarPanelOpener`, `openPanel('settings', { section,
  domain })`); a Settings link from Security opened Domains on its list for that. And `localStorage` is every tab's:
  `useStorage` follows it across tabs, so what is one tab's own — its open panels — is kept in `sessionStorage` under
  `builder-tab` (`App/helpers/activeView.ts`); another tab opening a panel took this one's sketch back to the canvas.
- **Controls side by side are one height, on plitzi-ui's scale** (26 / 32 / 38px at `xs` / `sm` / `md`; the
  header's are 32px, `sm`): a pill or badge beside buttons takes the buttons' size, never a height of its own.
- **The builder's modals are drawn inside its providers** (a `ModalProvider` in `AppContainer`): one opened from the
  outer `AppProvider`'s read none of them — Publish's links opened nothing and its review actions never showed.
- **The builder sets its own type size and leading** (`assets/index.scss`, `1rem`/`1.5`), as it sets its colour: mounted
  in a host page it took the host's — Plitzi's builder page set 24px lines, and every `text-[11px]` stood twice its
  height. A label that needs other leading says it (`leading-*`); never fix one panel against an inherited value.
- **What observes the canvas's page lets go in `useLayoutEffect`**: a `useEffect` cleanup runs a paint after the commit
  that took the canvas away, and a `ResizeObserver` still on an element out of the page is a `ResizeObserver loop` error.
  And nothing sizes the canvas from an observer: it is CSS (`canvasSizeOf`). The e2e guard fails a spec on either.
- **Every code editor of the builder's panels is `size="xs"`** — plitzi-ui's `CodeMirror` defaults to its largest;
  `apps/builder/src/editorSize.test.ts` fails one written without it (sdk-elements' and sdk-style's panels too).
- **The Functions panel's lists are the code, read** (`editor/source.ts`, `describeSource`), never a store of their own:
  what the reader cannot follow without running it (a call, a spread of one, a computed host) is said as unreadable
  and listed as last saved — read as none, the panel went from the saved tasks to 0 as it opened.
- **A space's data is `@data/<file>`** (`DATA_ALIAS`, `@plitzi/sdk-shared/project/paths`) beside its path
  (`../data/<file>`), for what a type says: the project's tsconfig and the builder's editor map it; the functions' build
  never resolves a type, and refuses importing the data's value either way, naming `ctx.data`.

## Local packages from other repos (portals)

`@plitzi/plitzi-ui` and `@plitzi/nexus` come from npm. `resolutions` in the root `package.json` may point one at
`portal:../plitzi-ui` or `portal:../nexus` while an unpublished change is being tried — **check, never assume**. With a
portal: build the other repo (`yarn build:dev`), restart Vite with `--force` (optimizeDeps serves the old dist), and
keep `resolve.dedupe` for react (+ `@codemirror/*`, `@lezer/*` for plitzi-ui) or you get two Reacts. When the maintainer
publishes, raise the ranges, remove the portal and `yarn install`. `plitzi-sdk-server` may portal packages of this
repo the same way: after changing a package it consumes, `yarn build:dev` (and `build-vendor:dev`) here.

## Releases

All public `@plitzi/*` packages release together at one version (`.changeset/config.json` `fixed`). Add notes to the
pending `.changeset/release.md` (`@plitzi/cli` alone, every package's notes) under the right `## <area>` heading — never
a new changeset file per change; `.changeset/release-packages.md` names the other packages and points at the CLI's
`CHANGELOG.md`. After a release, create both again. Private workspaces (examples, e2e) are
never versioned. See `docs/en/releases.md`.

A release that changes something a project's own source counts on — a name, an import, a default — ships its migration
in `apps/cli/src/migrations/changes/`, one file each (`docs/en/releases.md` § A change a project's source has to follow).

A release that changes a table a store makes — the account store's (`sdk-kernel/src/mysql/schema.ts`), the MySQL job
queue's and kv's (`sdk-actions/src/mysql/schema.ts`) — adds a step, never edits a released one: append-only, versioned,
each statement safe to run twice (`addColumn`, `addIndex`), and the package's `schemas` constant raised with it (the CLI
reads it). A step that only adds keeps older builds running against it; one that drops or renames what they read is
released in two and marked `breaks` — a rollback past it is a restore, said in its release note. The stores migrate as they open, or refuse behind their build naming what to apply; `/health` says where
each stands and `plitzi upgrade`/`doctor` read it, so an upgrade is a restart and never an "Unknown column".

Before publishing, `plitzi-sdk-server`'s seeds are run against the unreleased packages (portaled): the docs' guides and
Academy lessons are seeds, and fail there first (`docs/en/releases.md` § Publish a release).

## Testing gotchas

- Tests that go through the outbound fetch guard mock DNS (`vi.mock('node:dns/promises', …)`); CI has slow/no DNS.
- Multi-worker (fleet) tests start every worker and wait until all listen (`startServing(n)`); loops that ask workers
  are bounded by time, never by a request count. Fix the helpers, not one test.
- A test listens on `await unusedPort()` (`@plitzi/sdk-kernel/http`): a free port BELOW the ephemeral range. Never a fixed
  number nor `listen(0)`'s — another worker's outgoing connection takes ports from that range, and the listen then
  fails `EADDRINUSE` (a server without `onListenError` ends the process).
- A sleep is safe only where lateness helps (TTL past expiry); where an upper bound must hold, wait on the event.
- `e2e/mock/graphql.ts` answers `true` to unknown operations: a new query the builder reads on boot needs a handler,
  and so does a mutation that answers an element or a list (`true` written in its place took the builder down).
- The builder's GraphQL answers a field left out as `null`, never `undefined`: a list a type declares optional
  (`mentions?: CommentPerson[]`) arrives `null`, and a default parameter (`= []`) does not catch it — read optional
  fields from the API with `??`/`?.`/a check that takes `null`, and test with what the API answers (one message
  without mentions took the whole builder down).
- The builder's look is compared with kept pictures (`e2e/tests/builder/looks.spec.ts`, macOS only: CI skips it). A change
  meant to show there takes them again (`--update-snapshots`), each looked at and committed with it.
- A form's test in jsdom that never presses its submit button in a browser misses the browser's own refusal: an empty
  `required` field that is not the form's (a row that adds one) kept a credential from ever being saved.
- The mocked backend keeps one state per `mockSpace`, and specs run at the same time: a test that saves takes a space of
  its own, or another counts what it saved.
- `--repeat-each` on specs whose `beforeAll` runs a skip-mode action needs `--workers=1`.
- A process a test starts through a shell (`spawn(cmd, { shell: true })`) is the shell's CHILD on Linux — `sh` is dash,
  which does not exec into the command as macOS's does: `child.kill()` leaves it running, and the CI's vitest worker
  that holds its output never ends (the CLI's job hung six hours). Stop it with `stopTree` (`apps/cli/src/copies/processes.ts`),
  or spawn with `TREE` and stop the group. Vitest's `Timeout terminating forks worker for <file>` names the file.
- Lint is the package's `yarn lint`, never `eslint <files>` from a script: a file-by-file run printed nothing where the
  package's found eight errors.
- After narrowing a type, lint without eslint's cache too (`npx eslint ./src` in each package): the packages lint with
  `--cache`, which never reads again a file whose text did not change, so a typed rule a narrower type now trips there
  (`no-unnecessary-type-conversion`) stays green locally and fails CI.
- The CLI run from its source (`node --import tsx apps/cli/src/index.ts …`) breaks a function handed to
  `page.evaluate` that declares a named function inside (`const load = () => …`): tsx wraps it in `__name`, which the
  page has not (`ReferenceError: __name is not defined`). Try anything a browser runs with the built CLI
  (`yarn build:dev`, `node apps/cli/dist/index.js …`).
- A function handed to `page.evaluate` reads nothing of its module — no CLI helper (`projectRun`), no constant not
  passed as its argument — and a `.catch(() => undefined)` around it swallows the `ReferenceError`: `spaceFailureOn`
  never recognised the server's error page for that. A jsdom test that calls the function directly passes; remake it
  from its text in a context of its own (`vm.runInNewContext`, `page/check/spaceFailure.test.ts`) and it fails as the
  page does.
- `apps/cli/src/commands/runs/runs.test.ts` starts the CLI as a process, which imports the other `@plitzi/*` packages from
  their `dist`: a new export of `sdk-shared` fails all of it (`does not provide an export named …`) until
  `yarn build:dev` there — vitest's own run reads the source and passes.
- A skill's Markdown table is never reformatted with `prettier --write`: it pads every cell to the widest, and the
  file's token budget (`skills.test.ts`) went 200 tokens over on one cell made longer.

## Documentation — one owner per fact

The same behaviour is described to several readers in several places, and every place grows. Two that disagree
cost more than one that is missing: an agent reads both, cannot tell which is right, and writes the wrong one. So
every fact has ONE owner that states it in full; every other place says it in a line, points to the owner, or is
generated from it.

| Surface                                          | Reader                                             | Owns                                                                                     | Where                                                                                                                                                       |
| ------------------------------------------------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The code                                         | everyone                                           | what is true: behaviour, defaults, names, messages                                       | `AUTHORING_CODES` (`sdk-authoring/src/schema/codes/`), the `explain` catalogues, JSDoc, constants (`MOTION_*`, breakpoints)                                 |
| Authoring skill                                  | an agent writing a space in code                   | how to write a space                                                                     | `packages/sdk-authoring/skills/plitzi-authoring/` — `SKILL.md` (rules), `CHEATSHEET.md`, `reference/*` (one subject each), `recipes/*` (whole tested files) |
| CLI skill                                        | an agent using the CLI                             | what each command is for, when to use it                                                 | `apps/cli/skills/plitzi-cli/`                                                                                                                               |
| `AGENTS.md` of a generated project               | an agent in a generated project                    | that project's port, data, checks — and the few rules that go wrong most, in a line each | `apps/cli/src/scaffold/project.ts`                                                                                                                          |
| `AGENTS.md` of a repo                            | an agent working on Plitzi itself                  | how we work and that repo's traps                                                        | this file (owner of § How we work) and the other four repos'                                                                                                |
| CLI README                                       | a person                                           | every command and option                                                                 | `apps/cli/README.md`                                                                                                                                        |
| MCP guide                                        | an agent editing a live space through JSON ops     | the ops and their JSON shapes                                                            | `apps/mcp/src/modules/mcp/helpers/guide/`                                                                                                                   |
| `docs/en`                                        | a contributor                                      | why it is built the way it is, internals                                                 | `docs/en/*.md`                                                                                                                                              |
| Package READMEs                                  | someone configuring a package                      | its configuration (`createServer` options…)                                              | `apps/server/README.md` and the rest                                                                                                                        |
| Docs reference (`docs.plitzi.com/reference`)     | a public user of Plitzi                            | the product, explained                                                                   | `plitzi-sdk-server/prisma/seeds/spaces/platform/docs/pages/docs-*.ts`                                                                                       |
| Docs guides and architecture (`docs.plitzi.com`) | a person getting Plitzi running, or deciding on it | nothing: the order, the picture, the checks — each fact a link to its owner              | `…/platform/docs/pages/docs-guide-*.ts`, `docs-architecture.ts`                                                                                             |
| Academy (`docs.plitzi.com/academy`)              | a person learning Plitzi                           | nothing: the order to learn in, and a tested project (`academy/cafe-lumen/`)             | `…/platform/docs/shell/levels.ts`, `pages/academy-*.ts`                                                                                                     |

Rules:

- **Change the behaviour, then every surface, in the same change.** Before finishing, search all of them for the old
  name, value or wording (this repo and `plitzi-sdk-server`'s website pages) and fix each, or delete what restates it.
- **Code is the source of truth.** Read the code before writing what it does — follow the chain down to the hook that
  produces a shape before stating it. When a doc and the code disagree, decide which one is wrong — when the doc
  describes what should happen, fix the code, not the doc.
- **Generate before you repeat.** A list the code already has (codes, presets, elements, steps, options) is generated
  or checked against the code (`authoringCodesTable`, `generate:authoring-errors`, `explain`, `motionProblems`),
  never typed out again. A table of codes in prose names only the codes of its own subject.
- **Restate in one line, with the owner's words.** Outside its owner a rule is a sentence and a pointer, using the same
  terms and the same example; never a second explanation of its edge cases.
- **Messages are documentation.** A refusal, a warning, `explain` and a CLI line are read before any page: they say
  the fix in the terms the docs use, and a hint applies to the field it is about. An option a message tells of is
  written with its command (`plitzi task next --role lead`, never `(--follow)` alone): `apps/cli` `program.test.ts`
  holds every command a text names — the CLI's, the builder's, the servers' and the packages' — to the CLI as it is, and
  fails an option in the run library's texts with no command before it — a retired option once lived on in five hints no
  check could see, and a renamed command in two panels of the builder.
- **Budgets are part of the design.** Skills are held to token budgets (`apps/cli/src/scaffold/skills.test.ts`, which
  owns the numbers: a core `SKILL.md` — what it is for, the rules that go wrong most, a table routing each task to its
  one file —, a `CHEATSHEET.md`, a reference, a recipe). Over budget, cut what another surface owns — never the rule
  itself; a skill is precise first, and a rule said whole raises its budget, with why beside the number.
- **Run the checks the docs have:** `apps/cli` `skills.test.ts` (budgets, links), `packages/sdk-authoring`
  `recipes.test.ts` and `codesPage.test.ts`, `apps/mcp` guide tests, and in `plitzi-sdk-server`
  `yarn vitest run prisma/seeds/spaces/platform/website` (`docsAccuracy.test.ts`: imports resolve, links exist, the
  catalogue is whole).

## Work Preferences

- Incremental changes: share file → analyze → propose → implement.
- Always confirm the API/interface before implementing changes to it.
- Do not modify anything beyond the target of the change.
- After finishing, update this file with new learnings when applicable.
- Tests: exhaustive edge cases, re-renders, memory leaks, performance.
