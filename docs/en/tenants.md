# Tenants

One space can serve many tenants: a booking product for salons, a shop builder for small stores, a portal each client
of an agency opens at its own address. Each of them — a **tenant** — runs the same pages, with its own name and look,
its own address, its own people and its own data. Nothing is copied: a change to the space reaches every tenant at once,
and no tenant's customisation can drift from the product. This page is how that works across the stack.

## The contract and the deployment

What a tenant *is* and what it may change is the space's, in its document — the **contract**, `settings.tenants`
(`packages/sdk-shared/src/tenants/contract.ts`), published and exported with the space:

```ts
settings.tenants = {
  brand: {
    name: { type: 'text', label: 'Salon name', default: 'Your salon', head: 'title' },
    logo: { type: 'image', label: 'Logo', head: 'icon' },
    brand: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'brand', scale: true },
    corners: {
      type: 'choice',
      label: 'Corners',
      default: 'round',
      token: 'radius',
      options: [
        { value: 'square', label: 'Square', css: '0px' },
        { value: 'round', label: 'Rounded', css: '14px' }
      ]
    },
    phone: { type: 'phone', label: 'Phone', pii: true },
    payLink: { type: 'url', label: 'Payment link', feature: 'payments' }
  },
  plans: {
    free: { label: 'Free', features: [], default: true },
    standard: {
      label: 'Standard',
      features: ['payments'],
      price: { amount: 12, currency: 'EUR', interval: 'month' },
      seats: { included: 5, price: 4, most: 20 }
    }
  },
  billing: { provider: 'stripe', credential: 'stripe-billing' },
  secrets: { stripeKey: { label: 'Stripe secret key', feature: 'payments' } },
  roles: { owner: ['tenantManage', 'tenantBrand', 'bookingsManage'], staff: ['bookingsManage'] },
  signup: true
};
```

- **`brand`**: each field a tenant may set — `color`, `image`, `text`, `font`, `phone`, `email`, `url`, `choice` — with
  a label, a default and what it drives: `token` (a CSS custom property on the tenant's pages — a colour, with `scale`
  its shades 50–950; a typeface; an image as `url()`; a choice as its option's `css`), `head` (the page's `title`,
  `icon` or share `image`), `pii` (personal data: sealed at rest, never logged, never shown to a visitor through
  `tenant.get`), `feature` (only for a tenant whose plan includes it). A colour with a token must keep text readable on
  it (`AA`), checked when the contract is saved and when a tenant sets one. A `choice` offers two or more `options`; with
  a token, each says its `css` — a value of 80 characters at most, nothing that could leave the declaration.
- **`plans`**: what the space sells its tenants — each a `label` and the `features` it includes, one the `default`, where
  a tenant is until the space's people move it (`tenant.setPlan`). A field or a secret that needs a feature reads its
  default, and is refused when saved, on a plan without it — what a tenant wrote stays kept, unread, until it moves up.
  Pages read `{{ tenant.plan }}` and `{{ tenant.features }}`. A `feature` no plan sells is refused with the contract.
  A plan with a `price` (`{ amount, currency, interval: 'month' | 'year' }`) is one a tenant may subscribe to itself —
  [Plans a tenant pays for](#plans-a-tenant-pays-for); the `default` is free. A plan's `seats` are the people it holds,
  as the space counts them (its staff, its desks): `included`, and — at `price` each, every interval — more a tenant
  buys on top, up to `most` in all. A run's `ctx.tenant.seats` is the count; what a seat is, the space's code holds.
- **`billing`**: the space's payment provider — `stripe`, `paypal` or `paddle` — and the `credential` of its own account
  there (a credential of that kind). Required by a priced plan; unused while none is.
- **`secrets`**: what a tenant keeps sealed for the space's actions — the key of its own payment account (`tenant.setSecrets`):
  never answered back, never sent to a page, and read only by a step whose credential is `tenant`
  (`{ task: 'http.request', credential: 'tenant', params: { … } }`, `{{ credential.stripeKey }}`) — those its plan
  includes, on a tenant's request.
- **`roles`**: the roles a tenant's people hold — in their tenant, never across the space.
- **`signup`**: a signed-in account may create a tenant (`tenant.create`) and becomes its first owner — served at once
  (`true`) or `pending` until the space's own people take it (`'review'`, `tenant.setStatus`).

**Each environment keeps its own tenants** — their people, roles, invitations and data: a tenant made in staging is
never production's. A request reads the tenants of the environment it is served from (a tenant's own address, the one
its tenancy `serves`); the builder and the stores take the environment beside the space (`TenantScope`).

