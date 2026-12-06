---
'@plitzi/cli': patch
---

`plitzi space lint` says where a space is written longer than it needs, and `--fix` writes it shorter — kept only where
the space authors to the same documents.

## CLI

- **`plitzi space maintenance [on | off]`** — one environment of the space under maintenance (`-e`, `-m`, `--until`):
  its visitors and its own people see its maintenance page with a 503, nothing of it runs; refused until the version in
  use there has its maintenance page. With neither, where each
  environment stands. The MCP's `plitzi_maintenance` does the same, held to the right to publish.
- **Four new codes in `plitzi space lint`**, each fixable: `longhand-css` (the longhands one shorthand writes, spelled
  one by one in its order), `longer-style-shape` (`{ css: rules }` or `{ desktop: rules }` alone), `main-attribute-in-bind`
  (an element's `content`, `src` or `href` bound in `bind` where `from` and `as` say it) and `plain-bind-array` (the
  array where the map `{ attribute: source }` says it).
- **`repeated-elements`** says where the same element tree — eight lines or more — is written again with other words:
  one function that takes what differs writes the same elements. No fix: naming it is the author's.
- **`plitzi space lint --fix`** writes the fixes findings carry, pass after pass, formatted as the project formats. The
  documents the space authors to are read in a fresh process before and after, and must be identical: otherwise every
  file goes back and each is tried alone; a file whose fixes would change the space is named and left as it was. A
  report says which findings are `fixable`.
- **`plitzi plugin add` and the welcome template write comments that say why**, in a line: the declaration is data the
  build reads, the panel only the builder loads, `className` the runtime's — no line restating what the next one does.
  The authoring skill's review checklist asks the same of every comment a space carries.
- **A backend that already exists is reached through adapters, and a server project says how.** Its `AGENTS.md`,
  `.plitzi/README.md` and the CLI skill's functions reference name each case — a headless CMS (a connector), a
  customer's SSO, its accounts and roles (`adapters.users`), an API or a database (a `defineFunctions` in
  `src/adapters/`, handed over as `functions.native` in `src/config/serverOptions.ts`), tenants kept by the backend
  (`adapters.tenants`) — how the backend
  learns who is asking, and that adapters are the server's: self-hosted only, never pushed, written again as the
  space's runtime to go to Plitzi's cloud. The authoring skill routes there: a space names a connector or a task, never
  the backend.
- **`plitzi create` makes `src/adapters/` in a server project**, and `start:dev` restarts on a change there: the
  convention for the server's adapters, kept as `plitzi upgrade` keeps `src/functions/`.
- **`plitzi create --from` brings a space's tenants**: the environment's, as each is to its visitors — name, slug,
  brand without its personal fields, status, plan — in `.plitzi/tenants.json`, and says which came and what stayed on
  Plitzi (their people, secrets, domains and subscription). Before, a space serving many businesses came out with none
  and every tenant's page was a 404, unsaid. Needs the platform's export of this release (`tenants` in `SpaceExport`).

## Server

- **What a server reads from outside it is one adapter per subject.** `adapters.space` is the space whole — `resolve`
  (was `getSpaceDeployment`), `document` (`getOfflineData`), `shareImage`, `rscData`, and everything a run reads of it,
  which was `action.lookups` and the `connectors` option: `action`, `actions`, `scheduled`, `connector`, `credential`,
  `functions`, `pluginFunctions`, `data`, `flags`. `adapters.authoring` is what an agent reads and writes of a draft
  through the MCP (`grant`, `admit`, `schema.get`/`.save`, `style`, `components`, `connectors`, `actions`, `functions`,
  `data`, `e2e`, `entitlements`, `renderCredential`, `changes`, `activity`, `releases` — each the flat adapter it was),
  and `adapters.metering` is `meter` and `scriptPolicyReport` (was `recordScriptPolicyReport`). Who a request is is the
  server's own (`adapters.identity`), never given. `createSpaceAdapters` answers `resolve`; `createJsonAdapters`,
  `{ space, authoring }`; `createActionsModule` takes `adapters: { space, users?, tenants? }`; `createActionRealtime`
  takes `document`; `workerIdentity` and `createWorker` read the same `adapters`. Given the old way, every server
  refuses to start, naming where each goes now — `@plitzi/sdk-mcp`'s own `createServer` too.
- **`actionLookupsOf(space)`** (`@plitzi/sdk-actions`): a space as a run reads it — each document checked as it is
  read, at the revision the server resolves — for what a deployment builds beside the engine (`checkAction`, its own
  hooks), the same object the engine reads.
- **A credential says what it is, and the platform decides who reads it.** `space.credential` answers
  `{ kind, values }`; a run reads `custom`, `smtp`, `stripe`, `paypal` and `paddle` ones, a connector — and a run that
  reaches a connector (`ctx.connector`) — only `custom` ones (`CREDENTIAL_KINDS`). A deployment no longer filters its
  credentials twice; a project's `PLITZI_CREDENTIALS` are its author's (`custom`).
