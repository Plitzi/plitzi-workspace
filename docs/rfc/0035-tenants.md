# RFC 0035 — Tenants: one space, many businesses

- **Status:** Accepted — the maintainer asked for it whole; decisions in §9
- **Author:** Plitzi
- **Date:** 2026-11-28
- **Scope:** `packages/sdk-shared` (the tenant contract, the brand helpers), `apps/server` (resolution, cache key, head,
  the space's own accounts), `packages/sdk-actions` (run context, scoped stores, the `tenant.*` tasks),
  `packages/sdk-auth` (signing in to a space's own accounts), `packages/sdk-variables` (the `tenant` source),
  `packages/sdk-elements` (the brand editor), `apps/builder` (Settings → Tenants, preview as a tenant),
  `packages/sdk-authoring` (declaring tenants, lint), `apps/mcp`; in `plitzi-sdk-server`: the tables, the adapters, the
  API and a demo seed

---

## 1. Summary

Company A builds a product on Plitzi — a booking system for small salons — and sells it to many businesses. Each
business has its own address, its own logo and colours, its own people who manage it, and its own data. None of them
are Plitzi users: they are A's customers, and their own customers book a manicure without ever hearing of Plitzi.

Today that is one space per business, copied from a template and never updated again, or one space with every
business written into it by hand. This RFC makes **the tenant** a concept of the space: one space serves every
business, each one resolved from the request, branded from a contract the space declares, managed by its own people,
and holding its own data — so A ships one product, once, and every business gets it.

The design rests on a rule the platform already keeps between spaces and extends one level down: **a tenant is
named by where the request arrived, never by anything it carries.** What a run, a page or a store sees of a tenant is
what the resolution put there.

## 2. The people

| Who | Example | What they are to the platform |
| --- | --- | --- |
| A's team | builds the product | Plitzi users: they edit the space in the builder |
| A tenant's people | the owner of client A | **The space's own accounts**, holding a role in that tenant: they sign in on the product and manage their business from its pages |
| A tenant's customers | someone booking a manicure | Visitors, signed in or not, on that tenant's pages |

A tenant's people never open the builder. Their console is pages of A's product.

## 3. What exists already

Every row was read in the code for this RFC.

| Piece | Where | What it gives this |
| --- | --- | --- |
| Resolving a request to a space | `apps/server` `createSpaceAdapters({ resolvers, decorate })`; `plitzi-sdk-server` `services/ssr/spaceResolution.ts` | An ordered chain of resolvers (render grant, preview, the platform's wildcard, a verified domain), and `decorate`, which adds what changes apart from the revision (`flagsVersion`, `draftVersion`) to the resolved deployment |
| The page cache key | `apps/server` `helpers/cache/keys.ts` (`HTML_KEY_FIELDS`) | Already keyed by `hostname`, `path` and `flags` (the flags' version read off the resolved deployment): a value that changes apart from the revision reaches the next visitor without invalidating anything |
| Invalidation by host | `CacheFilter { spaceId, environment, hostname }`; `plitzi-sdk-server` `redis/renderedPages.ts` | Dropping one host's pages, from every replica's memory and from Redis |
| Style tokens → CSS | `sdk-variables` `styleVariablesToCss` | Tokens (`color`, `spacing`, `shadow`, `custom`) written as custom properties on `:root`, light and dark answered — the function a tenant's overrides go through unchanged |
| Values per host | `SchemaVariable.subValues: { when, value }[]`; flags' rules | Rules see the host: a variable or a flag can already differ per domain — written into the document, one rule per host |
| Visitor roles | `settings.visitorRoles`; `space_visitor`; `plitzi-sdk-server` `services/auth/visitors.ts` | A space's roles and what each gives; held by email, space-wide, by Plitzi accounts that signed in with "Sign in with Plitzi" |
| A whole account system | `apps/server` `createAuth`; kernel `AccountAdapters`; `@plitzi/sdk-kernel/mysql` | Passwords, verification, reset, second factor, sessions and their renewal over an adapter — and tables with every adapter already implemented |
| Per-space isolation of a run's stores | `sdk-actions` `engine/runtime/namespaceKv.ts` | Every kv and list key prefixed `action:<spaceId>:` at the runner, "so a deployment's own tasks inherit it too" |
| A space's database | `sdk-actions` `tasks/db.ts` (`db.query`) | Statements against a database the space declared as a credential, values bound, templates refused in SQL |
| Route parameters | `sdk-navigation` (`/:lang/blog/:slug`) | A tenant addressed by path (`/acme`) needs no DNS |
| What the platform keeps | RFC 0008 (collections removed); customer-owned storage | Plitzi keeps a space's configuration and operational state, not its content: content comes through connectors, files live in the customer's buckets |

What does not exist: a tenant, a way to brand per request, roles held in one part of a space, accounts that belong to
a space rather than to Plitzi, and stores scoped below the space.

## 4. The tenant

A tenant is **who the space serves**: a slug, a name, a status, its addresses and its brand. What a tenant *is* is the
mechanism's (`@plitzi/sdk-shared`'s types, `apps/server`'s rules); **where tenants are kept is a store**, chosen per
deployment and, on Plitzi, per space (§7).

A space declares **the contract** — what a tenant may brand and the roles its people hold — published and exported
with it like `visitorRoles`:

```ts
settings.tenants = {
  // What a tenant may brand. Each field has a type, a default, and what it drives.
  brand: {
    logo:    { type: 'image', label: 'Logo', default: '/assets/logo.svg', head: 'icon' },
    name:    { type: 'text',  label: 'Business name', default: 'Your business', head: 'title' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true },
    font:    { type: 'font',  label: 'Typeface', options: ['Inter', 'Fraunces', 'DM Sans'], token: 'font-sans' },
    // Personal data is declared so: sealed at rest, never in a log, never in a cache key (§7.3).
    phone:   { type: 'phone', label: 'Phone', pii: true }
  },
  // The roles a tenant's people hold — in their tenant, never across the space.
  roles: { owner: ['tenantManage', 'tenantBrand'], staff: ['ordersManage'] },
  // Any signed-in account may create a tenant and become its first owner.
  signup: true
};
```

**How the space serves its tenants** is the deployment's, kept beside its domains (`Tenancy`, Settings → Tenants):
how a request may name one (`addressing`: `domain`, `subdomain`, `path`), whether a request that names none is a 404
(`required`), and what a tenant's own addresses serve (`serves`: an environment and a revision — the platform's free
sub-domain serves the draft, which is not where a business's address goes). In the document they would be a second
source of truth for something the resolution reads before the document is ever loaded.

The contract is the space's; the values are each tenant's. A new field takes its default for every tenant; a field
the space drops is ignored where a tenant still has it, and said in the tenant panel. A version of the product never
breaks a business — which was the whole problem with copies.

## 5. Resolving a tenant

**The mechanism is `apps/server`'s; the data is the deployment's.** Once a request has resolved to a space, a tenant
step runs over an adapter every deployment supplies (`tenants.resolve`), self-hosters included:

1. `domain`: the host is a tenant's verified domain → that tenant. Proven the way a space's domain is.
2. `subdomain`: the host's first label names a tenant, in one of two shapes:
   - **on the platform's spaces domain**, `<tenant>--<space>.plitzi.app`: one label, so the spaces' wildcard — its
     certificate and its ingress — already covers it, and nothing has to be provisioned for a new tenant;
   - **under the product's own wildcard**, `<tenant>.turnero.example`: the space proves `*.turnero.example` once (a
     record on the zone, as a domain is proven), and the edge must terminate TLS for that wildcard. That last part is
     the cluster's (`plitzi-platform`: TLS ends at Cloudflare's edge) and is agreed with it; the resolution here does
     not depend on how.
3. `path`: the route's first segment is a tenant's `slug` → that tenant. It is taken off the request before any route
   reads it (`tenantPathStage`, in the page server and in the worker): `/acme/auth/login`, `/acme/_action` and
   `/acme/orders` reach the sign-in routes, the actions and the page `/orders`; every link and request the page makes
   carries the prefix back.
4. None: `required` decides — the space's own pages, or its 404.

A slug is one DNS label (`[a-z0-9-]`, no `--`, not a route the space already has), so the same slug works in every
shape and a tenant moves between them without a new name.

The resolved deployment gains `tenant: { id, slug, version }`. Then:

- **The page cache key gains `tenant`** — its id and `brand_version`. A business that changes its colour is a new key:
  the next visitor sees it without anything invalidated, exactly as a flag turned in production does today.
  Invalidation by host still drops the old pages from memory.
- **A suspended tenant** answers the space's 404 — not a different message per reason, which would say what exists.
- **The tenant is never read from input**: not a query parameter, not a header, not a body. A run, a page and a store
  see the tenant the resolution found, or none.

## 6. Branding

What the contract declares reaches a page three ways, all from the one resolution:

- **Bindings:** the `tenant` source — `{{ tenant.name }}`, `{{ tenant.brand.logo }}`, `{{ tenant.slug }}` — read like
  `flags.*`, through `sdk-variables`.
- **Tokens:** every field with a `token` is written by `styleVariablesToCss` into a `<style data-tenant>` block placed
  after the space's stylesheet, with the page's nonce. The space's stylesheet stays one cached file shared by every
  tenant; the tenant's block is a few lines. `scale: true` writes the colour's scale (`--primary-50` … `--primary-950`)
  and its readable foreground (`--primary-foreground`), picked for WCAG AA contrast — a value whose best foreground
  still fails AA is refused when it is saved, naming the contrast, not drawn illegible.
- **The head:** a field with `head` is the page's icon, title or social image unless the page sets its own.

Light and dark: a brand colour is one value for both schemes in this round; a field taking `{ light, dark }` is left
open.

## 7. The space's own accounts, and where everything is kept

### 7.1 Accounts

A tenant's people sign in on the product, with the product's look, and are nobody's Plitzi account.

- A space declares `settings.userProvider: 'space'`. Its host then serves the `/auth/*` flows of `createAuth` — sign up,
  sign in, verify, reset, second factor, sessions — over an adapter **scoped to that space**: an address is an account
  once per space, and an account of one space is nothing in another.
- The screens are the space's own pages, drawn by the space and talking to `/auth/*`; emails go out through the space's
  SMTP credential when it has one, in its name.
- "Sign in with Plitzi" stays, for spaces whose visitors are Plitzi's people; a space picks one.
- Where those accounts are kept is a store, as tenants are (§7.2).

### 7.2 Stores

The mechanism asks two contracts and assumes no schema:

- **`TenantStore`** — find a tenant by slug or domain (what a request resolves through, so it is read through a cache
  keyed by the tenant's version), create, update its brand, list, suspend; its domains and their proof.
- **The space's account store** — the kernel's `AccountAdapters`, scoped to one space.

Who supplies them:

| Where | Tenants and accounts kept in | Who runs it |
| --- | --- | --- |
| **Self-hosted** | the deployment's own adapters, or `@plitzi/sdk-kernel/mysql`'s tables with the tenant tables beside them | the customer, as everything else there |
| **Plitzi, managed** | the platform's tables (`space_tenant`, `space_tenant_domain`, `space_account` and its sessions and second factors), each row carrying its `space_id` | Plitzi |
| **Plitzi, the customer's database** | the same tables, created by the platform in a database the space declares as a credential (an engine the server has a driver for, as `db.query`'s), reached by the api and the page servers only | the customer: their database, their backups, their residency |

On Plitzi a space picks one in Settings → Tenants, and **its plan decides which it may pick** (§9). Moving between
them is a copy the platform does with the space read-only for its length, then a switch — never two stores answering
at once.

A store that does not answer is said, never guessed around: a request whose tenant cannot be read answers the space's
"temporarily unavailable" page (503, `Retry-After`), not another tenant and not the product's landing; the cache
holds a resolved tenant for its version, so a short outage of the customer's database is not an outage of every page.

The customer's database, as built (step 5):

- **One engine this round: MySQL and MariaDB**, the credential a space already declares for `db.query` (`engine: 'mysql'`,
  a DSN). Another engine is refused when it is chosen, naming the one there is.
- **The platform makes its tables there**, prefixed by the space — two spaces may share a database —
  (`plitzi_s<id>_tenant`, `_tenant_member`, `_tenant_invite`, and the kernel's account tables under `s<id>_`), the first time the store is chosen, and says what it made. A
  credential that cannot create a table is refused then, with the database's own words — never on a visitor's request.
- **What routes a request stays on the platform**: a tenant's domains (`space_tenant_domain`, keyed by the space and the
  tenant's slug) and the space's tenancy. A host is looked up before any space is known; it cannot fan out to every
  customer's database, and a domain is no person's data.
- **Every read and write goes through one repository** with two implementations — the platform's tables and the
  customer's — so the directory, the `tenant.*` tasks, the builder's admin and the members read one interface.


### 7.3 Personal data is sealed

Whichever store keeps them, the fields that are a person's — an account's address, name and phone; a brand field
declared `pii: true` — are **sealed at rest**:

- **Envelope encryption with a key per space.** Each space has its own data key (AES-256-GCM), itself sealed by the
  platform's key (`CREDENTIALS_ENCRYPTION_KEY`, the one `SpaceCredential` is sealed with today). Deleting a space
  destroys its data key: its people's data is unreadable everywhere it was copied — backups included.
- **Looked up without being read.** Signing in finds an account by its address: the store keeps an HMAC of the
  normalised address under a key derived per space (a blind index), unique per space, beside the sealed value. Nothing
  else is looked up by a personal field.
- **The customer's database holds only envelopes.** Its owner may export the space's data key from Settings, to read
  their own data without the platform; the export is recorded in the workspace's audit log.
- **Mandatory, unlike today's credentials.** Credentials are stored in the clear when no key is set (and the process
  warns); personal data is not: a deployment with tenants or a space's own accounts and no key refuses to start, and
  says which setting is missing.
- **Never in a log, a cache key, an analytics event or a search index.** The run's log and the activity feed name an
  account by its id.

What a product keeps of its own — a booking's name and phone in kv — is sealed the same way when the write asks for it
(`kv.set { …, sealed: true }`), with the same space key.

## 8. Roles, data and what a tenant's people do

### 8.1 Roles in a tenant

`space_visitor` gains `tenant_id` (nullable: a space-wide grant). On a tenant's pages, a person's permissions are those
of the roles they hold **in that tenant** plus their space-wide ones — the roles of `settings.tenants.roles` and of
`visitorRoles`. A's own staff, given a space-wide role, may act on every tenant; an owner of client A is nobody at
client B.

### 8.2 Tasks

| Task | Who may | What it does |
| --- | --- | --- |
| `tenant.create { slug, name }` | a signed-in account, where the space allows sign-up of tenants | Creates the tenant and makes the caller its `owner` — a business signs itself up |
| `tenant.invite { email, role }` | `tenantManage` in the request's tenant | A grant in that tenant, waiting for the address like `space_visitor` does today |
| `tenant.setBrand { brand }` | `tenantBrand` in the request's tenant | Checked against the contract, fields at once, the tenant's version renewed |
| `tenant.addDomain { domain }` | `tenantManage` | The records to publish: the proof, and where it points |
| `tenant.get` / `tenant.list` | the tenant's people / a space-wide role | What a console shows |

Every task acts on the request's tenant; none takes a tenant id as input.

### 8.3 Data

A run on a tenant's page carries `ctx.tenant`, and the stores the platform scopes per space are scoped one level down:

- **kv, lists, realtime topics and files**: keys prefixed `t:<tenantId>:` inside the space's own prefix, at the runner
  (`namespaceKv`), so every task and every function inherits it. A space-wide role may ask for the space's own
  scope explicitly (`scope: 'space'`), and nothing else crosses tenants.
- **The space's database** (`db.query`): the tenant's id is a bindable value (`{{ tenant.id }}`); the lint says when a
  statement on a tenant's page binds no tenant.
- **Schedules and jobs**: a job enqueued from a tenant's request runs in it; a schedule runs in the space, and may
  enumerate tenants with `tenant.list`.

What a tenant's business keeps — its services, hours, bookings — is the space's operational state or the space's
own database, as RFC 0008 says of every space.

### 8.4 The brand editor

**Not an element of its own** (decided while building it): a brand editor is a `form` of `formControl`s — `color`,
`tel`, `email`, `select` for a `font` — whose defaults are bound to `tenant.brand.<field>`, submitting to an action
whose step is `tenant.setBrand`. Every primitive it needs exists, and a widget for one use case is what the elements are
kept free of. The builder draws the contract as a form of its own (Settings → Tenants → Brand).

## 9. Decisions

Taken by the maintainer (2026-11-28):

- **Where tenants and accounts are kept**: both — managed by Plitzi, or the customer's own database — on Plitzi by
  plan; self-hosted, the customer's adapters (§7.2).
- **Personal data is encrypted** at rest in either (§7.3).
- **Addressing**: a tenant's domain, sub-domains, and path, in this round (§5).

Still open, proposed here:

- **Which plans hold what** (`services/pricing`, the one place): tenants on the plans that run server work; the
  managed store on all of them, bounded by `maxTenants` and `maxAccounts`; the customer's database from the Growth
  site plan (2026-11-28: a capability is a site plan's — a workspace plan gives its spaces none). Page views are counted per space, as today.
- **The product's own wildcard at the edge**: the cluster's work, agreed with its owner; `<tenant>--<space>` on the
  platform's domain needs none.

## 10. The demo: a sandbox of every case

**Everything the platform gains here is generic** — tenants, a brand contract, roles in a tenant, a space's own
accounts, scoped data, the brand editor — for any product that serves many businesses. The salon booking product is
the demo's alone, chosen because it is the easiest to picture; no name, type or rule of it reaches a package, a test of
a package or the platform's code.

The demo (`prisma/seeds/spaces/demo/<product>`) is company A's product with **two clients, A and B**, built to be the
sandbox every use case and edge case is tried in:

- **Client A** is reached by path (`/client-a`) and by the platform's sub-domain (`client-a--<product>.plitzi.local`);
  **client B** by a domain of its own and by the product's own wildcard. Every addressing, from one seed.
- **Each has an owner and a member of staff**, signing in with the space's own accounts.
- **The product's own pages** (no tenant): what it is, and sign-up of a new business (`tenant.create`).
- **A client's pages**: its services, its people, its hours, and booking — a service, a day, a free slot, a name and a
  phone (sealed) — confirmed on the page; its console: the agenda, services and hours, the brand editor, inviting
  staff.
- **The visual suite holds the edge cases** against it: two clients, two looks; a booking at A invisible at B; A's
  owner refused on B's console and B's staff refused A's brand; a brand change refused whole when one value fails
  (contrast, a picture off the site), and seen on the next load when it passes; a suspended client answering 404 at
  every address; a slug that names no client, and one that collides with a page; the space's own pages with no
  client; a session of A's never valid at B's host.

## 11. Order of work

Each step lands whole — tests, docs, the lint — before the next starts:

1. **The contract, the stores and resolution**: `settings.tenants` (types, authoring, lint); `TenantStore` and the
   space's account store as contracts; the managed tables and the space data keys with sealed fields and blind
   indexes; resolution by domain, sub-domain and path; the cache key; 404 for suspended, 503 for an unreadable store.
2. **Branding**: the `tenant` source, the token block, the head, the colour scale and the contrast check.
3. **Data**: `ctx.tenant`, the scoped stores, `{{ tenant.id }}` and its lint.
4. **Accounts and roles**: `userProvider: 'space'`, `space_visitor.tenant_id`, the `tenant.*` tasks.
5. **The customer's database** as a store, the copy between stores, the data key's export, and the plans.
6. **Surfaces**: the brand editor element, Settings → Tenants and preview-as-tenant in the builder, the MCP's reads,
   the guide (`docs/en/tenants.md`) and the skills.
7. **The demo** and its visual tests.

## 12. Risks

- **A tenant read from input** would be every other tenant's data: the resolution is the only writer of `ctx.tenant`,
  and a test holds that no task, function or page takes one from a request.
- **Cache size**: pages × tenants. The key already splits by host; a tenant addressed by path adds its id, and pages
  nobody visits are never rendered. The store's own bound decides, as now.
- **Personal data**: with the managed store, the platform is the processor of A's customers' identities: an account's
  export and deletion are offered from the first round, through `createAuth`'s own flows, and a space's deletion
  destroys its data key.
- **The customer's database** is a dependency the page servers now have: a slow one is a slow product. Its reads are
  cached by version and bounded by a deadline, and the space's panel shows its latency and failures.
- **A noisy tenant**: work is metered per space today; per-tenant metering is left open, the run already carries the
  tenant.
