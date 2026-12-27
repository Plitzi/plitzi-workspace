# Browser tests

One Playwright for the whole monorepo, cut into categories you can run on their own.

```bash
yarn e2e:install               # download the browser (once, after cloning)
yarn e2e                       # everything but the examples
yarn e2e --project=server      # one app — and only the servers it needs
yarn e2e --project=examples    # the examples, only ever on request
yarn e2e --list                # what exists, without running it
```

Nothing has to be running first: every category declares the servers it needs and Playwright starts them. One
that is already up gets reused.

## Seeing it happen

| Command | What you get |
|---|---|
| `yarn e2e:ui` | **The one to reach for.** Playwright's UI: pick tests, watch them run, step back through every action with the DOM as it was at that moment |
| `yarn e2e:report` | The last run's report, with screenshots and traces |

Everything else Playwright can do is a flag on `yarn e2e`, not a script of its own: `--headed` for a window you
can watch, `--debug` for the Inspector, `--list` for the test list. There are four `e2e` scripts because four is
what cannot be expressed as a flag.

> **Launch the UI scoped: `yarn e2e:ui --project=server`.** Opened with no project, Playwright's own project
> filter starts on a single one — the panel shows two files and looks broken rather than filtered. The filter
> itself is behind the collapsed chevron at the top left, next to `Status: all  Projects: …`; ticking the apps
> you want there does the same thing.
>
> The examples' servers are never started unless asked for: `yarn e2e:ui --project=examples` brings them up when
> they are what you are working on.

### The `warm-up` project

Every category depends on one setup test, so it runs first and you will see it in the list. It loads each Vite
dev server once: Vite transforms every module on the first request for it, and on a busy machine that is longer
than a spec waits. It is a setup project rather than a `globalSetup` because only the setup project also runs in
UI mode.

### A dependency found late fails the run

Vite bundles a dev server's dependencies before it listens — the ones it can see. One it finds later, because a
spec opened the panel that imports it, it bundles then, and **reloads every open page**: the spec that breaks is
whichever ran beside it, now and then, and more on a busy machine. So the launcher reads each dev server's log and
`globalTeardown.ts` fails the run on such a find, naming the server and the dependency. The fix is one line: the
file that imports it, in `optimizeDeps.entries` of that server's `vite.config.ts`.

## Categories

**One per app, sub-categories inside.** The top level answers *which app is this about*; the level below answers
*which part of it*. A flat list of every feature stops being readable long before it is complete.

| Category | App | Sub-categories | Runs against |
|---|---|---|---|
| `sdk` | `@plitzi/plitzi-sdk` | `rendering`, `bundle`, `viewports`, `theme` | harness + the built bundle |
| `server` | `@plitzi/sdk-server` | `ssr`, `rsc`, `preview`, `auth`, `actions`, `flags`, `workers`, `plugins`, `fromSpace` | e2e server + auth server + action server + mail sink + the CLI's projects |
| `mcp` | `@plitzi/sdk-mcp` | `endpoint` | e2e server |
| `builder` | `@plitzi/plitzi-builder` | `boot` | its own builder on 47180 (mocked backend unless a token is exported) |
| `cross` | — more than one | `parity`, `agent`, `auth` | harness + both servers |
| `examples` | — onboarding, on request only | one per example | the examples |

Both levels are addressable, and a category starts only the servers it declares:

```bash
yarn e2e --project=server            # the whole page server
yarn e2e tests/server/rsc            # one part of it, by path
yarn e2e --project=server tests/server/auth
```

**Every server starts at once.** Playwright starts a `webServer` list one entry after another, so the first spec
used to wait for the sum of every boot — fifty seconds for twenty-six servers. The config gives it one instead,
`launch.ts`, which starts the selected servers together and says it is ready once all of them listen: the wait is
the slowest boot alone. Each server's stdout is dropped unless `E2E_SERVER_LOGS=1`; its stderr is kept, prefixed
with its id. Each runs as one process (`SDK_SERVER_WORKERS=1`) unless its own config asks for more — `workers-server`
does — and one that stops while the run needs it is said, with its exit code or signal and what it said last: its
specs alone only see a refused port.

