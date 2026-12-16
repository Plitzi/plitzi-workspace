# Your backend, behind adapters

Plitzi's server side does not own your data. Pages, sign-in, actions and functions reach whatever holds it — an API of
yours, a database, a third party's service — through **adapters**: functions the deployment hands to the server, which
the server calls and never looks behind. This page is for whoever puts `@plitzi/sdk-server` in front of a backend that
already exists: which seam answers which question, where your business data is read and written, and how your backend
learns who is asking.

## The rule

> `@plitzi/sdk-server` never opens a store of its own. Every question it asks of data — which space this host is, who
> this visitor is, what they may do, which tenant this is, what a booking says — goes through an adapter or a task the
> deployment supplied.

What sits behind an adapter is the deployment's business, and backends differ as much as their owners do:

- **An API** — the adapter is an HTTP client: `fetch`, a generated SDK, gRPC.
- **Code** — the adapter is a driver or an ORM over the database itself: `pg`, Prisma, Mongo's driver.

The server cannot tell the two apart and is not written to. A backend that moves from one to the other changes its
adapter, never the server and never a space.

## What a deployment gives the server

Information from outside the server is an **adapter**, one per subject; everything else is an **option**, grouped by
what it is about:

```ts
createPlatform({
  adapters: {
    space,     // which space a request is, its documents, and everything a run reads of it (SpaceAdapter)
    users,     // who signs in: accounts, sessions, providers, what they may do (UsersAdapter)
    tenants,   // the businesses a space serves: directory, store, who holds what (TenantsAdapter)
    authoring, // what an agent reads and writes of a draft through the MCP (AuthoringAdapter)
    metering   // what is recorded of the traffic: meter, cspReport (MeteringAdapter)
  },
  auth,      // how credentials are made: keys, issuer, secret, cookie, policy, platform, pages, renewal, flows
  security,  // what keeps a page safe: framing, HSTS, COOP, cross-site writes, Content-Security-Policy, Trusted Types
  cache,     // what is kept of rendered pages, and for how long (cache.ttlMs)
  redis,     // the Redis the deployment's processes share: kv, realtime, pages, drafts, sign-in count, revocations
  plugins,   // the plugins it builds: sources, cacheDir, ttlMs, autoLoad
  action,    // how the space's actions run, and where they keep their state (kv, jobs, limits…)
  functions, // the server's own code (native) and the runner a space's code runs on
  realtime   // the channels' bus
});
```

- **An adapter is the deployment's information**: kept in its databases, its CMS, its customer's backend. The server
  asks it and never looks behind it. A project gives its own the same way (`ProjectServerOptions.adapters`), and finds
  every integration in one place.
- **An option is the server's**: how it behaves, and where it keeps what it makes itself (the actions' `kv`, the job
  queue, the realtime bus, `cache.store`) — written and read back with nothing outside asked. Several replicas share
  them through one option, `redis` — the kv, the bus, the pages, the sessions' revocations — but for the job queue,
  which is named on its own (`action.jobs.queue`: a database's, or `createSqliteJobQueue` for one machine's
  processes); each given on its own wins over it.
- **A session sits on the line**: the server makes it, but a deployment may keep it beside its accounts, so
  `users.sessions` takes either a key-value store or a store of its own.
- **Who a request is** is the server's own answer, made from `users` and `auth`; it is never given (`adapters.identity`
  is refused), and a worker gets the same answer with `workerIdentity({ adapters: { users, tenants }, auth, redis })`.
- **Given the old way** — `getSpaceDeployment` beside the space, `action.lookups`, `connectors`, `frameOptions` at the
  top — every server refuses to start, naming where each goes now.

### The space's adapter