- **A server's options are grouped.** `security` is `frameOptions`, `hsts`, `crossOriginOpenerPolicy`,
  `crossSiteWrites` and, on a page server, `scriptPolicy` and `trustedTypes`; `cache.ttlMs` was `cacheTtlMs`; `plugins`
  is `{ sources, cacheDir, ttlMs, autoLoad }` (were `plugins`, `pluginsCacheDir`, `pluginsTtlMs`,
  `autoLoadSchemaPlugins`). The CLI's `groupedAdapters` migration says each place a project's source names one.
- **Several replicas share one Redis, given once: `redis: { client, prefix? }`** (`RedisConnection`,
  `@plitzi/sdk-kernel/redis`) on `createServer`, `createPlatform`, `createWorker`, `createActionsModule`,
  `createActionRealtime`, `createAuth` and `workerIdentity`. What a single process keeps in memory is kept there unless
  given on its own: the actions' `kv`, the realtime channels, the rendered pages and their bus, the drafts a preview
  shows (`createRedisDraftStore`), the sign-in rate limit (counted in memory while Redis does not answer —
  `redisThrottleCounts(…, { fallback })`), and the sessions' revocations: a session read is held five seconds while a
  process hears them, the flows' own writes revoke what they end, and `auth.revokeSessions(…)` says a write made outside
  them. `createCacheInvalidator({ redis })` drops pages from a process that serves none; `redisCacheSharing(redis)` is
  what a page server keeps. `createRedisPageStore` moved with it (`@plitzi/sdk-server/cache`, unchanged).
- **The revision a run reads is the server's: `space.latestRevision`.** Every member a run reads (`action`, `actions`,
  `connector`, `functions`, `pluginFunctions`, `data`, `flags`, and the tenants' `contract`) is asked at a concrete
  revision (`withSpaceReads`, `revisionResolverOf`, `DRAFT_REVISION` in `@plitzi/sdk-kernel/deployment`): a domain that
  follows its environment (`revision: 0`) is read at the environment's latest — resolved once per run — and nothing is
  read where none is published. Their `at` is no longer optional. A deployment's adapter no longer resolves it.
- **`space.action` is optional beside `space.actions`**: one action is found in the list by its id; `actions` (or
  `action`) turns a space's actions on. Give `action` to read one row rather than list them all.
- **`space.version`**: what a space's document is at, without reading it. Given, every process keeps the documents it
  parsed and reads one again only when its version moves — the page server, the actions engine, its jobs and
  `createActionsModule` share one holder (`withSpaceReads`, `@plitzi/sdk-kernel/deployment`).

- **Who signs in is one adapter, `adapters.users`**, beside the space's: `createServer`'s `auth: createAuth(…)`,
  `access`, `spaceAccounts`, `signIn`, the identity adapters (`getUser`, `authenticate`, `endSession`,
  `exchangeCredential`) and `createAuthAdapters` are gone. `users` is `{ accounts, sessions?, access?, providers?, events?,
  grants?, spaces? }`; how credentials are made — keys, issuer, the CSRF secret, the cookie, the password policy — is the
  `auth` option (`AuthSettings`; `api` is `policy`, and password hashing moved to `accounts.password.hash`/`verify` —
  the store's own format). Every flow is the same; what changes is how a deployment says it. `auth.flows: false` is a
  server that reads who a request is while `/auth` is served elsewhere; `workerIdentity({ adapters: { users, tenants },
  auth })` answers the same for a worker (`createWorker({ identity })`), given what `createServer` is given; identity
  adapters handed to `createServer` another way are refused at start. `auth.identity` is now `auth.platform`
  (`{ hosts, origins, allowWithoutOrigin }`, this deployment's own sites) and `auth.log` (who hears a space token
  refused): `platformHosts`/`platformOrigins` become `platform.hosts`/`platform.origins`. `createServer`'s `loginPath`, `logoutPath`,
  `logoutEverywherePath` and `exchangePath` are gone, and so is the `authenticate` page adapter: every route of a
  deployment's people is under `auth.basePath` — signing in only through the flows, and a page server's own sign-out
  (`/logout`, `/logout-everywhere`) and credential exchange (`/exchange`) there, after a space's own sign-in on its host. And what a page server reads of its people's
  sessions is said once: `sessionRenewal` is `auth.renewal`, `pageAuth` is `auth.pages`, `authCookie` is `auth.cookie`
  alone, and `signIn` is `adapters.users.providers.plitzi` alone — given beside them, `createServer` refuses to start,
  naming where each goes.
  - **`accounts` are grouped by what a flow needs** (`UsersAccounts`): `findById` and `loadAccess` always, then
    `verifyCredentials` (a backend's own sign-in, its API's `POST /login`) or `password`, and `signup`, `recovery`,
    `verification`, `email`, `profile`, `mfa`, `codes`, `admin`, `memberships`, `mail` — each whole or absent. Half a
    group, or one that needs `mail` without it, and the server refuses to start, naming what is missing.
  - **The sessions are the server's**: `sessions` takes any key-value store (`createKvSessions`: saved, renewed, signed
    out, listed and revoked, credentials kept as digests), or a deployment's own `SessionStore`; none, this process's
    memory, said once. Who a session is is read from `accounts` as it is made and renewed: a page never waits on them.
  - **`events`: the backend's webhooks**, `POST /auth/events`, signed with a secret both hold — `account.blocked` and
    `account.deleted` end the account's sessions at once, `account.changed` tells every session it holds who it is now;
    `read(body)` takes a backend's own payload. The signature check is the kernel's now (`verifySignature`,
    `@plitzi/sdk-kernel/http`), the one a webhook action's trigger uses.
  - **`providers`: `createServer` serves signing in through a provider itself** — `/auth/providers`, `/<id>/login`,
    `/<id>/callback`, `/sso`, `/continue` — from `credentials` (Google, GitHub, `custom`), `linkAccount`,
    `resolveProvider` and `providerForEmail`; `auth.redirects` says where it lands. `exchange` and `plitzi` are what
    `exchangeCredential` and `signIn` were.
  - **`spaces.usersOf(spaceId, environment)`**: a space that signs its own people in gives its `users`, and the server sets
    its realm apart — its issuer `<issuer>/spaces/<id>/<environment>`, its cookie `<name>_space`.
  - **`accounts.loadAccess` may answer `tenants: { <slug>: roles }`**: the roles a person holds in each tenant, kept by
    the deployment's backend rather than among the tenant's members. They travel in the session (`account.changed`
    updates them) and a tenant's page counts its own as the space declares them — `createFileTenants` reads them beside
    its members; a deployment's own `tenants.access` reads `user.tenants`.
  - **`visitors.find(spaceId, environment, who)`**: who a space's functions read with `ctx.visitors.get`, in place of
    `action.lookups.getVisitor`; without it, any account `accounts` keeps, its public fields alone.
  - **`createMysqlStore` answers `users`** (`{ accounts, sessions, grants }`) in place of `authAdapters`; what mails is
    offered only with `mail` in its config. `createAuth({ users, ...settings })` stays, for a host serving `/auth` itself.
