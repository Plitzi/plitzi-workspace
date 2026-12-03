# RFC 0036 — One `users` adapter: everything about people, in one place

- **Status:** Accepted — phases 2 to 5 done (the workspace and `plitzi-sdk-server`)
- **Author:** Plitzi
- **Date:** 2026-12-02
- **Scope:** `apps/server` (`createServer`, `createPlatform`, `serveProject`, `core/auth`), `packages/sdk-kernel`
  (`identity`, `mysql`), `packages/sdk-actions` (`lookups.getVisitor`, `lookups.tenants`), the CLI's project scaffold
  and skills, the self-hosting examples, and `plitzi-sdk-server` (`services/auth`, `services/spaceAccounts`, `services/sso`,
  `services/api/auth`, `services/ssr/ssrAdapters.ts`)

---

## 1. Summary

Who a deployment's people are, how they sign in, how long a session lasts and what they may do is said today in eight
places of `createServer`'s configuration, with three different shapes. This RFC makes it one adapter, `users`, beside
the space's (`adapters: { getSpaceDeployment, getOfflineData, users }`): the server reaches people the way it reaches
everything else — through an adapter (D16, `docs/en/backends.md`) — and a deployment says once, in one object, what its
people are.

## 2. The rule: information from outside is an adapter

What reaches the server from outside it — the deployment's own information, kept in its databases, its CMS, its
customer's backend — arrives as an adapter, in `adapters`, never as one more option of `createServer`. Kept so,
`createServer` does not grow a property per subject, a deployment finds every integration in one place, and a project
gives its own the same way (§7).

Two things are not adapters, and stay options:

- **How the server behaves** — ports, limits, timeouts, the cookie's name, the keys it signs with.
- **Where it keeps what it makes itself** — its stores: the actions' `kv`, the job queue, the realtime bus, the pages it
  shares between replicas. The server writes them and reads them back; nothing outside it is asked.

Today the rule holds for the space (`getSpaceDeployment`, `getOfflineData`, …) and is broken for:

| Information | Today | As an adapter | Phase |
|---|---|---|---|
| People: accounts, roles, providers, a space's own people | `auth`, `access`, `spaceAccounts`, `signIn`, `adapters.getUser`…, `createSocialAuth`, `lookups.getVisitor` | `adapters.users` | **this RFC, first** |
| Tenants | `action.lookups.tenants`, `createSpaceAdapters({ tenants })`, a project's `tenants` | `adapters.tenants` | **this RFC, first** |