**Which tenants exist, how a request names one and where they are kept is the deployment's** (`TenantDirectory`,
`apps/server/src/adapters/space/tenants.ts`), as a space's domains are: the resolution reads it before the document is
ever loaded. A field added to the contract takes its default for every tenant; a field dropped is ignored where a tenant
still has it.

## Resolving a request's tenant

After a request resolves to its space, a tenant step runs over the deployment's directory (`createTenantStep`, inside
`createSpaceAdapters({ tenants })`). How a tenant may be named is the space's tenancy, `addressing`:

| Addressing  | Address                                                      | Named by                                                     |
| ----------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| `domain`    | `acme.com`                                                   | a verified domain of the tenant's (`tenantDomain` resolver)  |
| `subdomain` | `acme--<space>.plitzi.app`, or `acme.<product wildcard>`     | the host's first label (`wildcardSubdomain`, `tenantWildcard`) |
| `path`      | `<space host>/acme/orders`                                   | the route's first segment                                    |

A slug is one DNS label (`TENANT_SLUG`), so the same slug works in every shape. A path's tenant is taken off the request
before any route reads it (`tenantPathStage` of `@plitzi/sdk-kernel/deployment`, first in the page pipeline and in the
worker): `/acme/auth/login`, `/acme/_action` and `/acme/orders` reach the sign-in routes, the actions and the page
`/orders`. The page's router is mounted under the tenant's base (`server.basePath`, its `basename`); every request the
page makes carries it back (`underTenantBase`, `plitzi-tenant-base` meta).

- Only an **active** tenant is served: a `pending`, `rejected` or `suspended` one, and one that does not exist, answer
  the space's 404 at every address — never a message that says which.
- A store that cannot be read is a **503**, never a guess.
- `required: true` makes an address that names no tenant the 404; without it, the space's own pages answer there (the
  product's landing, its sign-up).
- **The tenant is never read from input**: not a query, a header or a body.
- A space that serves tenants is **two sites at its addresses**: its own, and each tenant's. A page says which it
  is of (its `tenant` attribute): `required`, a tenant's — served only under a tenant; `none`, the space's own —
  served only at its own address; absent, both, as a sign-in is. A **page folder** may say it too, and then it says it
  of every page in it and in the folders inside it, whatever a page says itself (`pageAudienceOf`, `folderTenantOf`
  in `packages/sdk-shared/src/tenants/pageTenant.ts`); a folder with an empty slug only groups its pages.
- The router sees only the pages of the site asked for (`getPaths(…, underTenant)` in
  `packages/sdk-shared/src/navigation/routes.ts`, the request's tenant deciding — its path, its sub-domain or its own
  domain): the product's home and a tenant's are both `/`, and each address draws its own. At one address a page of
  the site wins over one both share — a tenant's own sign-in over the shared one — and a page of the other site is
  no page at all: another answers, or the space's 404 page with status 404. The server's page match
  (`matchRscPage`), the browser's prefetch, `/sitemap.xml` and `/llms.txt` read the same — a tenant's sitemap lists
  its site's pages, under its path.
- Each site has its own **home** (`homeReplacedBy`, `packages/sdk-shared/src/navigation/routes.ts`): making a tenant's
  page the home leaves the product's where it is.
- `serves` says what a tenant's own addresses serve (an environment and a revision): the platform's free sub-domain
  serves the draft, which is not where a tenant's address goes.