- **A deployment's tenants are one adapter, `adapters.tenants`** (`{ directory, store?, access? }`, `createFileTenants`'s
  shape), in place of `createSpaceAdapters({ tenants })`, `action.lookups.tenants` and `access`: the server hands the
  directory to the resolution `createSpaceAdapters` makes (`getSpaceDeployment.withTenants`), the store to the engine
  (the page server's and the worker's, `createWorker({ adapters: { tenants } })`),
  and asks a tenant's people's `access` before `users.access`. Given with a `getSpaceDeployment` of a deployment's own,
  it is refused at start.
- **A project brings what it reaches from outside as `adapters`** (`ProjectServerOptions`): `adapters.users` — the
  server keeps the sessions in `state/sessions.db` and makes the keys (`state/auth-keys.json` or `PLITZI_TOKEN_KEYS`), the
  issuer (`PUBLIC_URL`) and the secret (from `PLITZI_SIGNING_SECRET`), so `auth` is said only to change them — and
  `adapters.tenants` in place of `state/tenants.json`. `functions.native` stays: its own tasks and routes, served beside
  `src/functions/` and the runtime's. `docs/en/backends.md`: the seam for each question the server asks, and decision
  D16 — the server reaches data only through adapters.
- **A project's tenants start with those its space was taken out with**: `state/tenants.json`, while there is none, is
  `.plitzi/tenants.json` (`createFileTenants({ taken })`) — served at once, nobody holding a role in them until the
  server signs people in. A file that does not read is said, with what is wrong and where, and serves none;
  `adapters.tenants` keeps them instead, and says those are not served. `checkTakenTenants` and `TakenTenant`
  (`@plitzi/sdk-shared/tenants`), `TENANTS_FILE` and `TAKEN_TENANTS_FILE` (`@plitzi/sdk-shared/project`).
- **Migration** (`plitzi upgrade`, `usersAdapter`): every `createAuth(`, `createAuthAdapters`, `.authAdapters` and
  `spaceAccounts:` in a project is said with what replaces it — never rewritten, since an account store's functions move
  into groups its author names.

- **Breaking — a project's space is served as `production` in production** (`start:prod`, `NODE_ENV=production`): what
  `dist/` holds is a release, so its pages are kept as a published environment's are (`cache.ttlMs`). Served as the
  draft (`main`), nothing was ever kept: every visit drew the page and asked every source again — ten visits, ten
  renders and ten calls to the backend. `PLITZI_ENVIRONMENT` names another for a space held in the project too
  (`staging`). Its kv, jobs and tenants are that environment's: what a deployed project kept under `main` is not read in
  `production` — start it with `PLITZI_ENVIRONMENT=main` to serve it as before, or move that state. While developing
  nothing changes. A project that shares a page store (`redis`, `cache.store`) drops what the build before kept as it
  starts.
- **`cache.events`**: the deployment's backend says its data changed — `POST /_plitzi/cache/events`, signed with a
  secret both hold (`signature`, `read` as `adapters.users.events` take them), `{ type: 'pages.changed', tenant?,
  hostname?, environment?, spaceId? }` — and what it names is dropped on every replica and drawn again for the next
  visitor, rather than after the TTL. Each event is answered with what it dropped. `CacheEventsConfig`.