**A port already taken is reused only when it is this repository's.** A server left running from an earlier run, or
your own dev server, is used as it is. One running from another folder is refused before any spec runs, with its
folder and pid — it used to be tested as if it were the app, and failed every spec of it on a timeout with a
screenshot of somebody else's site. On CI every port must be free.

**The long chain goes first.** `examples` holds the one serial spec — replicas sharing a queue, waiting out a cron
minute and a lease — so when it is asked for it is listed first and the rest runs beside it, rather than after
everything else.

**`cross` is the one that earns its keep.** Most of what breaks in this repo breaks *between* two apps: the client
and server render paths disagreeing, a token minted by one package that another will not accept. Those failures
are invisible to every category above it.

## Where the tests run

Two surfaces, both owned by this package. That is deliberate: the examples are written for a person, and a spec
that needs RSC and preview at once would have to bend one to get them — which breaks what that example exists to
demonstrate.

- **`harness/`** — a page that renders whatever schema a spec hands it, with no server at all:

  ```ts
  await openHarness(page);
  await renderSpace(page, minimalSpace({ heading: 'anything' }));
  ```

  Open it by hand too: `yarn workspace @plitzi/e2e start` → <http://127.0.0.1:47120>. It is also the fastest way
  to look at a reported schema without a backend, an account or a fixture file.

- **`bundle/`** — the SDK as npm ships it (`apps/sdk/dist`), loaded by a plain page with an import map and rendered
  by `render()`, behind a static server that answers 404 to anything else — what a person who installs the SDK
  gets. `window.plitziBundle.render(container, params)` draws a space; needs `build:prod` and `build-vendor:prod`.

- **`server/`** — a page server with everything on at once: pages, RSC (with its three probe elements), draft
  preview and the MCP endpoint, on <http://127.0.0.1:47130>. Its space lives in memory, so a write through MCP is
  visible to the run and never touches anything on disk. `yarn workspace @plitzi/e2e start:server`.

- **`server/authServer.ts`** — the same, with people in it, on <http://127.0.0.1:47131>: real password hashing, a
  session per account, and a space carrying both ways a site keeps a visitor out — two pages sharing `/` that
  differ by `accessLevel`, and a protected `/account` that redirects a guest to `/login`.
  `yarn workspace @plitzi/e2e start:auth`.

- **`server/actionServer.ts`** — a page server wired for **actions and nothing else**, on
  <http://127.0.0.1:47132>: no connectors, no `space.rscData` of its own, no plugins. Its own process precisely
  because what it is about is what it does NOT have — the one above supplies its own RSC adapter, which is the
  case where the server stops assembling one, so it can never show that a space with only actions still resolves
  its server elements. Its space also holds an SMTP credential, so `email.send` is checked the whole way out.
  `yarn workspace @plitzi/e2e start:actions`.

- **`server/flagsServer.ts`** — a space switched by feature flags, served twice: on <http://127.0.0.1:47140> with
  debugging authorized, so a tester's forced flags (the `plitzi_flags_<port>` cookie, the dev tools' Flags tab) are
  honored, and on <http://127.0.0.1:47141> without it, where the same cookie must change nothing. Both set the
  deployment's own flag layer (`createServer({ flags })`), one of them undeclared on purpose.
  `yarn workspace @plitzi/e2e start:flags` / `start:flags-no-debug`.

- **`server/pluginServer.ts`** — a plugin package exactly as `plitzi create --plugin` writes it, built by the CLI and
  published on a host of its own, loaded by a page from its manifest. On <http://127.0.0.1:47138> (the plugin's host on
  5308). `yarn workspace @plitzi/e2e start:plugin`.

- **`server/fromSpaceServer.ts`** — a space taken out with `plitzi create --from`: a small platform of its own on 5309
  answers the export (`server/fromSpace/source.ts` is the code it keeps), the built CLI writes the project into
  `.artifacts/from-space` — inside the workspace, so it runs on the workspace's packages — and the project's own
  `src/main.ts` serves it on <http://127.0.0.1:47139>. `yarn workspace @plitzi/e2e start:from-space`.