The resolved deployment carries `tenant: { id, slug, name, version, brand, addressedBy, basePath? }`. The page cache key
holds the tenant's id and `version`, which changes with every change of the tenant: a tenant that changes its colour
is a new key, and the next visitor sees it with nothing invalidated.

## Branding

On a tenant's page:

- **Bindings** read the `tenant` source: `{{ tenant.name }}`, `{{ tenant.slug }}`, `{{ tenant.brand.<field> }}` — every
  field of the contract, the tenant's value or the default — `{{ tenant.plan }}` and `{{ tenant.features }}`. `tenant.slug` is empty on the space's own pages, which is
  how one page shows the product or the tenant (`visible: 'tenant.slug'` / `'!tenant.slug'`).
- **Tokens** are written into the page's head (`<style data-plitzi-tenant>`, `tenantCss`): a colour field with
  `token: 'brand'` is `--brand`, laid over the space's own variable of that name; a background picture is
  `--page-image: url("…")`, a choice of corners `--radius: 14px`.
- **The head** takes the fields marked `head`: the title, the icon, the share image (`tenantIdentity`).

## The space's own accounts

A space may sign its people in with **accounts of its own** — nobody's Plitzi account: Settings → Sign-in, *Your site's accounts*, or
`adapters.users.spaces: { usersOf(spaceId, environment) }` (`apps/server/src/core/auth/spaceAccounts.ts`). On its host,
`/auth/*` is its own auth, under an issuer of its own (`<issuer>/spaces/<id>/<environment>`) and a cookie of its own:
a session of one realm is nothing in the other. The page signs in with `settings.userProvider: 'basic'` and the `/auth` paths; the `signInForm` element
draws it. A deployment may refuse new accounts past a limit (`accounts.signup.refused`: a 403, `signup-closed`).

On Plitzi the accounts are the kernel's MySQL account store, one table prefix per space, in the accounts database, the
address and the username **sealed** under the space's own data key (`@plitzi/sdk-kernel/sealing`, `personalSealing`);
their emails go out through the SMTP credential the space names, in its name.

## Roles in a tenant

On a tenant's page a person's permissions are those of the roles they hold **in that tenant** (`settings.tenants.roles`)
plus the ones they hold across the space (`settings.visitorRoles`): the product company's support may act on every
tenant; an owner of one is nobody at another. A role is given by address and claimed by the first verified account with
it. Self-hosted, a deployment's accounts say both (`accounts.loadAccess`: `roles` across the space, `tenants` by slug),
and the server gives each what the space declares of it, as the platform does.

## The tenant tasks