- **`server.cache.invalidate({ tenant })`**: one tenant's pages and answers, by its slug — the space's document stays.
  A key's tenant field carries the slug (`<slug>:<id>@<version>`), and the shared page store files each page under its
  tenant: pages a Redis store kept before are read as no tenant's until they expire.

- **A page embedded in another site** — a salon's booking in the salon's own website, in an iframe, while the space
  stays a site of its own:
  - **A tenant's own sites frame its pages, and no other tenant's**: `tenant.setEmbedSites { sites }` (`tenantManage`,
    each an origin, `https://` — `http` only on this machine) keeps them on the tenant (`embedSites`; the platform's
    `space_tenant.embed_sites`, a customer database's tenant table given the column), and they reach
    `SSRTenant.frameAncestors`, added to the space's and the domain's `frame-ancestors`. A store of a deployment's own
    keeps them as its `embedding` group (`setEmbedSites`).
  - **A page an iframe asks for knows it** (`Sec-Fetch-Dest: iframe`, where some site may frame it): rendered and kept
    apart from a tab's, `server.embed.origins` names the sites that may frame it, and the page is `navigation.embedded`
    (`visible` leaves the space's own bar and banners out there). A page a tab asks for is the page it always was.
  - **It tells the site framing it how tall it is** as that changes, and **`hostAction` reaches that site** when no
    handler of the page's own answers it: `{ source: 'plitzi', type: 'resize' | 'action', … }`, posted only to a site
    the server lets frame the page (`@plitzi/sdk-shared/embed`).

- **Tenants that sign themselves up, kept where the deployment keeps them** — its own database, a backend's API or the
  platform — alike:
  - **Breaking — `ActionTenantStore` is its core and the groups it keeps**: `create`, `get`, `find`, `list`,
    `setStatus`, then `brand` (`setBrand`), `plans` (`setPlan`, `setSubscription`), `secrets` (`setSecrets`,
    `secrets`), `people` (`list`), `invites` (`invite`), `domains` (`addDomain`) and `embedding` (`setEmbedSites`),
    each optional. A backend that keeps a tenant's name, address and status is a store of the core alone; a task
    needing a group it lacks is refused, naming it (`not-kept`). A store of a deployment's own moves its writes into
    their groups (`store.brand.setBrand`…) and answers no `contract`: what the space declares (`settings.tenants`) is
    read off its document at the run's revision (`ActionLookups.getTenantsContract`), and a declaration that does not
    read is refused, saying what is wrong.
  - **A backend that keeps its own passwords signs people up**: `accounts.signup.register({ username, email, password,
    termsAccepted? })` is handed the password as typed and answers the account or `{ taken: 'username' | 'email' }` —
    a 400 naming the field. One of `register` and `createAccount` (the hash, for a store that keeps it); both, or
    neither, are refused at start.
  - **The roles a deployment's accounts give are what the space declares of them**: `accounts.loadAccess`'s `roles`
    give the permissions of `settings.visitorRoles`, and its `tenants` those of `settings.tenants.roles` on that
    tenant's pages, read off the space's document, with no `access` of the deployment's own. Self-hosted, a declared
    role gave nothing: a chain's support could not take a salon that signed up.
  - **Its creator holds a tenant at once**: `tenant.create` tells the server of the account it made owner
    (`adapters.users.accountChanged`, given by `createAuth` — `ssrIdentityAdapters.accountChanged`,
    `workerIdentity`'s — and handed to the engine by `createPlatform` and `createWorker`), and its sessions read the
    accounts again, as `account.changed` makes them. They kept what they held as they signed in, and the owner could
    not manage the tenant until they signed in again.
  - **A tenant cannot take an address the space or the server answers itself**: `tenant.create` refuses it as taken
    before any store is asked — every page's first segment as the router reads it (folders' slugs, slugs, ids) and the
    server's own (`auth`, `fn`, `health`, `mcp`, `oauth`, `api`, `plugins`, `uploads`, `img`, `assets`):
    `routeSegmentsOf` and `SERVER_SEGMENTS` (`@plitzi/sdk-shared/tenants`), `ActionLookups.getRouteSegments`. A salon
    that signed up as `admin` made Turnero's back office a 404 for everybody: only the platform's store checked, and it
    read a folder's id where the router reads its slug.
  - **An address the router has no page for, reached in the browser, is asked of the server** in a space that serves
    tenants — once per visitor and address, never the one the server sent: a tenant's pages are not the router of the
    space's own pages, and the owner who signed in on the space's sign-in was shown "not found" for her dashboard.
  - **A tenant's id is never given out again** — said on `TenantRecord.id` and `ActionTenantRecord.id`: its data is
    kept under it, and a backend that numbered its salons in memory handed a new salon, after a restart, the bookings
    and clients of an old one. The platform's store (UUIDs) and `createFileTenants` (a counter kept in its file) never
    reuse one.
  - **A tenant is reached at its own domain on a project's server, and at a sub-domain of its address**: a project
    deployed at `salons.example` answered `lola.localhost` alone — `lola.salons.example` was the space's front page.
    `PUBLIC_URL`'s host now counts as `localhost` does, and `TenantDirectory.findByDomain(spaceId, host, environment)`
    names the tenant a verified domain of its own serves (`createFileTenants` answers it from its file).
  - **`tenant.notify` says what kept a notice from going**: a store that keeps none of a tenant's people (no `people`
    group — `ActionTenants.people` answers `undefined`, not nobody) is said, naming `adapters.tenants.store.people`;
    and a notice that reached none of the addresses it wrote to fails its step, saying why, so it is retried and, set
    aside, reported in the server's console. Turnero's suspension notices "succeeded" for a backend's salons while its
    mail server, on a private network, refused every one.
  - **Signing out on a page for members goes home, a guest**, where the home is a guest's: the page's own redirect —
    its sign-in, on this site or another (Plitzi's `{{authUrl}}`) — is for a guest who asked for it, and sent the
    visitor who had just signed out to sign in again. A home for members too leaves them to the page's word.
  - **The tenant tasks' refusals reach the caller**: not signed in, a permission missing, an address taken, a slug,
    name, status or value that is not one, a tenant not there — `ActionRefusal`s with a `code` (`unauthenticated`,
    `forbidden`, `taken`, `invalid`, `not-found`, `gone`). In production they were answered as a failure with nothing
    said. What the space or the server lacks stays the run's record.

- **Security — a visitor's address is believed only from the deployment's own proxies**: `cf-connecting-ip`,
  `x-real-ip` and `x-forwarded-for` are read when the request comes from this machine or a private network (a proxy
  beside the server, an ingress); a server reached straight from the internet takes the socket's peer. Of
  `x-forwarded-for`, the last entry that is not one of those proxies — what the nearest proxy saw — never the head, which
  the client writes. An anonymous visitor writing four addresses there was four people: Turnero's reports, counted by
  them, hid somebody else's salon. The same address names a guest's runs (`ip:…`): their rate limits, their single
  flight, a report's reporter. `clientIpOf(peer, headers)` (`@plitzi/sdk-kernel/http`).
- **An action for signed-in people asks for a confirmed address, where the deployment confirms them**: an account the
  server asks to confirm and that has not (`SSRUser.confirming`, set where `/auth` offers confirming an address) is
  refused by a `session` or `role` action as `unverified` — a 403, "Confirm your email address first", never
  `unauthenticated`, which signs a page out. Its pages still know who it is. A deployment that confirms no address is
  unchanged. Turnero's salons were brought by accounts nobody knew to be anybody's.
- **A schedule that names no time zone is said to run on UTC**: a warning in the action's check
  (`checkAction`, `scheduleWithoutZone`) and as a project's server starts, never a refusal — `timezone: 'UTC'` keeps UTC
  and says so. Turnero's reminders "at 08:00", for salons in Madrid, went out at 09:00 every winter.
- **Accounts kept by a backend with its own passwords** (`verifyCredentials`), for every flow they need:
  - **`accounts.changePassword(userId, password)`**: the new password handed as typed, to a backend that keeps its own,
    by a reset and a change alike — `password.setPassword` hands a hash in this server's format, which such a backend
    cannot read. One of the two; `changePassword` without `verifyCredentials` is refused at start.
  - **The current password is checked by the backend** (`verifyCredentials`) to change it — read off a hash the
    accounts never had, it was always "wrong" — and **closing an account asks for it**: a session alone closed one.
  - **`profile.updateAccount` may answer `{ taken: 'username' | 'email' }`**: a 409 naming the field, where a backend
    says a name is somebody's — the server, with no store to look it up, answered a 500.
  - **A sign-up through `register` is mailed its confirmation**, as one through `createAccount` is: it returned before
    the mail, and the backend's accounts could never be confirmed.
  - **An account not confirmed is refused as `unverified`**, not `inactive`, where a flow needs a person.
- **A flow this deployment does not offer says so**: a 404 with `reason: 'not-offered'` naming the flow and what the
  accounts lack (`accounts.recovery`, `password.setPassword`…), in place of "Not found" — Turnero's "forgot your password"
  page read that as sent, and told a person a link was on its way. And the server says, as it first reads a space, each
  `/auth` address its pages ask for that it does not offer (`notOfferedBecause`, `authFlowOf`).
- **`http.request` reaches the outside from a project's build**: `npm run build` bundled undici, CommonJS, into a chunk
  whose only export was `default`, and every request to another host failed with "Agent is not a constructor" — a
  Stripe checkout among them. The outbound guard reads undici however it was packaged (`loadUndici`).
- **A project that names its Redis keeps the actions' kv there**: it held `state/kv.json` all the same, and a second
  server of the project was refused for a file the engine would have left. The job queue is named apart
  (`action.jobs.queue`): Redis holds none.
- **Breaking — the channels are the page servers'; a worker publishes**: `createWorker` takes no `realtime` (it is
  refused, saying where it is now), mounts no `/_realtime` and listens to nothing — what its runs and jobs publish,
  grant, revoke and read of presence goes through its `redis`, shared with the page servers. `engineOnWorker` serves
  the channels on the page server itself: give it `adapters.space` and `redis` (and `action.jobs.queue` for a job's
  progress), or `realtime: false`. Route `/_realtime` to the page servers, `/_action` and `/fn` to the worker.
  Migration (`plitzi upgrade`, `workerRealtime`) flags a `createWorker({ realtime })` in a project's server. Nor does
  a worker keep the calls a page could not run (`/_plitzi/queued`): that is the page server's, on the page's own host.
  A process that only publishes on Redis opens no listening connection for it (`redisPubSubOf`): the first
  `subscribe` does.
- **An actions runner's channels publish and listen to nothing** (`createActionRealtime`): it serves no page, so it no
  longer subscribes to the page servers' relay, as a worker does not. Its options are the stores alone
  (`ActionRealtimeOptions`: `document`, `redis` or `pubsub` and `kv`); what only serving reads — `path`, `transport`,
  `allowedOrigins`, `admitSpace` — is the page servers' `realtime`.
- **Databases upgrade themselves, and say so** — the MySQL job queue and kv keep a versioned schema now, as the
  account store does (`action_schema_version`): brought to the build's version as the queue opens, tables
  `@plitzi/sdk-server` 0.38–0.39 made included, so an upgrade is a restart; before, a column a release added never
  reached tables already made, and the queue failed on its first job. With `createTables: false` (or the account
  store's `autoMigrate: false`) the store refuses tables behind its build, naming what to apply —
  `mysqlJobSchemaStatements(prefix, version)`, `mysqlSchemaStatements(prefix, version)` — where it used to open and
  fail on its first query. Both now record their version, so DDL applied by hand reads as the store's own; and
  `mysqlSchemaStatements` takes a prefix of `''` when given none (the documented call made `undefinedaccount`). Each
  store says where it stands at `/health` (`schemas`, `@plitzi/sdk-kernel/schemas`), and `plitzi upgrade` and
  `plitzi doctor` read it against the release just installed: a restart, or the SQL first. Tables of a job queue
  older than 0.38.18 (`action_id`) are refused with what to do.
- **Maintenance mode, and the release steps as a command** — every server reads maintenance by itself (`maintenance`,
  on by default) from the deployment's `redis`, or a file for a deployment of one: while it lasts every page is a 503
  page and every call a 503 `{ reason: 'maintenance' }`, both with `Retry-After`, nothing of any space runs (the engine
  refuses every run, `reason: 'maintenance'`), no job is claimed nor schedule swept, `/health` keeps answering (with
  `maintenance`), and the operator's token — printed once as it begins — lets them look (`?plitzi-maintenance=`, then a
  cookie; or `x-plitzi-maintenance`), running nothing of a space. `@plitzi/sdk-kernel/maintenance` has the
  state, the store, the stage and `maintenanceMiddleware()` for an Express role. `@plitzi/sdk-server` ships
  `plitzi-server`: `maintenance on|off|status` and `migrate status|plan|apply` (exit codes for a pipeline), so a release
  is maintenance on → snapshot → migrate → deploy → maintenance off, each a one-off task of the server's image.
  `plitzi-server maintenance` with no action asks step by step in a terminal (`runMaintenance`, exported from
  `@plitzi/sdk-server/operate` for a deployment's own store), and `--until` takes a while from now (`30m`, `2h`, `1d`).
  Where the store is out of reach — an ECS task, Cloud Run, a managed cluster — `PLITZI_MAINTENANCE=on` on every role
  (`PLITZI_MAINTENANCE_MESSAGE`, `_UNTIL`, `_TOKEN`) starts it under maintenance whatever the store says, until a
  deploy without it (`maintenanceFromEnv`, read by `maintenanceStoreFor`). The MCP refuses every agent write
  meanwhile (`UNDER_MAINTENANCE`), the operator's token included.
- **A space's maintenance** — one environment of one space under maintenance, its owner's, while the rest serves:
  `adapters.space.resolve` answers it with the host (`SSRSpaceDeployment.maintenance`), `space.maintenance` where no
  host is resolved. Nothing of that environment runs, whoever asks: every run is refused (`reason: 'maintenance'`, a
  503), a server element's data (`/_rsc`), a function's route and a webhook answered 503, its jobs handed back with
  their attempt refunded, its schedules skip their fires (counted as missed, never piled up for the end). Its visitors
  are drawn its maintenance page — the page of type `maintenance` — at any address with a 503 nothing caches and no index,
  or the server's where it has none; its own people see that page too — a page that runs nothing would show them
  empty — and only an author's preview draws its pages. An agent writes nothing of the space over the MCP while any of
  its environments is under maintenance but ending it (`UNDER_MAINTENANCE`); a person in the builder still edits. The SDK draws the marked page while `render.maintenance` is
  set, its server elements without data (the page is given no RSC endpoint), at the home's address (`/`, moved in
  the browser with no history entry — the server keeps a 503 at every address), and a link there moves nothing.
  A page drawn before the maintenance began loads itself again at its first call refused for it — the RSC refresh, an
  action, a provider, a webhook to its host, its realtime connection (a page's publish refused, its socket closed in
  `MAINTENANCE_CLOSE_CODE`) report `503 { reason: 'maintenance' }` to `onSpaceMaintenance`
  (`@plitzi/sdk-shared/maintenance`) — and an action refused for it is no longer kept for later. A deployment begins one with
  `openSpaceMaintenance` and `spaceMaintenanceRefusal` (`@plitzi/sdk-kernel/maintenance`) — only where the version in use in the
  environment serves has its maintenance page — and offers it to agents with `AuthoringAdapter.maintenance`.
- **The builder says when the space is under maintenance**: a badge in its header names the environments (the draft,
  production…) for as long as one is, with what its visitors are told; whoever may publish opens the Publish sheet's
  Maintenance tab from it, to end it.
- **`serverOptions.spaceMaintenance`** — `true`, `false` or `{ enabled, message?, until? }` — puts a self-hosted
  project's space under maintenance while it is on — its maintenance page at every address, nothing of it run — read
  from the environment to switch it with a restart (`enabled: process.env.MAINTENANCE === 'on'`). Refused at start where the space has no maintenance page, or is read from Plitzi.
- **A space's maintenance page when its server cannot be reached**: a page the server drew registers the offline
  worker (`/_plitzi/offline-sw.js`) where the space has a maintenance page — never over a worker of the space's own —
  which keeps the page's copy (`/_plitzi/maintenance`) and its stylesheets and draws it while the server answers nothing
  or a proxy answers an error in its place, with a 503. For a first visit, a reverse proxy, an ingress or a CDN keeps
  the same copy: `/_plitzi/maintenance` answers 200 while the space is open, cacheable per host
  (`s-maxage=600, stale-if-error=2592000`, `X-Plitzi-Maintenance: copy`), the live 503 while a maintenance lasts — and
  the README gives the edge's rule (the origin's 502 and 504, never its 503, answered with the copy and a 503) for nginx,
  CloudFront, Google Cloud, Cloudflare and Azure. The copy is dropped where it is kept on a publish or a release:
  `@plitzi/sdk-server/edge` builds the deployment's purgers from `PLITZI_EDGE_PURGE` (`nginx` — refreshed through the
  controller —, `cloudflare`, `cloudfront`, `gcp`, each SDK loaded only where it is used) and `plitzi-server edge purge
  <host...>` runs them from a pipeline.
