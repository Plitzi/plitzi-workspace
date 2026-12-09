# A space's server code (`functions`, `runtime`)

A space's own server code — TypeScript tasks its actions run as steps, and routes under `/fn/` — lives in the space;
`src/functions/` in a project is a **working copy** of it. The contract (`defineFunctions`, `ctx`) is typed in
`@plitzi/sdk-runtime`, whose `.d.ts` documents every field; what matters for the CLI:

- **Pull before you edit, push when done.** `space pull functions` refuses to overwrite what is not pushed (`--force` throws it
  away); `space push functions` refuses when the space changed since the pull — someone saved in the builder. Then: keep your
  changes aside, `space pull functions`, apply them again, `space push functions`. Never `--force` over somebody else's work to get past it.
- **A push is checked, not just stored.** A problem comes back as `src/functions/<file>:<line> <message>` and nothing is
  saved — fix it and push again. each top-level file may default-export `defineFunctions({ … })` — one `index.ts`, or one per domain, merged (a task or
  route said twice is refused); files import each other by
  relative path and `@plitzi/sdk-runtime`, nothing else — a package (installed in the project) is bundled in with
  `functions add <package>`, as `./vendor/<package>.js`; one that needs Node is refused. `src/data/` is read with `ctx.data('x.json')`, never
  imported — only typed, `typeof import('@data/x.json')` (`dev` reads the project's). An action's built-in steps read no file: without a function task, `src/data/`
  reaches an action only as rows imported where the action is written — fixed until the space is authored again.
- **`try` runs the saved draft for real** (its fetches and writes happen). `dev` runs `src/functions/` on this machine with
  the project's own `@plitzi/sdk-actions` and `@plitzi/sdk-runtime` — `npm install -D @plitzi/sdk-actions @plitzi/sdk-runtime isolated-vm` first — and sends
  nothing to the space. Credentials are `PLITZI_CREDENTIALS={"stripe":{"apiKey":"…"}}` in `.env` — what `dev` and the
  project's own server hand `ctx.fetch({ credential })`; in the cloud, the space's Credentials.
- **A setting, not an environment variable:** a function runs in a sandbox (an isolate: no `process`, no `process.env`,
  no file), the same on this machine and in the cloud. A secret is a credential (`ctx.fetch({ credential })`), a setting
  the space keeps is `src/data/` (`ctx.data('settings.json')`) or the action's input, and `ctx.environment` says where
  it runs. Code that must read the server's environment is a runtime's (`runtime vars set NAME`).
- **An action that only runs one task** is `taskAction(tasks.make, { trigger: { type: 'call', access: 'public' } })`
  (`@plitzi/sdk-authoring`): its input is the task's params, its id `<namespace>-<action>` — and a plugin runs it typed by
  both, `useServerAction<typeof make>(make.id)`: one operation is one task, never a `case` in one route. A param says what it
  takes — `required`, `maxLength`, `min`/`max` — and a call outside it is refused with the reason before `run`;
  `ctx.rateLimit('make', { most: 5, perSeconds: 600, refuse: 'Wait ten minutes' })` refuses over the limit alike. A test
  or another server calls it as a page does: `POST /_action` on the space's host, `{ "actionId", "input" }` — `200 {
  runId, status, output, error? }` once it ran (`status: 'failed'` when a step refused), `{ error, reason }` with a 4xx
  when it was refused before.
- **Other people, from a task:** `ctx.visitors.get('mika')` is someone of the space's public face (`username`, `name`,
  `avatar` — never an email), `undefined` for anyone else; `ctx.presence(topic)` is who is on a `presence: true`
  channel now (`count`, `members`), counted by the server on every replica.
- **`ctx.kv` is working state, not a database**: counters, claims, a run's progress — the deployment may lose it whole. A space's records (bookings, orders) go to a database it reaches (a connector, `db.query`).
- **Two visitors at once:** never read a value, change it and `set` it back — a write in between is undone. `ctx.kv.change(key, current => next)` writes what it answers, asking again when someone wrote meanwhile (`undefined` writes nothing); `ctx.kv.listChange(list, id, entry => …)` the same for one entry, never putting back one that left; `ctx.kv.swap(key, expected, next)` writes only if it still holds `expected`. "Somebody wrote meanwhile" is read by value, as `swap` compares: a write in between that leaves the value as it was read is no conflict, and the change goes on over it — a test of two writers needs them to leave different values (a fake store that compares otherwise tests another store). A test's store is the server's own, `createKvStore(createMemoryKv())` from `@plitzi/sdk-actions`: it refuses what the server refuses (a list entry's id is letters, digits and `: _ . @ -` — a `|` failed only on the real server).
- **A run gets 100 ms of CPU, 10 s and the small size (32 MB).** A task that needs more asks with
  `limits: { cpuMs, wallMs, size }` (or `defineFunctions({ limits })` for all) — sizes `small` 32 MB, `medium` 128 MB,
  `large` 256 MB — up to what the plan includes; asking above the server's is a problem the push reports, a size the
  plan leaves out is refused when the task runs. Start small and go up when a run says it went over: the runner keeps
  a task's memory whole while it runs, so a larger size is slower to place.
  A task a page's render action runs (`apiContainer({ runtime: 'server' })`) has the page's ceiling too, and it wins:
  each section is cut at **5 s** (`rsc.elementTimeoutMs`) and arrives empty. A source slower than that is kept in kv
  and served from there, refreshed after — never waited on in the render. One no page uses yet is run from the
  command line the way a render runs it, its real fetch and limits: `plitzi page play / --steps "render <id> '{}'"`.
- **What must happen in N seconds whether or not a page is open** — a turn that runs out, a bot's move — is
  `ctx.later({ action, in, input, key })` on an action with a `later` trigger (`flow.later` from a flow): never a page's
  timer asking the server back. The same `key` replaces what still waits; `ctx.cancelLater(key)` drops it. It outlives a restart (`state/jobs.json`): one due meanwhile runs once the server is back. While the project is served, `plitzi functions later` lists what waits, and `plitzi functions later <key> --now` starts one now — a test never waits its minutes.
- **Work longer than a request** (training, an import, a crawl) is a job: `defineFunctions({ jobs: { train: { watch,
  run: async (input, job, ctx) => … } } })`, started with `ctx.jobs.start('train', input, { key })` from a route or a
  task. It runs in slices: `job.save(state)` is the one checkpoint (the next slice starts with `job.state`),
  `job.report(fraction, step)` says how far it is, and on `job.signal` (`job.stopping`: pause, cancel, limit, shutdown)
  it saves and returns. A slice cut by its time that saved nothing fails. A page watches it with `useJob(id)` or a
  `channel` on `$job:{{ id }}`; who may is its `watch` (default: whoever started it).
- **An API on behalf of a visitor** (their calendar, their music) is an OAuth connection declared as data in
  `defineFunctions({ oauth: { calendar: { issuer, credential, scopes } } })` — any provider, `issuer` for OpenID or its
  `authorizeUrl`/`tokenUrl` — then `ctx.oauth.connect(name, { returnTo })` to consent and `ctx.oauth.fetch(name, url)`
  to call it. Never a token in `kv` by hand: the platform keeps it sealed and renews it; register
  `/fn/oauth/callback` with the provider — on the project's server, the address it prints as it starts
  (`OAuth providers send visitors back to …`: `PUBLIC_URL` when HTTPS; else its loopback while developing, and the
  site's own domain in production), whichever address the page was opened on; another name is `functions: { oauth: { callbackOrigin } }` in `src/config/serverOptions.ts`. A page
  that shows it reads `ctx.oauth.callbackUrl()` from a route — never rebuild the address. An SDK in the page that wants
  the token itself (Spotify's player): its connection declares `exposeToken: true`, and a route answers
  `ctx.oauth.token(name)` to its owner only. "Choose another account" is `connect(name, { returnTo, authorizeParams:
  { prompt: 'select_account' } })`; not connected yet is a refusal with `code: 'oauth-not-connected'` — check the code,
  not the message; a slow API is cut with `signal` in the init, as with `ctx.fetch`.
- **The live site runs what the space was last published with.** A push changes the draft; publishing is the person's.

## A space's runtime (`runtime`)

What a function cannot be — Node packages, a connection held open, state across requests — is the space's **runtime**:
`src/runtime/index.ts` (`plitzi runtime add`), default-exporting `defineRuntime` from `@plitzi/sdk-runtime` (its
`.d.ts` documents it). The project's server runs it as Plitzi does, so try it with `npm start` before pushing.

- `space push runtime` packs it (`src/runtime/index.ts`) as the draft's runtime; publishing deploys it. Its source goes
  up with it, so `create --from` brings it back.
- `runtime status` (`--json`) says how each environment's runs, its variables' names, and the functions it can never
  run at its size. `runtime vars set NAME` reads the value from stdin (`printf %s "$V" | …`), never echo it in a command
  line; `vars unset NAME` removes one.
- `runtime size small|medium|large`, `stop`, `start` — the draft's unless `--environment` names a published one.
- It needs a plan that includes runtimes and a private bucket on the space's CDN; a refusal says which is missing.

## The person's backend: a CMS, their SSO, their API or database

The server opens no store of its own: what already lives elsewhere is reached through **adapters** — the server's code,
not the space's — never written into the space's documents. The space names a task or a connector; what is behind it is
the server's.

- **A headless CMS** (Strapi, WordPress, Directus, Contentful) that hands the pages their content: a connector,
  resolved on the server with its credential. A read a manifest cannot express is a task.
- **Their API** for what pages show and flows change — two ways, by who holds the code:
  - **The space's own functions** (`src/functions/`) when they work on the data — compose it, check it, keep it:
    `ctx.fetch` with the service token placed by its credential (`credential: { name, headers }`) and the acting user
    from `ctx.user`, its host in `allow.hosts`; a backend on the server's own network is named in
    `outbound.privateOrigins` (`src/config/serverOptions.ts`). The same code runs on Plitzi's cloud, the backend public.
  - **A native task** when it needs what a sandbox has not — a package (their SDK, a database driver), `process.env`:
    a `defineFunctions` in **`src/adapters/`**, handed over as `functions: { native: [...] }` — trusted, self-hosted
    only. A space's function cannot call one: a flow runs it as a step beside theirs, or the whole task is native.
- **Their database**: a native task, never `src/functions/` (built as the sandbox is) nor `src/runtime/`.
- **Who signs in and what they may do** — `adapters: { users }` in `src/config/serverOptions.ts`: who they are
  (`accounts`: their table, or their API's sign-in, `verifyCredentials`), signing up there (`accounts.signup.register`:
  their API keeps the password; `createAccount` where the server keeps its hash), a customer's SSO (`providers`),
  **roles kept by their backend** (`accounts.loadAccess`: `roles`, given by the space's `settings.visitorRoles`, and per
  tenant `tenants: { <slug>: roles }`, by `settings.tenants.roles`; `access` for anything else), its webhooks
  (`events`); the server keeps the sessions (`state/sessions.db`) and the keys.
  **Tenants kept there**: `adapters.tenants`, in place of `state/tenants.json` — a `directory` (`tenancyOf`, `find`) and
  a `store`: its core (`create`, `get`, `find`, `list`, `setStatus`) and only the groups the backend keeps (`brand`,
  `plans`, `secrets`, `people`, `invites`, `domains`, `embedding`); a task needing one it lacks is refused, naming it.
  What the space declares of them (`settings.tenants`) is read off the space, never the store. A tenant that signs
  itself up (`tenant.create`) is created there, its creator its owner at once; `settings.tenants.signup: 'review'`
  keeps it pending until someone holding `tenantManage` across the space takes it (`tenant.setStatus`).
- **Who is asking**: a task reads `ctx.user` and `ctx.tenant`, never the visitor's cookie or token; it tells the backend
  with a token only the server holds and the acting user, or an assertion it signs. Both sides authorize.
- A read the same for everyone runs while the page renders; one per visitor, and every write, is a `call`. In
  production its page is kept (`cache.ttlMs`): data changed in the backend's own tools is said with `cache.events` in
  `src/config/serverOptions.ts` — the backend posts `{ type: 'pages.changed', tenant? }`, signed, to
  `/_plitzi/cache/events`, and those pages are drawn again.
- **Self-hosted only.** `space push` takes none of it: adapters stay on the server that has them. Taking the space to
  Plitzi's cloud means writing what they did again as the space's runtime or connectors, under the cloud's rules (the
  backend reached from Plitzi's network, secrets as runtime variables, the platform's sign-in and tenants). Every case:
  the self-hosting reference, docs.plitzi.com/reference/self-hosting.