- **`server/mailSink.ts`** — the SMTP server the suite's spaces send through: SMTP on `127.0.0.1:47134`, and what
  it kept on <http://127.0.0.1:47133/messages?to=…>. A real server rather than a stubbed transport, so a spec reads the
  message a mail client actually built; it keeps everything in memory and delivers nothing. 47134 and not 1025, so a
  Mailpit left running for development never stands in for it. Specs read it with `mailFor(uniqueRecipient(…))`
  from `helpers/mail.ts`. `yarn workspace @plitzi/e2e start:mail`.

`spaces/` holds what they render: `sampleSpace()` is the one the examples ship (so these specs and a reader see
the same thing), `minimalSpace()` is two elements and a stylesheet for when a spec is about one thing and thirty
elements around it would only add thirty possible causes to a failure, `authSpace()` is the four-page space the
`auth` category walks, and `actionSpace()` is two server-driven providers — one fed by an action, one naming a
producer the deployment does not have.

> The account store keeps **one session per account**, as a real one does. That is why `tests/auth` runs serially:
> two tests signing in as the same person in parallel would each quietly retire the other's session.

The `examples` category is the exception, and its job is narrower: **an example a new user is told to run is a
promise**, and that category is how to check it. Nothing else depends on the examples, and they are not part of the
workspace's own checks: no `yarn e2e`, `yarn test`, `yarn lint` or `yarn typecheck` from the root — nor CI — runs
them. `yarn e2e --project=examples` does, when an example is what changed.

## What a spec asserts

Two layers, in the order a failure is most useful to read:

1. **Content** — the text a reader was promised, through the accessibility tree.
2. **The page is whole** — `expectPageWhole(page, space)` from [`helpers/harness.ts`](./helpers/harness.ts), which is
   `inspectPage` from `@plitzi/sdk-authoring`: every element the space owes on that page present and visible (by the id
   the declaration gave it, so it cannot drift from what it checks), images actually loaded, nothing scrolling
   sideways, no text painted in the colour of what is behind it. One assertion, and a failure prints every problem with
   the element and the reason (`display:none on "panel"`). A page whose space is not in hand — an example's own server —
   gets the page half through `expectVisuallyHealthy`.

> Address an element by its handle — `el(page, space, QUERY_IDS.title)` — never by class or by `data-id`. Classes are
> derived from the rules and change with them; `data-id` is **server-side only** (it exists so hydration can find what
> the server rendered), so a check written against it can only ever pass against SSR. `data-plitzi-el` is in both.

### Writing a space for a spec

Every space in `spaces/` is **authored** with `@plitzi/sdk-authoring`, never written as JSON, so a fixture is held to
the same validation as a real space: a binding to a source that does not exist, a flow on a trigger the element never
fires, an attribute the element does not read — each is refused before the spec runs, rather than making it pass for
the wrong reason. `singlePageSpace(body)` is a space with one page and nothing else; `withElement(space, id, patch)` is
the same space with one thing different. A fixture that breaks a check on purpose (the runtime's answer to a document
no author would write is the subject) names the break with `allow` — see `spaces/unaskedQueries.ts`.

**No run touches the public internet.** The sample space points its logo at `cdn.plitzi.com` and the server
template pulls Material Icons from Google Fonts; both are answered locally by a fixture. What a spec asserts is
that the SDK rendered an image and the browser could load it — not that somebody else's CDN is up — and a runner
with no egress would otherwise never go green.

On top of that, **every spec fails on a console error or an unhandled rejection**. React turns a failing effect
into a console error and keeps the last good tree on screen — the exact bug that renders correctly and is broken.
A spec that has read its noise and accepts it says so:

```ts
test.use({ allowedConsoleErrors: [/third-party script/] });
```

## Seeing every step

Two things make a run watchable rather than merely green.

**Traces are recorded for passing tests too** (locally — CI keeps only failures). The trace carries the DOM at
every action, which is what Playwright's UI replays in its right-hand pane. Kept only on failure, a test that
passed leaves nothing to replay and the pane sits on `about:blank`, which is what an invisible run looks like.