- **`maintenance`, a global source**: `{{ maintenance.message }}`, `until`, `since` and `on` — what a space's maintenance
  page says of the day, as its owner wrote it; `on` false while it is open.
- **Rolling back after a migration is a deploy** — a schema step says whether builds before it can still run against
  it (`breaks`), kept in the version table (`readable_from`): an older build starts against a newer schema where nothing
  since breaks it, and refuses one that does, naming the restore. Every step shipped so far only adds.
- **A server with no runner says so**: a run that uses a space's own functions (or a plugin's) on a process given no
  `functions.runner` is refused saying that, and what to give it — it read "No server task is registered" — and the
  process says it once in its log. Every process that runs a space's actions needs the runner, each worker included:
  sdk-server's README, § Several workers and runners, says how workers and runners scale.

## Functions

- **Breaking — `ctx.fetch` writes a credential only where `credential` says**: `credential: { name, headers, query,
  form }`, each `{{ <key> }}` one of its values. The URL, the headers and the body are sent exactly as the code wrote
  them. Before, the whole request was rendered as a template once a credential was named: a visitor's text in it that
  read `{{ credential.token }}` sent the token (a backend that kept and showed it published the secret), and a JSON body
  was read as a document and sent as `[object Object]`. A name alone (`credential: 'stripe'`) is refused, saying how it
  is written now; `form` adds fields to a form body for a sign-in that takes a password. `FunctionCredential`
  (`@plitzi/sdk-runtime`, `@plitzi/sdk-shared/functions`). An action's `http.request` and connectors are unchanged.