| Member | What it answers |
| --- | --- |
| `resolve(req)` | Which space, environment and revision a request is — by its host or a credential, never its path |
| `document(spaceId, place, revision?)` | The space's documents: schema, style, plugins. `place` is `{ environment, branch? }` — a branch only where the deployment keeps them |
| `version(spaceId, place, revision?)` | What the document is at, without reading it (a row's `updatedAt`, a hash). Given, each process keeps what it parsed and reads it again only when this moves |
| `shareImage`, `rscData` | The picture a shared page shows; a server element's data, when the server's own is not enough |
| `latestRevision(spaceId, environment)` | The latest revision published of an environment. Given, a domain that follows its environment (`revision: 0`) is read at it, and not at all where none is published: the server resolves the revision once per run, and every member below is asked at a concrete one |
| `actions`, `action`, `scheduled` | All its action documents (what schedules are read from, and what turns the space's actions on); one by its id — optional, found in `actions` when left out, given to read one row rather than list them all; which spaces have something scheduled |
| `connector`, `credential` | A connector's manifest; a credential as `{ kind, values }` |
| `functions`, `pluginFunctions`, `data`, `flags` | The space's own code, its plugins' server halves, its data files and its feature flags |

Everything a run reads is asked **at the revision the request serves** (`at`), and checked as it is read: a document
that is not one is refused saying what is wrong with it. **Which credentials each use reads is the server's**
(`CREDENTIAL_KINDS`): a run reads `custom`, `smtp`, `stripe`, `paypal` and `paddle` ones; a connector — and a run that
reaches one through `ctx.connector` — only `custom` ones, because a manifest names an endpoint its author chose. A
deployment's own kinds (a deploy provider's key) reach neither, and the refusal says which kind it is.

The stores the packages ship — `createMysqlStore` (`@plitzi/sdk-kernel/mysql`), the `kv` and job queues of
`@plitzi/sdk-actions/mysql`, `/mongo` and `/sqlite`, `createFileTenants`, the in-memory defaults — implement the same
seams, for a deployment that has no store yet. They are the only place a database driver is imported, and nothing in the
server depends on them. Plitzi's own deployment is one more implementation: the chain there is `plitzi-sdk-server`
(data and APIs) → `@plitzi/sdk-server` → the SDK, and its MySQL, Mongo and Redis — down to the driver the `db.query`
task runs on (`dbDrivers`) — are handed to the server through these same seams.

## The usual cases

Most integrations are one of these, and each is a seam that already exists — none is a change to the server.

| The case | What answers it |
| --- | --- |
| A headless CMS hands the content a page renders — Strapi, WordPress, Directus, Contentful | A **connector**: a manifest (presets for those four) resolved on the server with its credential ([Connectors](./connectors.md)). A read a manifest cannot express — two calls joined, a computed field — is a task |
| A customer's SSO signs their people in | `adapters.users.providers`: `createOidcProvider` for any OpenID Connect issuer; one per organization with `resolveProvider` and `providerForEmail` |
| Your users table is where accounts live | `adapters.users.accounts`, grouped by flow, over that table — the sessions are the server's (`users.sessions`, any key-value store) |
| Your API signs people in | `adapters.users.accounts` as three calls to it: `verifyCredentials` (its login), `findById`, `loadAccess` |
| Your backend tells what changed (webhooks) | `adapters.users.events`: `POST /auth/events`, signed — an account blocked there is signed out here at once, one changed keeps its session with what it holds now |
| Roles and permissions are kept by your backend | `adapters.users.access` |
| Your backend keeps the passwords, and people reset or change them | `accounts.changePassword(userId, password)`: the new one as typed; the current one is checked by `verifyCredentials`, and closing the account asks for it |
| Your backend keeps the passwords, and people sign up there | `accounts.signup.register(account)`: handed the password as typed, answers the account or `{ taken: 'username' \| 'email' }` (a 400 naming the field). `createAccount` instead where the server keeps the hash |
| Your backend says who holds which of the space's roles — its support, its staff across every tenant | `accounts.loadAccess` answers `roles`: each gives what the space declares of it (`settings.visitorRoles`), as on Plitzi |
| Your backend says who holds what in each tenant — a salon's owner, its staff | `accounts.loadAccess` answers `tenants: { <slug>: roles }`: kept in the session, counted on that tenant's pages as the space declares the roles (`settings.tenants.roles`), updated by `account.changed` — and by `tenant.create` for the owner it makes |
| Your API holds the business data | A native task, with your HTTP client |
| Your database holds it, and you query it directly | A native task, with its driver or ORM |
| Tenants — the businesses a space serves — live in your backend | `adapters.tenants`: a `TenantDirectory`, an `ActionTenantStore` — its core and the groups your backend keeps — and, only if the roles are not `loadAccess`'s, their people's `access`. Each tenant's id is never reused (a UUID): its data is kept under it |
| You keep the space's documents yourself | `adapters.space`: `document` and `resolve` |

## Which seam answers what

| What the server asks | Seam | Described in |
| --- | --- | --- |
| Which space and environment a request is | `adapters.space.resolve`, or `createSpaceAdapters` with resolvers of your own | `apps/server/README.md` § Adapters, § Space adapters |
| What the space is — schema, style, plugins | `adapters.space.document`, and what it is at (`version`) so each process keeps what it parsed | `apps/server/README.md` § Adapters |
| Who the visitor is | `adapters.users` (`accounts`, `sessions`, `providers`), with `auth` saying how credentials are made | `apps/server/README.md` § User authentication |
| What they may do here | `adapters.users.access` — the visitor in, the visitor with the roles and permissions they hold here out (`UserAccess`) | `apps/server/README.md` § User authentication |
| Which tenant this is, and who holds what in it | `adapters.tenants` (`directory`, `store`, `access`) | [Tenants](./tenants.md) § Where they are kept |
| A CMS's or an API's records, described as data | `adapters.space.connector`, `adapters.space.credential` | [Connectors](./connectors.md) |
| The business data a page shows and a flow changes | **Native tasks** (`functions.native`), run by actions | below; [Functions](./functions.md) § 9; [Server actions](./server-actions.md) § 7, § 13 |
| A server provider reading your API as the visitor, with their cookies | `rsc.visitorCredentials` | `apps/server/README.md` § Asked as the visitor |
| The actions' own state — runs' `kv`, jobs; the documents they read | `action.kv`, `action.jobs`; `adapters.space` | [Server actions](./server-actions.md) § 13 |
| What several replicas share — messages, kept pages, drafts, the actions' `kv`, the sign-in count, session revocations | `redis`, one connection for all of them; or each on its own: `realtime.pubsub`, `cache.bus` / `cache.store`, `draftStore`, `action.kv` | `apps/server/README.md` § Several replicas; [Realtime channels](./realtime.md) |

The worker answers who a request is from what the page servers are given
(`createWorker({ identity: workerIdentity({ adapters: { users, tenants }, auth, redis }) })`): `adapters.users` written
once answers both.

## Business data: a task is the intermediary

A space's pages and flows never name your backend. They call tasks — `salon.agenda`, `salon.cancelVisit` — and a task
reaches it one of two ways, by who holds the code:

- **The space's own functions, over its API.** When the space's code works on the data — composes a page from several
  reads, checks an edit, decides a booking — it reaches the backend with `ctx.fetch`: the host in `allow.hosts`, the
  service token placed by its credential (`credential: { name, headers }`, [Functions](./functions.md) § 2) and the
  acting user from `ctx.user`. A backend on the server's own network is named in `outbound.privateOrigins`; nothing
  else private is reached. It is the space's code, so it runs the same on Plitzi's cloud, the backend public there.
- **A native task, in the server's code**, when it needs what a sandbox has not: a package (the backend's SDK, a
  database's driver), `process.env`, a network only the server reaches. Trusted, run in the server's process with a
  function's `ctx`, free to import whatever the server imports — and self-hosted only. A space's function cannot call
  one: a flow runs it as a step beside the space's tasks, or the whole task is native.

A native task:

```ts
import { ActionRefusal, defineFunctions } from '@plitzi/sdk-runtime';
import { createPlatform } from '@plitzi/sdk-server/platform';

import { agendaOf } from './backend';

const salon = defineFunctions({
  tasks: [
    {
      namespace: 'salon',
      action: 'agenda',
      title: 'Agenda',
      description: 'The visits of one day, for the salon whose page asked.',
      params: { day: { type: 'text', label: 'Day (YYYY-MM-DD)', canBind: true } },
      run: async ({ day }: { day: string }, ctx) => {
        if (!ctx.tenant || !ctx.user) {
          throw new ActionRefusal('Sign in on your salon’s page to see its agenda.', { code: 'no-salon' });
        }

        return agendaOf({ salon: ctx.tenant.id, day, actingUser: String(ctx.user.id) });
      }
    }
  ]
});

createPlatform({ /* … */ functions: { native: [salon] } });
```

`./backend` is the deployment's, and either shape fits behind the same task:

```ts
// Over its API
export const agendaOf = async ({ salon, day, actingUser }: AgendaQuery): Promise<Visit[]> => {
  const url = `${BACKEND_URL}/salons/${encodeURIComponent(salon)}/agenda?day=${encodeURIComponent(day)}`;
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${BACKEND_TOKEN}`, 'x-acting-user': actingUser }
  });
  if (!response.ok) {
    throw new Error(`The agenda could not be read: ${response.status}`);
  }

  return parseVisits(await response.json());
};