**Named steps leave pictures.** The `step` fixture wraps a piece of a test: it becomes its own entry in the UI
timeline *and* a numbered PNG on disk.

```ts
test('the whole journey', async ({ page, step }) => {
  await step('guest home', async () => {
    await page.goto(origin);
    await expect(page.getByRole('heading', { name: 'Welcome, guest' })).toBeVisible();
  });

  await step('sign in', async () => { … });
});
```

```
.artifacts/screenshots/server/the-whole-journey--01-guest-home.png
.artifacts/screenshots/server/the-whole-journey--02-member-page-turns-a-guest-away.png
.artifacts/screenshots/server/the-whole-journey--03-sign-in.png
…
```

Numbered in execution order, so the folder reads as the journey. That is the only way to catch a page that
renders, passes every assertion and still looks wrong — and it needs no UI open.

They are **artifacts to look at, not baselines to compare against**: nothing fails because a font rendered half a pixel
differently on another machine.

**One spec does compare**: `tests/builder/looks.spec.ts` holds the builder — its rail, a few panels and Settings, light
and dark, at two sizes — to the pictures kept beside it, for what no assertion on a role or a text notices. The pictures
are one platform's (each draws letters its own way), so a machine with none of its own skips it and says so: CI does.
Run it before a release that touches the builder's look, and after changing that look on purpose take them again, look
at each one that changed, and commit it:

```bash
yarn e2e --project=builder looks                       # compares
yarn e2e --project=builder looks --update-snapshots    # takes them again
```

To watch a run live instead of replaying it: `yarn e2e --headed --project=server tests/server/auth`.

## Two ways to run it

```bash
yarn e2e        # the full run: a real plitzi-sdk-server on the other end
yarn e2e:ci     # what a machine with nothing provisioned can still do
```

`yarn e2e` is the strong one, and the default: a live server is the only thing that proves anything about the
server — its GraphQL contract, its authorization, what it persists.

`yarn e2e:ci` sets `PLITZI_CI=1` (implied by `CI`, so a pipeline says nothing). The backend is answered in the
browser instead — [`mock/graphql.ts`](./mock/graphql.ts), shaped from a recording of the real boot, three
operations. A mocked run makes a deliberately narrower claim: the app mounts, loads a space and renders it.
Anything whose subject is the server says `onlyLiveBackend()` and skips rather than passing vacuously.

**The WebSockets are mocked too**, and separately: `page.route` does not see them, so the builder's two boot
sockets — graphql-ws and collaborator presence — went straight to the network. That is invisible on a laptop,
where `server.plitzi.local` resolves and something answers, and red on every CI runner, where it does not. They
are answered in [`mock/index.ts`](./mock/index.ts) through `page.routeWebSocket`: the handshake is acknowledged
and nothing else is pretended to work, because there is no server to publish anything.

**Sketches are played by the function the server writes with.** [`mock/sketches.ts`](./mock/sketches.ts)'s
`mockSketches(page, space, { title, seed })` answers `/spaces/:id/sketches` for one sketch, every write applied with
`sdk-authoring`'s `applySketchOperations` against the mock space — so a refusal, an answer and a page are the
server's own — and hands the spec what the builder sent (`sent`), what is kept (`kept`) and an agent's write
(`writeAsAgent`), to tell over the subscriptions as `SPACE_SKETCH_UPDATED` (`tests/builder/sketches.spec.ts`).

Nothing else is a flag. **A gate asks whether the thing is there** rather than reading a variable, so a target
runs when it can and says what is missing when it cannot — the vendor bundle on disk, a MySQL that answers, a
builder token exported.