- **A step's param is read once**: what it resolves to is data, never read as a template again — on the server and in
  the browser's flows alike (`resolveStepParam`). A value that held a well-formed token was evaluated again, up to five
  times, and a visitor's text is in the scope: a review that read `{{ clients.value|json_encode }}`, handed from one step
  to the next, came back with the clients another step had read, and a menu's name written as a token was blanked.
  `resolveStepParam` answers the value (no `{ value, unresolved }`), and `MAX_PARAM_PASSES` is gone. A flow that kept a
  template in its state to have a later step evaluate it now reads the template's text: write the template in the step.
- **Migration** (`plitzi upgrade`, `fetchCredential`): every `credential: '<name>'` and `{{ credential.<key> }}` of a
  function's request is said with where it goes now — never rewritten: whether a value is a header, a query parameter
  or a form field is the author's.
- **A backend's API from the space's own functions**: the guides (`docs/en/backends.md`, the CLI skill's functions
  reference, a project's `AGENTS.md`) give both ways — the space's functions with `ctx.fetch` and a credential, a backend
  on the server's network in `outbound.privateOrigins`; or a native task, for what needs a package or `process.env` —
  and say that a space's function cannot call a native task. They named only the native one, which the space's own
  code could not reach.
- **The builder's Functions panel lists what the code declares, however the list is written**: tasks handed as
  `Object.values(tasks)`, `{ tasks }` and a spread of a constant (`...more`, in tasks, routes and jobs) are read as you
  type. A list it cannot read without running the code (a call, a spread of one) is said, and its entries are listed as
  last saved — it read as none, and the panel went from the saved tasks to 0 as it opened. The editor checks an import
  that names its file (`./engagement.ts`), as the build resolves it; its text is smaller, and a ruler at its right edge
  marks every error and warning where it is in the file — a click goes there.
- **A task param the code builds by a call** (`edit: json('The change')`) is listed as the last save has it, and one
  neither read nor saved is not listed: the panel handed Try an `undefined` param, and opening such a task crashed it.
  What a param is, is decided by one reader for the platform and the builder: `taskParamOf`
  (`@plitzi/sdk-shared/functions`).
- **The builder keeps its own type size and leading** (1rem, 1.5), as it keeps its colour: inside a host page it took the
  host's — Plitzi's builder page set 24px lines, and every small label in the panels stood twice its height.
- **A public call is warned of only when nothing limits it**: a `call` trigger with `access: 'public'` and a
  `flow.rateLimit` step in its flow — the guide's way of writing a contact form or a newsletter — is no longer "to look
  at". One with no limit still is, and its hint names both ways out: the limit first, or `session` access.
- **The space's data has an alias, `@data/<file>`**: a function types what it reads with
  `typeof import('@data/posts.json')` from any folder — the project's tsconfig (`plitzi upgrade` writes its `paths`) and
  the builder's editor map it to the data, which the editor now has. A relative `../data/posts.json` still works.
  Importing the data's value either way is refused at build, naming `ctx.data`.
- **The builder's Functions editor shows the code the panel lists**: a mark in the gutter where each task, route and job
  starts (a click shows it in the panel), the selected one's code banded, and above every task a lens — try it, its
  time, its size, the actions that run it — each part opening the inspector there. The inspector says which actions run
  the task, each a click from Actions; the list names how many, says it is what the code declares, folds by section, and
  says where each entry is written on hover. The editor's right-hand ruler marks them too, in a lane beside its errors
  and warnings — where each is in the whole file, the picked one brighter, a click away.

## Authoring

- **What a page is, is its type** (`PageSpec.type`, the document's `pageType`): `'page'` (left out), `'notFound'` — the
  page of every address no other page answers in its place, sent with 404, which was a page at `slug: '*'` — and
  `'maintenance'`, the page drawn while the space is under maintenance (503, never indexed, no address while it is
  open). Neither of the last two has a `slug` or a `nav`, nor is the home (`page-type-address`); a type that is none is
  refused (`page-type`), and a page at `*` is warned (`page-slug-catch-all`): it answers unknown addresses with a 200.
  The maintenance page stands alone, as it is drawn while nothing of the space runs: one in a layout is warned
  (`maintenance-page-layout`) — its navigation, sign-in and providers come with it — a server element on it
  (`maintenance-page-server`, drawn without its data), and a form, a flow that asks the server or a link to one of the
  space's pages (`maintenance-page-action`: a visitor could only press it and fail).
  The router, the sitemap, the builder's Pages panel and page settings ("This page is"), the MCP (`upsertPage`'s
  `pageType`) and the CLI read the type, never the slug. `NOT_FOUND_SLUG` of `@plitzi/sdk-shared/navigation` is
  `NOT_FOUND_ROUTE` — the router's own pattern — and `isNotFoundPage`, `attributesAsType`, `PAGE_TYPES` and
  `pageTypeOf` are there. A project's source moves with `plitzi upgrade migrations` (`notFoundPageType`); a stored space
  whose 404 page is at `*` is shown it by the linter, and is fixed in its settings or by authoring it again.
- **`condition-operator-unknown`** (refused): a `when` rule whose operator is none of Plitzi's — `equal` for `=` —
  held for nothing and nothing said so; it is refused naming the one meant and every operator there is
  (`CONDITION_OPERATORS`, `@plitzi/sdk-shared/conditions`, the one list the `Operator` type is made from).
- **`shorthandFolds(rules)`, `longerStyleShape(spec)` and `shorterBindings(element, bindings)`** say how a rule set, a
  style and an element's bindings are written shortest with the document the same — each proven against the expansion
  and the binding order authoring writes with. `MAIN_ATTRIBUTES` is exported: the attribute `from` binds per type.
- **The decompiler writes the shortest form** (`plitzi create --from`): an element's main attribute as `from`/`as`, and
  every shorthand `shorthandFolds` proves — the borders' sides, `inset`, `overflow` and a `calc()` among them.
- **The welcome template writes its plugin's host with plain `css`**, and its theme with shorthands.

## Elements

- **DOMPurify 3.5** sanitizes the HTML an element renders: 3.4 let a nested `<form>` reassemble a template expression
  under `SAFE_FOR_TEMPLATES` when its output was parsed again (GHSA-hrxw-jjj6-2g2j).