| Task               | Needs                                                  | Does                                                            |
| ------------------ | ------------------------------------------------------ | --------------------------------------------------------------- |
| `tenant.create`    | `signup`, a signed-in caller, no tenant in the address | creates it (`pending` under `'review'`); the caller holds `role` in it |
| `tenant.get`       | a tenant in the address                                | the tenant; its personal fields and domains for whoever manages it |
| `tenant.list`      | `tenantManage` across the space, or a schedule         | every tenant, a page at a time — those in `status` alone        |
| `tenant.setStatus` | `tenantManage` across the space, on its own pages      | takes (`active`), turns down (`rejected`) or stops (`suspended`) the tenant of a `slug` |
| `tenant.setPlan`   | `tenantManage` across the space, on its own pages      | puts the tenant of a `slug` on a plan of the contract — empty, the default; one paid by hand ends |
| `tenant.renew`     | `tenantManage` across the space, on its own pages      | a plan the tenant of a `slug` paid by hand: its `seats` bought, paid `until` a day (UTC) |
| `tenant.suspendOverdue` | `tenantManage` across the space, or a schedule     | suspends every active tenant unpaid for more than `graceDays` (3) — why: `unpaid`; answers the slugs |
| `tenant.report`    | anyone, on a tenant's page                             | a report of it — `reason`, `details`, `contact` — for the space's people; once a day a person and tenant |
| `tenant.reports`   | `tenantManage` across the space, on its own pages      | the tenants with reports open (no `slug`), or one tenant's reports and whether they may hide it |
| `tenant.resolveReports` | `tenantManage` across the space, on its own pages | `dismiss` (a tenant they hid is served again) or `uphold` (suspended, `manual`, with a `note`) |
| `tenant.setAutoHide` | `tenantManage` across the space, on its own pages    | `on` (as every tenant starts) or `off`: whether its reports may hide it |
| `tenant.notify`    | a run for the tenant — a hook's, its page's            | writes to its own people: the accounts holding `roles`, and the address its brand keeps in `field` — a message each |
| `tenant.remindRenewals` | `tenantManage` across the space, or a schedule     | starts `renewDue` for each plan paid by hand running out within `daysAhead`, and `paymentFailed` (`provider: 'manual'`) for one that ran out unpaid — once a day it runs out on |
| `tenant.setBrand`  | `tenantBrand`                                          | the fields given, checked against the contract and its plan — refused whole |
| `tenant.setSecrets`| `tenantManage`                                         | seals the secrets given (`null` drops one), its plan's alone; answers which it keeps |
| `tenant.invite`    | `tenantManage`                                         | a role of the contract, waiting for the address                 |
| `tenant.addDomain` | `tenantManage`                                         | the domain and the records that prove and route it              |
| `tenant.setEmbedSites` | `tenantManage`                                     | the sites that may frame its pages — its own website embedding its booking — each an origin, its pages alone |
| `tenant.planCheckout` | `tenantManage`                                      | the checkout of a priced `plan` and the `seats` bought on top at the provider; answers its `url`, back on `returnTo` (the same site) |
| `tenant.planConfirm`  | `tenantManage`                                      | the return address's `query` seen at the provider: paid, this tenant's, this space's — it is on the plan |
| `tenant.planCancel`   | `tenantManage`                                      | stops its subscription when what it paid for runs out; the plan holds until then |
| `tenant.planSync`     | —                                                   | a subscription read again at the provider: the tenant's own on its page, the one a provider's `event` names elsewhere |

Every task but `tenant.setStatus`, `tenant.setPlan`, `tenant.renew` and `tenant.suspendOverdue` acts on the request's
tenant; none takes a tenant's id, and those — the space's people's, never a tenant's own: a tenant does not take itself
nor choose its plan — name one by its slug (`packages/sdk-actions/src/engine/tasks/tenant.ts`).
They are offered where the deployment keeps tenants (`adapters.tenants.store`, an `ActionTenantStore`).

### The store: its core and the groups it keeps

A store answers the core every deployment has — `create`, `get`, `find`, `list`, `setStatus` — and only the groups its
data has: `brand` (`setBrand`), `plans` (`setPlan`, `setSubscription`), `secrets` (`setSecrets`, `secrets`), `people`
(`list`), `invites` (`invite`), `domains` (`addDomain`) and `embedding` (`setEmbedSites`). A backend that keeps a
salon's name, address and status, and nothing more, is a store of the core alone. A task that needs a group the store
does not keep is refused, naming it (`not-kept`: `its tenant store has no \`brand\``); a read of one it does not keep
is none — no secrets, nobody to write to. The platform's store and `createFileTenants` keep every group.

What the space declares of its tenants (`settings.tenants`: roles, brand, plans, `signup`) is read off the space's
document at the run's revision (`ActionLookups.getTenantsContract`), never asked of the store: one source, whoever
keeps the tenants. A declaration that does not read is refused, saying what is wrong — never taken as a space that
serves none.

A tenant's id is its own for good: its data — `kv`, lists, jobs, topics — is kept under it, so a store never gives
an id out again, not even once its tenant is gone. A counter kept in memory, or an autoincrement a database reuses,
handed a new salon the bookings and clients of one that came before it; a UUID cannot.

### A tenant that signs itself up