**The builder always runs.** With nothing exported it boots against the mock, and the suite mints its own
credentials for it ([`credentials.ts`](./credentials.ts), through the kernel's own `createTokens`) — a mocked run
needs them readable, not valid, and nothing there ever verifies a signature. That is what replaced the token
pasted into `index.html` and expiring a day later.

To point the same specs at a real server:

```bash
cd ../plitzi-sdk-server && yarn start          # then: yarn token 1 --user admin
export PLITZI_WEB_KEY=… PLITZI_USER_KEY=…
yarn e2e --project=builder
```

Every run prints which it used, so nobody has to guess:

```
[e2e] backend: live at https://server.plitzi.local
[e2e] backend: mocked — export PLITZI_WEB_KEY/PLITZI_USER_KEY to run against a real server
```

### Generating specs by clicking

Playwright's recorder needs a running target and nothing else, so it needs no script here:

```bash
yarn e2e --project=builder --ui     # or leave a target up, then:
yarn playwright codegen http://127.0.0.1:47180
```

Click through the editor and Playwright writes the calls. Paste what it gives you into a spec under
`tests/builder/` and keep the assertions that matter.

> The suite runs **its own** builder on `127.0.0.1:47180`, over plain HTTP — never the one you are developing in.
> Every port the suite opens is in its own 471xx band (`PORTS`, `launchConfig.ts`): the common ones — 3000, 5000,
> 8080 — are where your own servers run. A live run's space token is bound to the origins it was minted for, and
> `yarn token` in plitzi-sdk-server mints for this one.

## Which space a test renders

Pick the smallest one that can still show what the test is about — see [`spaces/`](./spaces).

| Space | What it is for |
|---|---|
| `plainSpace()` | **The default.** A whole page from element types the SDK ships, and nothing else |
| `minimalSpace()` | Two elements and a stylesheet |
| `authSpace()` | Four pages, guest and member, with bindings onto the session |
| `sampleSpace()` | The one the examples ship — a parity check with what a reader sees |

Only `sampleSpace()` carries **custom plugins** (its three RSC elements), and only a deployment that provides
their components renders it whole; anywhere else it draws "Component … Not Found" in their place. So it belongs
in the specs that are about RSC, and nowhere else.

Under a mocked backend the space is a per-test option:

```ts
test.use({ mockSpace: minimalSpace({ heading: 'just this' }) });
```

## In CI

`.github/workflows/ci.yml` runs the suite on every push, beside the checks rather than after them, on the build the
`build` job cached — the apps render built output, so an e2e run on an unbuilt tree tests nothing. It runs in two
parts on two runners, by category (`ciParts.ts`: `apps` is sdk, desktop and builder, `server` every other one but
`examples` — so a category added to `categories.ts` runs without being listed anywhere else). Each
runner starts only the servers its categories declare; each part writes a blob report and `e2e-report` merges them
into the one HTML report the run uploads.

Nothing is provisioned for it: **no database, no hosts file, no certificates**. The suite starts every server
itself, and the targets that would need those are gated off and skip with an explanation instead of failing. The
HTML report is uploaded on every run and the screenshots on failure, so a red build can be stepped through
locally with the trace of what broke.

## Gates

A gated target needs something this machine may not have. It asks whether that thing is present, so it runs the
moment you provide it and skips with the instruction otherwise — there is no flag to set:

```bash
yarn workspace @plitzi/plitzi-sdk build-vendor:prod                # unlocks the no-build example
DATABASE_URL=mysql://… yarn e2e --project=examples                  # unlocks the MySQL example (127.0.0.1:33006 by default)
export PLITZI_WEB_KEY=… PLITZI_USER_KEY=…             # unlocks the builder, live
```

`PLITZI_TARGETS=harness yarn e2e` narrows further by hand, for iterating on one surface.

## Adding to it

- **A test for something that exists** — `tests/<app>/<part>/`. If it needs more than one app, it belongs in
  `tests/cross/`.
- **A new part of an app** — a new directory under that app, plus a line in that category's `subcategories` in
  [`categories.ts`](./categories.ts) so it is documented rather than merely present.
- **A new app** — one entry in `categories.ts` with its `app` and `targets`, and a matching `tests/<name>/`.
- **A new surface to test against** — add a target to [`targets.ts`](./targets.ts) and list it in the categories
  that need it. Declaring it there is what makes Playwright start it.
- **Something the e2e servers cannot do yet** — add it to `server/main.ts` (or `authServer.ts`). They are
  fixtures, not demonstrations: they are allowed to turn everything on.
