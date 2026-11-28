# RFC 0035 — Tenants: one space, many businesses

- **Status:** Proposal — the maintainer asked for it whole; decisions in §9 before work starts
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
| A tenant's people | the owner of "Lola Nails" | **The space's own accounts**, holding a role in that tenant: they sign in on the product and manage their business from its pages |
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
| Route parameters | `sdk-navigation` (`/:lang/blog/:slug`) | A tenant addressed by path (`/lola`) needs no DNS |
| What the platform keeps | RFC 0008 (collections removed); customer-owned storage | Plitzi keeps a space's configuration and operational state, not its content: content comes through connectors, files live in the customer's buckets |

What does not exist: a tenant, a way to brand per request, roles held in one part of a space, accounts that belong to
a space rather than to Plitzi, and stores scoped below the space.

## 4. The tenant

A tenant is a row the platform keeps for a space — like its domains and its visitors, it is **who the space serves**,
not content:

```
space_tenant          id, space_id, slug (unique per space), name, status (active | suspended),
                      brand (JSON, checked against the contract), brand_version, created_at, updated_at
space_tenant_domain   id, tenant_id, domain (unique), is_verified, verification_token, verified_at, …
```

A space turns tenants on by declaring them, published and exported with it like `visitorRoles`:

```ts
settings.tenants = {
  // Where a request names its tenant, in order. `path` reads the route's first segment (`/lola/book`);
  // `domain` a tenant's own verified domain (`lolanails.com`).
  addressing: ['domain', 'path'],
  // What a request that names no tenant gets: the product's own pages (its landing, its sign-up), or a 404.
  required: false,
  // What a tenant may brand. Each field has a type, a default, and what it drives.
  brand: {
    logo:    { type: 'image', label: 'Logo', default: '/assets/logo.svg', head: 'icon' },
    name:    { type: 'text',  label: 'Business name', default: 'Your salon', head: 'title' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true },
    accent:  { type: 'color', label: 'Accent', default: '#f59e0b', token: 'accent' },
    font:    { type: 'font',  label: 'Typeface', options: ['Inter', 'Fraunces', 'DM Sans'], token: 'font-sans' },
    phone:   { type: 'text',  label: 'Phone' }
  },
  // The roles a tenant's people hold — in their tenant, never across the space.
  roles: { owner: ['tenantManage', 'tenantBrand', 'bookingsManage'], staff: ['bookingsManage'] }
};
```

The contract is the space's; the values are each tenant's. A new field takes its default for every tenant; a field
the space drops is ignored where a tenant still has it, and said in the tenant panel. A version of the product never
breaks a business — which was the whole problem with copies.

## 5. Resolving a tenant

**The mechanism is `apps/server`'s; the data is the deployment's.** Once a request has resolved to a space, a tenant
step runs over an adapter every deployment supplies (`tenants.resolve`), self-hosters included:

1. `domain`: the host is a tenant's verified domain → that tenant. Proven the way a space's domain is.
2. `path`: the route's first segment is a tenant's `slug` → that tenant; the page is matched on the rest
   (`/lola/book` renders `/book`), and every link the page draws keeps the prefix.
3. Neither: `required` decides — the space's own pages, or its 404.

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

Light and dark: a colour field may take both (`{ light, dark }`), as tokens already do; given one, the other is
derived from it.

## 7. The space's own accounts

A tenant's people sign in on the product, with the product's look, and are nobody's Plitzi account.

- A space declares `settings.userProvider: 'space'`. Its host then serves the `/auth/*` flows of `createAuth` — sign up,
  sign in, verify, reset, second factor, sessions — over an adapter **scoped to that space**: an address is an account
  once per space, and an account of one space is nothing in another.
- The screens are the space's own pages, drawn by the space and talking to `/auth/*`; emails go out through the space's
  SMTP credential when it has one, in its name.
- "Sign in with Plitzi" stays, for spaces whose visitors are Plitzi's people; a space picks one.
- Where those accounts are kept is **decision D1** (§9).

## 8. Roles, data and what a tenant's people do

### 8.1 Roles in a tenant

`space_visitor` gains `tenant_id` (nullable: a space-wide grant). On a tenant's pages, a person's permissions are those
of the roles they hold **in that tenant** plus their space-wide ones — the roles of `settings.tenants.roles` and of
`visitorRoles`. A's own staff, given a space-wide role, may act on every tenant; an owner of Lola Nails is nobody at
Barbería del Puerto.

### 8.2 Tasks