`tenant.create` makes the tenant in the store — the deployment's own database, a backend's API or the platform's — and
gives its creator `role` there (`owner` unless said). `settings.tenants.signup` says what happens next: `true`, it is
served at once; `'review'`, it is `pending` (its pages a 404) until someone holding `tenantManage` across the space —
the product's support (`settings.visitorRoles`) — takes it with `tenant.setStatus` (`active`) or turns it down
(`rejected`); `false`, nobody signs one up. The creator holds the tenant from that call on: the server tells their
sessions (`adapters.users.accountChanged`), so they manage it without signing in again. A store refuses what its own
rules forbid — one salon to an account — with an `ActionRefusal`, which the caller reads; a taken address is `'taken'`.
An address the space or the server answers itself is taken before any store is asked (`routeSegmentsOf`,
`@plitzi/sdk-shared/tenants`): every page's first segment as the router reads it — its folders' slugs, its own, its id —
and the server's own (`auth`, `fn`, `health`…). A tenant reached by its path is named by that segment before any page,
so one named `admin` hid the back office from everybody.

A page of the space's own that sends a visitor into a tenant's address — the redirect after signing in, a link — asks
the server for it: the router of the space's pages has none of a tenant's, and drew "not found" for a page the server
serves.

Every refusal of these tasks that is the caller's to read — not signed in, a permission missing, an address taken, a
slug or a name that is not one, a tenant not there — is an `ActionRefusal` with a `code` (`unauthenticated`,
`forbidden`, `taken`, `invalid`, `not-found`, `gone`): a page reads it as `{{ step.error }}`. What the space or the
server lacks stays in the run's record.

## Plans a tenant pays for

A tenant subscribes to a priced plan on its own page, and the space's `billing` account is charged — the subscription
is the space's customer's, in its account; Plitzi takes no part. `tenant.planCheckout` makes the checkout and answers
where to send the tenant; back on `returnTo`, `tenant.planConfirm` hands the provider the query its return address
carried (`{{ navigation.queryParams|json_encode }}`) and puts the tenant on the plan once the provider says it is paid.

What a request carries only says which payment to look at. Who the subscription is for — the space, the environment,
the tenant and the plan, written on it when the checkout was made — and whether it is paid are read off the provider
with the space's key, so a tenant never gives itself a plan nor takes another's payment as its own; `tenant.setPlan`
stays the space's people's. A tenant that moves to another plan stops paying for the one it left at once (Stripe
credits what was not used); one that cancels keeps its plan until what it paid for runs out, then is on the default.

Point the provider's notifications at an action whose way in is a webhook and whose step is `tenant.planSync` with
`event: '{{ input|json_encode }}'` (`POST /_action/hook/<actionId>`): only the subscription's id is read off the body, and
where it stands is asked of the provider — a forged notification changes nothing. A tenant's own page can run it too,
to read its subscription again as its dashboard opens.

| Provider | Credential | What it needs of the account |
| -------- | ---------- | ---------------------------- |
| Stripe   | `stripe`: its secret key | Checkout in subscription mode; returns `?plan_session=` |
| PayPal   | `paypal`: an app's client ID and secret, live or sandbox | a product and a plan per price, made the first time; returns `?subscription_id=` |
| Paddle   | `paddle`: a Billing API key, live or sandbox | an approved default payment link; the return page loads Paddle.js and opens the checkout of `?_ptxn=` |

Seats bought are part of the subscription: the checkout charges the plan's price and each seat's, and writes how many
with its owner — read back off the provider like the plan. More or fewer is a checkout again, as another plan is.

The store keeps the subscription with the tenant (`ActionTenantRecord.billing`) and writes it with its plan at once
(`ActionTenantStore.setSubscription`); a manager's `tenant.get` reads where it stands, never the provider's ids.

### Paid by hand, and unpaid