`action.lookups` (a space's actions, credentials, data, flags) stays where it is: each lookup reads the space's own
documents at a revision, the same seam as `getSpaceDeployment` — the space's half, not information beside it (§10).

Not adapters: `action.kv`, `action.jobs.queue`, `realtime`, `cache.store` (stores) and `functions.native` (code the
server runs). A session is the one that sits on the line: the server makes it, but a deployment may keep it among its
own information — `plitzi-sdk-server` keeps its people's sessions in MySQL beside their accounts — so `users.sessions`
takes either (§4.2).

## 3. Why

**Eight seams for one subject.** A deployment that signs people in fills, today:

| Seam | Where | Shape |
|---|---|---|
| `auth` | `createServer({ auth: createAuth({ adapters, sessions, events, api, tokens, secret, cookie, identity }) })` | a factory's result |
| the account store | `createAuth({ adapters })` | ~40 flat optional functions (`IdentityAdapters & AccountAdapters`) |
| `access` | `createServer({ access })` | a function |
| `spaceAccounts` | `createServer({ spaceAccounts: { authOf, access } })` | a config |
| `signIn` | `createServer({ signIn })` | a config (OAuth 2.1 client: "Sign in with Plitzi") |
| providers | `createSocialAuth({ providers, linkAccount, resolveProvider, providerForEmail })`, mounted by hand | a factory's result |
| identity adapters | `adapters: { getUser, authenticate, endSession, endSessions, exchangeCredential }` | adapters, beside the space's |
| `ctx.visitors.get` | `action.lookups.getVisitor` | a lookup |

Each was right where it was added. Together they are a surface nobody reads whole: which to fill for "my backend signs
people in", what wins when two answer the same question (`adapters.getUser` and `auth`'s), and which of the 40 functions
a flow needs is learnt by reading the server. `plitzi-sdk-server` shows the cost: ~5,700 lines across `services/auth`,
`spaceAccounts`, `sso` and `api/auth`, a good part of it glue between these seams — wrapping `getUser` for a space's
visitors, recomposing `ssrAdapters`, re-deriving what `createAuth` already knows.

**The flat store hides what a deployment offers.** "What is absent decides what is offered" is the right rule, but over
40 functions it is decided function by function: password reset needs `findByEmail` and `setResetToken` and `sendMail`;
a deployment that implements two of the three offers nothing and is not told why.

**A backend reached through its API had no place.** The last changes (`sessions`, `verifyCredentials`, `events`) made
`createAuth` serve one, but they added options to an object that already had too many.

## 4. The adapter

```ts
createServer({
  adapters: {
    getSpaceDeployment,
    getOfflineData,
    users: {
      accounts,   // who people are — the only part every deployment writes
      sessions,   // where sessions are kept
      providers,  // other ways in: OpenID Connect, social, an organization's SSO, another Plitzi
      access,     // what a person may do on the page asked for, beyond their account's roles
      spaces,     // spaces that sign their own people in
      events      // what the accounts' backend tells as it happens (webhooks)
    }
  },
  auth: { tokens, secret, cookie, policy }   // how credentials are made: settings, not data
});
```

`users` is a plain object, as every adapter is: the server checks it as it starts (§5) and assembles the flows from
it. It is data: whatever reads or writes a person. How credentials are signed, what the cookies are called and what a
password must be are the deployment's settings, and stay a server option (`auth`) — the same split `adapters` and the
rest of `createServer`'s options already make. A project fills `auth` itself (§7); `plitzi-sdk-server` reads it from
its settings.

### 4.1 `accounts` — grouped by what a flow needs

```ts
accounts: {
  // Always: who a session is, read as it is made and renewed.
  findById, loadAccess,
  // Signing in with a password: the backend checks it, or a hash kept here is.
  verifyCredentials?,                                        // a backend's own sign-in (its API)
  password?: { findByUsername, setPassword?, signInRefused?, hash?, verify? }, // hash/verify: the store's own format
  // Each group whole or absent — absent, its flows are not offered, and `/auth/capabilities` says so.
  signup?:       { createAccount, refused? },
  recovery?:     { setResetToken, findByResetToken },            // needs `mail`
  verification?: { setValidationToken, findByValidationToken, setVerified },  // needs `mail`
  email?:        { setPendingEmail, findByPendingEmail, clearPendingEmail }, // a confirmed change; needs `mail`
  profile?:      { updateAccount, deleteAccount?, deletionBlockers? },
  mfa?:          { load, save, remove },
  codes?:        { save, find, consume },                        // passwordless; needs `mail`
  admin?:        { list, setStatus, setRoles },
  memberships?:  { find },                                       // space-level checks (`auth.can`)
  mail?:         { send }
}
```

A group is checked whole when the server starts: a group with one function missing is refused, naming it — never a flow
silently not offered. A group that needs `mail` without it is refused the same way.

`ctx.visitors.get` is answered by `users.visitors.find(spaceId, environment, who)`: who belongs to the space, by
username or id. Without it, any account `accounts` keeps (`findById`, `password.findByUsername`), its public fields
alone. Either way the engine filters what code sees of a person as it always did — never an email.

### 4.2 `sessions`

Any key-value store (`SessionKv`: `get`, `set`, `delete`, `increment`, `swap`) — `createFileKv`, `createSqliteKv`, a
database's, Redis — kept by `createKvSessions`, or a session store of the deployment's own (`SessionStore`: the session
half of today's account store, for one that keeps sessions in its own tables). Never the space's `kv`: a space's code
must not read its people's sessions. Absent: in memory, said once at start — a restart signs everybody out, and each
process of a fleet keeps its own (a project is given `state/sessions.db`, §7).

### 4.3 `providers`

```ts
providers: {
  list: [createOidcProvider({ … }), google({ … })],
  linkAccount,                      // who comes back
  resolveProvider?, providerForEmail?,   // an organization's own SSO, resolved per request
  exchange?,                        // a credential the browser got from a provider (today's exchangeCredential)
  plitzi?                           // signing in through another Plitzi (today's `signIn`)
}
```

### 4.4 `tenants`

`adapters.tenants` — the directory a request's tenant resolves through, the store the `tenant.*` tasks write, and who
of a tenant's people holds what (`createFileTenants`' shape: `{ directory, store, access }`). Today it is three inputs
(`createSpaceAdapters({ tenants })`, `action.lookups.tenants`, `access`) that a deployment keeps in step by hand. Its
`access` runs before `users.access`.

### 4.5 `access`, `spaces`, `events`

- `access(user, req)` — today's `createServer({ access })`, unchanged. A project's tenants' people (`state/tenants.json`)
  are chained before it, as `serveProject` does now.
- `spaces: { usersOf(spaceId, environment) }` — a space that signs its own people in has its own `users` (today's
  `spaceAccounts.authOf`, answering a whole auth). Its `access` is its own `users.access`. What sets a space's people
  apart is the server's, not the deployment's to repeat: a realm of its own per space and environment (the issuer
  `<issuer>/spaces/<id>/<environment>`, so a session of one space is nothing in another nor on the deployment) and a
  cookie of its own (`<name>_space`, on the space's host alone). The server makes each space's auth once per `users`
  object it is handed; when to hand a new one — a space's accounts turned off or moved — is the deployment's.
- `events` — today's `createAuth({ events })`, unchanged.

### 4.6 What disappears

`createServer({ auth: Auth, access, spaceAccounts, signIn })`, `adapters.getUser` / `authenticate` / `endSession` /
`endSessions` / `exchangeCredential`, `createSocialAuth` mounted by hand, `lookups.getVisitor`, and the flat
`AccountAdapters` / `IdentityAdapters` as a deployment's input. `createAuth` stays, internal: what the server assembles
`users` with. A deployment with no account store of its own still has one: `createMysqlStore` (`@plitzi/sdk-kernel/mysql`)
answers `accounts` and `sessions`, grouped.

**Bringing your own identity entirely** (`getUser`/`authenticate`/`endSession` without any account here) is removed, not
moved: `accounts` + `verifyCredentials` + `sessions` covers it with one way of doing it — the sessions are always the
server's, and the backend is asked only to sign in and to say who an id is. A deployment whose every request must ask
its backend does so in `access`.

## 5. Errors and messages

- At start: each group whole or refused, naming the missing function and the flow it would serve (`accounts.recovery
  has setResetToken but no findByResetToken: password reset is not offered until it has both`).
- `users` without `findById` / `loadAccess`, or with neither `verifyCredentials`, `password` nor `providers`: refused —
  nobody could sign in.
- `sessions` that is the space's `kv`: refused at start.
- `/auth/capabilities` answers per group, with why one is off (`recovery: false — no mail`).

## 6. Migration

No production yet: the contract changes everywhere at once (AGENTS.md § How we work, "no legacy shims").

| Where | What changes |
|---|---|
| `apps/server` | `users` and `tenants` in `SSRPageAdapters`; `auth` becomes settings; `createServer` assembles `createAuth`, the social routes, access and space accounts from `users`; the eight seams of §2 removed |
| `packages/sdk-kernel` | `AccountAdapters` grouped (`UsersAccounts`); `createMysqlStore` returns `{ accounts, sessions }`; `createKvSessions` is `sessions`' default shape |
| `packages/sdk-actions` | `lookups.getVisitor` and `lookups.tenants` removed; the engine reads `adapters.users.visitors` and `adapters.tenants.store` (`EngineAdapters`) |
| `examples/self-hosting` | 03 (sessions) and 04 (MySQL) rewritten: a page of what they show, not of wiring |
| CLI | `src/config/serverOptions.ts` says `users` (§6); `create --from`'s note for a space's visitors; skills' functions reference; a migration in `apps/cli/src/migrations/changes/` for `auth`/`access`/`tenants` in existing projects |
| `plitzi-sdk-server` | `plitziAuth.ts`, `accountAdapters.ts`, `identity.ts`, `spaceAccounts/auth.ts`, `sso`, `ssr/ssrAdapters.ts` (visitors) become one `users` per role and one per space; the glue between seams goes |
| docs | `apps/server/README.md` § User authentication, `docs/en/backends.md`, `docs/en/server-packages.md` |

## 7. A project

`serveProject` fills what the project's server already holds, so a project says only who its people are:

```ts
// src/config/serverOptions.ts
export const serverOptions: ProjectServerOptions = {
  adapters: {
    users: { accounts: salonAccounts, events: { secret: process.env.BACKEND_EVENTS_SECRET } },
    tenants: salonTenants   // only when the backend keeps them; else state/tenants.json
  }
};
```

- `auth.tokens.keys`: `PLITZI_TOKEN_KEYS`, else made once and kept in `state/auth-keys.json` (never committed).
- `auth.tokens.issuer`: `PUBLIC_URL`, else the project's mark.
- `auth.secret`: derived from `PLITZI_SIGNING_SECRET`.
- `users.sessions`: `state/sessions.db` (`createSqliteKv`), shared by every process of the server.
- `users.access`: the project's tenants' people, then the project's own.

A project's `adapters` are the data it brings: `serveProject` still wires the space's own (`getSpaceDeployment`,
`getOfflineData`, …) from the project's layout, and a project's `adapters` adds to them — never replaces one it wires,
which is refused at start, naming it. Today's `tenants` option of `ProjectServerOptions` becomes `adapters.tenants`.

## 8. Phases

1. **This RFC** — the shape, reviewed.
2. **`users` and `tenants` in the server and the kernel** — the adapters, grouped `accounts`, `createMysqlStore`, the
   seams of §3 removed; every test of `core/auth` and the e2e of the examples kept green on the new shape.
3. **Projects and docs** — `serveProject` (§7), the CLI scaffold, skills and migration, the examples, the guides.
4. **`plitzi-sdk-server`** — onto `users` and `tenants`, its glue removed; its suites green with the workspace portaled.
5. **The engine's last two inputs from outside** — `lookups.getVisitor` becomes `users.visitors`, `lookups.tenants`
   goes (the store is `adapters.tenants.store`, for the page server, the worker and `plitzi-sdk-server`'s rehearsals).

## 8.1 Done, and how it differs from the plan

- `users` and `tenants` are adapters of `createServer` and `createPlatform`; `createAuth({ users, ...settings })` stays for
  a host serving `/auth` itself; `createAuthAdapters`, `access`, `spaceAccounts`, `signIn` and the identity adapters as
  input are gone. Examples 03 and 04, `e2e` and the CLI's scaffold, skills and migration (`usersAdapter`) follow.
- `tenants.store` and `tenants.access` are optional: a deployment whose tenants are kept elsewhere only reads them.
  The directory reaches the resolution through `getSpaceDeployment.withTenants`, which `createSpaceAdapters` answers —
  the tenant step stays where it was, before `decorate`.
- `createMysqlStore` takes `mail` in its config: the groups that mail are offered only with it, rather than a store
  whose `recovery` the server would refuse to start with.
- `jsonwebtoken` loads with the first credential signed or checked (`jsonWebTokens`, `@plitzi/sdk-kernel/tokens`): a
  server now makes its auth itself, and a page-only one would otherwise load the library at start.
- How a password is hashed is the accounts' (`accounts.password.hash` / `verify`), not `auth.policy`: a space's own
  accounts keep the kernel's scrypt while the deployment's keep bcrypt, and a setting would hand one's to the other.
- A server whose `/auth` flows are served elsewhere says `auth.flows: false`: it reads who a request is and signs out of
  its host. A worker answers the same with `createUsersIdentity({ users, ...settings })`. Identity adapters handed to
  `createServer` another way are refused at start.
- `plitzi-sdk-server` gives every role the same people (`plitziUsers`, its account store grouped by flow): the api role
  serves `/auth` from `createAuth`, the ssr role takes `ssrUsers` (each person as the space looked at knows them —
  `access` — a space's own people, "Sign in with Plitzi") with `auth.flows: false`, the worker `createUsersIdentity`.
  Its shared resolution reads the tenants (`withTenants`) in every process, the api role's included.
- Phase 5: the engine takes `adapters` (`EngineAdapters`: `users.visitors`, `tenants.store`) beside `lookups`, from
  `createPageEngine`, `createWorker` and `createActionsModule` alike; `plitzi-sdk-server` answers a space's own people
  in `ssrUsers.visitors` and gives its tenants (`ssrTenants`) to the ssr and worker roles and to the builder's
  rehearsals. `adapters.actions` is not made (§10).

## 9. Decided

- `users` is a plain object, like every adapter; no `createUsers`.
- Bringing one's own identity entirely (`getUser`/`authenticate`/`endSession`) is removed: one way, §4.6.
- No `sessions`: in memory, said once at start.
- A space's own people: `users.spaces.usersOf`, its realm and cookie the server's (§4.5); "Sign in with Plitzi" on a
  space's host is a provider of the deployment's, `providers.plitzi`.
- Keys, the secret, the cookie and the password policy stay settings (`auth`), by the rule of §2; a project never writes
  them (§7).
- A space's tokens (`findSpaceToken`: a space's credentials, not a person's) are `users.grants: { find }` — the other
  half of who a request is, resolved by the same identity.
- `createAuth` stays public, taking `{ users, ...settings }` — the shape of `adapters.users` beside `auth` — for a host
  that serves `/auth` itself (`@plitzi/sdk-server/handlers`); `createServer` makes it from the same two.
- The groups of `accounts` are named as in §4.1.

## 10. Open questions

- **A space adapter.** `action.lookups` is not information beside the space: it is the space's own documents (its
  actions, credentials, data, flags) read at a revision — the same seam as `getSpaceDeployment`, `getOfflineData` and
  `getFunctions`. Should those be grouped into one `adapters.space` (`{ deployment, offlineData, functions, actions,
  credentials, data, flags }`), so that what a deployment fills for its spaces is one object as its people are? Not
  decided: it renames every deployment's adapters for a grouping, not a capability; worth it only if a deployment's
  wiring of its spaces turns out as scattered as its people's was.