| Task | Who may | What it does |
| --- | --- | --- |
| `tenant.create { slug, name }` | a signed-in account, where the space allows sign-up of tenants | Creates the tenant and makes the caller its `owner` — a business signs itself up |
| `tenant.invite { email, role }` | `tenantManage` in the request's tenant | A grant in that tenant, waiting for the address like `space_visitor` does today |
| `tenant.brand.set { … }` | `tenantBrand` in the request's tenant | Checked against the contract, fields at once, `brand_version` renewed |
| `tenant.domain.add { domain }` | `tenantManage` | The record to publish, and the proof |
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

A `brandEditor` element (`sdk-elements`) draws the contract as a form — colour pickers with the contrast check, the
logo's upload into the space's own bucket under `tenants/<id>/`, the typefaces offered — with a live preview, and
saves through `tenant.brand.set`. A product may draw its own form instead; the task is the one way in.

## 9. Decisions for the maintainer

- **D1 — where a space's own accounts are kept.**
  (a) **The platform's tables** (`space_account`, its sessions and second factors), managed like Plitzi's own; the
  product does nothing to have them. (b) **The space's database**, through a credential and `@plitzi/sdk-kernel/mysql`'s
  tables: consistent with RFC 0008's "the store is the customer's", but every product must run a database before its
  first sign-in. *Recommended: (a).* Accounts are identity, not content — the platform already keeps Plitzi's and who
  holds a space's roles — and a product whose first screen needs a database is one nobody tries.
- **D2 — the tenant registry and its brand are the platform's.** Configuration of who a space serves, like its
  domains, visitors and flags; small, typed, and bounded by the contract. *Recommended: yes.*
- **D3 — addressing in this round: `path` and a tenant's own `domain`.** A sub-domain per tenant under the product's
  own domain (`lola.agenda.example`) needs a wildcard domain and a wildcard certificate per space; it is left for
  later, and `path` covers it meanwhile. *Recommended: yes.*
- **D4 — how many tenants a plan holds.** An entitlement (`maxTenants`), page views counted per space as today.

## 10. The demo: "Turnero"

A booking product for small salons, seeded like the other demos (`prisma/seeds/spaces/demo/turnero`):

- **The product's pages** (no tenant): what Turnero is, and "Create your salon" (`tenant.create`).
- **A salon's pages**, at `/<slug>` and on a salon's own domain locally: its services and prices, its people, its
  hours, and booking — a service, a day, a free slot, a name and a phone — confirmed on the page.
- **A salon's console**, signed in with the space's own accounts: today's agenda, services and hours, the brand
  editor, inviting staff.
- **Three salons seeded**, each branded apart — "Lola Nails Studio", "Barbería del Puerto", "Brisa Spa" — so one look
  at three addresses says what a tenant is.
- **The data**: services, hours and bookings in the space's kv and lists, scoped per tenant — a demo's scale; the
  guide says a product at scale binds `{{ tenant.id }}` in its own database.
- **The visual suite** holds it: three salons, three looks; a booking on one is invisible on another; an owner of one
  refused on another's console; a brand change seen on the next load.

## 11. Order of work

Each step lands whole — tests, docs, the lint — before the next starts:

1. **The contract and resolution**: `settings.tenants` (types, authoring, lint), the tables, `tenants.resolve`, the cache
   key, 404 for suspended.
2. **Branding**: the `tenant` source, the token block, the head, the colour scale and the contrast check.
3. **Data**: `ctx.tenant`, the scoped stores, `{{ tenant.id }}` and its lint.
4. **Accounts and roles**: `userProvider: 'space'` (per D1), `space_visitor.tenant_id`, the `tenant.*` tasks.
5. **Surfaces**: the brand editor element, Settings → Tenants and preview-as-tenant in the builder, the MCP's reads,
   the guide (`docs/en/tenants.md`) and the skills.
6. **The demo** and its visual tests.

## 12. Risks

- **A tenant read from input** would be every other tenant's data: the resolution is the only writer of `ctx.tenant`,
  and a test holds that no task, function or page takes one from a request.
- **Cache size**: pages × tenants. The key already splits by host; a tenant addressed by path adds its id, and pages
  nobody visits are never rendered. The store's own bound decides, as now.
- **Personal data**: a space's own accounts make the platform the processor of A's customers' identities (D1 a): an
  account's export and deletion have to be offered for them from the first round, through `createAuth`'s own flows.
- **A noisy tenant**: work is metered per space today; per-tenant metering is left open, the run already carries the
  tenant.