A tenant may pay the space some other way — a transfer, cash. Its people keep it with `tenant.renew`: the plan, the
seats, and the day it is paid until (`provider: 'manual'`); no provider is asked of it, and the tenant cannot cancel it
(it ends when it is not renewed, or the space's people put the tenant on another plan). One that pays through the
provider is renewed there.

A subscription is unpaid — `past_due`, with `overdueSince` in the view — once the provider says a payment failed (since
it first said so), or past the day one paid by hand ran out. A schedule running `tenant.suspendOverdue` stops serving
those unpaid past the space's grace: each is `suspended`, nothing of it lost, and served again by itself once it is paid —
the provider saying so, or `tenant.renew`.

### Why a tenant is suspended

A suspended tenant keeps why (`ActionTenantRecord.suspension`: `reason`, `note`, `at`; dropped with any other status):
`unpaid` — `tenant.suspendOverdue` — is served again by a payment; `reports` — hidden by its reports — by the space's
people dismissing them; `manual` — `tenant.setStatus` with a `note`, the builder, reports upheld — only by them. A
payment never serves a tenant they stopped.

### What happens to a tenant, heard

`settings.tenants.hooks` names, by event, an action of the space's with a `later` trigger: `suspended` (with
`reason`, `note`), `served` (`after`), `reported` (`reason`, `details`, `contact`, `open`,
`hidden`), `paymentFailed` (`plan`, `provider`) and `renewDue` (`plan`, `renewsAt`). The platform starts it once a
tenant, in that tenant — with `{ event, tenant: { id, slug, name }, … }` as its input — whichever run it happened in,
a sweep over every tenant included (`ActionTaskContext.laterIn`, the platform's tasks alone). Its `later` trigger declares the fields it reads (`event`, `tenant` as JSON, `reason`…): what it does not declare is dropped, as from any way in. A hook that cannot be set
is said in the run's log; what happened stands. Its action writes to the tenant with `tenant.notify` — only ever the
tenant's own people (`ActionTenantStore.people`: a deployment's own store says who holds a role, at which address;
`createFileTenants` is given `emailOf`; a store that keeps no `people` is said in the run, naming the group) — or does
whatever else the space wants. A notice that reaches none of the addresses it wrote to fails its step, saying why: it
is retried as any failed step, and set aside, it is reported in the server's console. A deployment's own console that
changes a tenant outside any run starts the same hooks through the same queue (`tenantHooksOutside`, exported):
Plitzi's builder does, as it stops a tenant or serves it again.

### Reports