// …or with code, over the database itself
export const agendaOf = ({ salon, day }: AgendaQuery): Promise<Visit[]> =>
  db.visit.findMany({ where: { salonId: salon, day }, orderBy: { start: 'asc' } });
```

What holds for every native task:

- **It is written in the server's own code** — a `defineFunctions` handed to `native`. A folder loaded with
  `loadFunctions` is built the way a space's functions are (relative imports and `@plitzi/sdk-runtime` only, web APIs
  only: [Functions](./functions.md) § 1), so it cannot import a driver or your HTTP client. In a project `plitzi create`
  made, it is `functions.native` in `src/config/serverOptions.ts`, its code in `src/adapters/` by convention — and the
  project's tenants move the same way, from `state/tenants.json` to `tenants` there. Never `src/functions/` nor
  `src/runtime/`: those are the space's, and travel with it.
- **It joins the builder's catalog** with the params it declares, and an author wires it into flows like any built-in
  step — no fork ([Server actions](./server-actions.md) § 13).
- **A read that is the same for every visitor** — a salon's menu — goes in an action with a **While a page renders**
  trigger feeding a `runtime: 'server'` element, and the page arrives with it ([Server actions](./server-actions.md)
  § 7). **A read that depends on who is looking, and every write, go in a call**: a render's answer is shared by the
  visitors arriving together, and a call is per request and never cached. A published page is kept for
  `cache.ttlMs`: what a run writes of the space's own data (`kv`) drops its pages by itself; data your backend changes
  outside the space's flows — in its own tools — is said with `cache.events`
  (`POST /_plitzi/cache/events`, signed, `{ type: 'pages.changed', tenant? }`), and those pages are drawn again at
  once ([sdk-server](../../apps/server/README.md#what-the-backend-says-changed-cacheevents)).
- **A refusal is an `ActionRefusal`**: its words reach the caller, in production too. Any other error is the run's
  failure, its message shown only while developing.
- **Its network is its own.** A native task reaching your backend uses the client it already has.
  `outbound.privateOrigins` governs what the space asks for — a function's `ctx.fetch`, a provider's `query`,
  `http.request` — not your adapters.

## How your backend learns who is asking

The server knows who is asking — `ctx.user` (`id`, `username`, `email`, `roles`, `permissions`, never the session) and,
on a tenant's page, `ctx.tenant` — and never hands the visitor's own credential to a function: their cookie and
`authorization` do not reach it. How your backend is told is decided in the native task, the way the deployment already
trusts its other services:

- **A service credential and the acting user**: a token only the server holds, with the user and the tenant beside it;
  the backend believes the pair only with the token.
- **A signed assertion**: the task signs a short-lived token — subject, tenant, permissions, audience, expiry — with a
  key the backend verifies.
- **The visitor's own session**, when your backend issued it on the same site: a server provider asking with
  `credentials: 'include'`, for the origins `rsc.visitorCredentials` names.

Whichever it is, both sides authorize. `access` and an action's own `access` rule decide what a page offers and who may
start a flow; your backend decides what is done.

## Self-hosted only — and going to Plitzi's cloud

Adapters are the server's, not the space's: the deployment's code, run where the deployment runs, and never pushed to
Plitzi. `plitzi space push` takes the space's documents, functions and runtime — nothing of `src/adapters/` nor
`src/config/serverOptions.ts`. A space whose data reaches its backend through adapters works on the server that has
them, and nowhere else.

Moving it to Plitzi's cloud is a redesign, not a move: what the adapters did becomes the space's own code — tasks of
its runtime ([Space runtimes](./runtimes.md)), or connectors — under the cloud's rules:

- **The backend is reached from Plitzi's network.** A database or an API on a private network is out of reach until it
  is exposed to it, and secured for it.
- **Secrets are the runtime's variables or the space's credentials**, set in the builder — not the server's
  environment.
- **The deployment's `auth`, `access` and `tenants` do not travel.** On the platform a space signs people in with its
  own accounts or with Plitzi's, and its tenants are the platform's, or its own database's through a credential
  ([Tenants](./tenants.md) § Where they are kept).
- **A run is held to the plan's limits**, where a native task was held to nothing.

## What stays Plitzi's

Rendering, the session cookies and CSRF, the runner and its guards (access rules, input contracts, rate limits,
idempotency), the job queue and realtime. Their state is behind seams as well — `action.kv`, `action.jobs`,
`realtime.pubsub` — so keep the stores the packages ship, or put them in yours.