Anyone may report a tenant from its pages (`tenant.report`), account or not — once a day a person and tenant, a few an
hour in all. Reports are kept where only the space's people read them — the space's own store, never the tenant's
(`ctx.spaceKv`, the platform's tasks alone) — a tenant's latest 50 beside an inbox of those with reports open. The rule
is the space's, handed with each report — `hideAfter` (0, never) and `days`, read from its own settings
(`settings.get`) so its people change it from its pages: a tenant that many different people reported within the days is
hidden — suspended, `reports` — until the space's people decide: `tenant.resolveReports` dismisses (served again) or
upholds (stopped as their own decision). A tenant they vouch for is exempted with `tenant.setAutoHide` (`off`): its
reports are still taken. The reporter is answered the same whatever a report did.

## A tenant's data

A run for a tenant carries `ctx.tenant` (`{ id, slug }` — and to a function, what its plan holds as the code starts:
`plan`, `features`, `seats`), and what the platform scopes per space is scoped one level
down: `kv`, lists, realtime topics and jobs started from a tenant's request (`namespaceKv`, `realtimeScope`). Every
run's `kv` and lists are its environment's too: production's are the space's unqualified keys, another environment's
under `e~<environment>:`. A flow
reads `{{ tenant.id }}`; a function `ctx.tenant` — a task, a job and a route under `/fn/` on the tenant's address
alike (`RouteVisit.tenant`). A `db.query` on a tenant's page should bind the tenant's id — the
linter says when it does not (`db-query-without-tenant`).

## Where they are kept

| Deployment            | Tenants                                                     | Accounts                                     |
| --------------------- | ----------------------------------------------------------- | -------------------------------------------- |
| Plitzi                | the platform's tables (`space_tenant…`), or — from the Growth site plan — the space's own MySQL or MariaDB database, through a credential of it | the kernel's MySQL store, sealed, in either |
| Self-hosted           | its own `TenantDirectory` + `ActionTenantStore`, or `createFileTenants` | its own account adapters          |
| A project (`plitzi serve`) | `state/tenants.json` (`createFileTenants`)             | the project's `auth`                         |

On Plitzi a space moves between the two from Settings: its writes wait while every tenant, role, invitation and
account is copied as it is — a tenant's id (a UUID the platform makes, which its runs keep their data under), its
version, its people's sessions, every sealed value — then it reads the new store, and the old one is emptied.

**`createFileTenants({ file, contract, tenancy?, sealing?, log? })`** (`@plitzi/sdk-server/spaces`) keeps a
deployment's tenants in one JSON file, as `adapters.tenants` takes them: the `directory` a request's tenant resolves
through (in the resolution `createSpaceAdapters` makes), the `store` the `tenant.*` tasks write, and `access` — who of a
tenant's people holds what, asked before `adapters.users.access`: its members' roles and those the deployment's accounts
keep with the person (`loadAccess`'s `tenants`, by slug — a backend that says who owns which tenant), each counted as
the space declares it. A brand's personal fields are sealed when it is given `sealing`; without it, it says once that it keeps them unsealed. One
process writes it; a deployment with several keeps its tenants in its database behind the same two interfaces.

A project served by the CLI serves the tenants its space declares by path (`/acme`) and on `acme.localhost`, kept in
`state/tenants.json`; `PLITZI_SEALING_KEY` (32 bytes, base64) seals their personal fields. A project taken out of a
space (`plitzi create --from`) starts that file with the space's tenants, `.plitzi/tenants.json`
([projects from spaces](./projects-from-spaces.md)): served before anything is written, with nobody holding a role in
them.

## Trying a tenant in the builder

The Pages panel lists the two sites one under the other — **Your space**, then **Tenants**, then **Shared by
both** — each with its own pages, folders and layouts; a folder's tree is listed whole where its top folder is, and
what is of another site than where it is listed says so. A section's **+** makes a page, a folder or a layout for its
site; a page, a layout or a folder dragged onto a folder or a section moves there (`useMovePages`), and one left in a
layout of the other site is said at once. **Find a page** narrows every section to what a name or an address holds.
The map of pages draws each site as a frame around what is of it (`TreeCanvas`' `groups`), and a page or folder dropped
anywhere in one becomes of that site. A page's, a layout's and a folder's settings call it its **Site**: *Your space*,
*Tenants*, or *Shared by both*. Opening
a tenant's page tries the canvas as one of the draft's tenants (the last picked, else the first —
`TenantFollowsPage`); opening one of the space's own, as none. Previewed, an address draws the page of the site tried,
as the server does; edited, every page opens by its id.

A **layout** is of a site too (its `tenant`, or its folder's): a page renders only in a layout of its own site or of both,
and a page both share only in one both share (`page-layout-other-site`); the builder offers a page only those.

The builder's Variables → URL lists the draft's tenants (`TenantPicker`): the one picked is the canvas's
`server.tenant` (`TenantPreview`, its brand filled with the contract's defaults), so every binding, the head and the
`tenant` source read it, and its tokens are written over the space's in the canvas's document
(`TenantPreviewStyle`, the server's `tenantCss`). It is kept in the URL being tried (`urlTest.tenant`), so a scenario
remembers it, and it is never published.

What a page asks its server for — a render action, `/_action`, `/fn` — is answered for the space's own address: a run's
tenant is the one its request's address named, never one a request carries, the builder's included. To see a
tenant's server data, open its address.

## Left open, on purpose

- **Metering per tenant.** Server work is metered per space; a run already carries its tenant, so a tenant that
  spends most of a space's allowance can be told apart once a product needs it.
- **A customer database's health on the space's panel.** Its reads are bounded by a deadline and a store that does not
  answer is the space's 503, said in the log; the builder does not yet show its latency or its failures.
- **The platform as a processor of a product's people.** A space's own accounts export and delete themselves through
  `/auth` flows, and deleting a space destroys its data key; anything beyond that (a product's own retention) is
  the product's.
