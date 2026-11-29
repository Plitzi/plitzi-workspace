# Tenants

One space can serve many businesses: a booking product for salons, a shop builder for small stores, a portal each client
of an agency opens at its own address. Each business — a **tenant** — runs the same pages, with its own name and look,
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
    standard: { label: 'Standard', features: ['payments'] }
  },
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
- **`secrets`**: what a tenant keeps sealed for the space's actions — the key of its own payment account (`tenant.setSecrets`):
  never answered back, never sent to a page, and read only by a step whose credential is `tenant`
  (`{ task: 'http.request', credential: 'tenant', params: { … } }` — on the step, not among its params —
  `{{ credential.stripeKey }}`) — those its plan includes, on a tenant's request.
- **`roles`**: the roles a tenant's people hold — in their tenant, never across the space.
- **`signup`**: a signed-in account may create a tenant (`tenant.create`) and becomes its first owner — served at once
  (`true`) or `pending` until the space's own people take it (`'review'`, `tenant.setStatus`).

**Each environment keeps its own tenants** — their people, roles, invitations and data: a business made in staging is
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
- A page may say which of the two it is for (its `tenant` attribute, `pageServedFor` in
  `packages/sdk-shared/src/tenants/pageTenant.ts`): `required`, only under a tenant — its dashboard; `none`, only at the
  space's own address — its sign-up, its people's back-office; absent, at both. Asked for at the other, the page
  answers as one switched off by a flag does: the space's 404 page, with status 404 (the SDK's `NavigationProvider`).
- `serves` says what a tenant's own addresses serve (an environment and a revision): the platform's free sub-domain
  serves the draft, which is not where a business's address goes.

The resolved deployment carries `tenant: { id, slug, name, version, brand, addressedBy, basePath? }`. The page cache key
holds the tenant's id and `version`, which changes with every change of the tenant: a business that changes its colour
is a new key, and the next visitor sees it with nothing invalidated.

## Branding

On a tenant's page:

- **Bindings** read the `tenant` source: `{{ tenant.name }}`, `{{ tenant.slug }}`, `{{ tenant.brand.<field> }}` — every
  field of the contract, the tenant's value or the default — `{{ tenant.plan }}` and `{{ tenant.features }}`. `tenant.slug` is empty on the space's own pages, which is
  how one page shows the product or the business (`visible: 'tenant.slug'` / `'!tenant.slug'`).
- **Tokens** are written into the page's head (`<style data-plitzi-tenant>`, `tenantCss`): a colour field with
  `token: 'brand'` is `--brand`, laid over the space's own variable of that name; a background picture is
  `--page-image: url("…")`, a choice of corners `--radius: 14px`.
- **The head** takes the fields marked `head`: the title, the icon, the share image (`tenantIdentity`).

## The space's own accounts

A space may sign its people in with **accounts of its own** — nobody's Plitzi account: Settings → Accounts, or
`createServer({ spaceAccounts: { authOf, access } })` (`apps/server/src/core/auth/spaceAccounts.ts`). On its host,
`/auth/*` is its own auth, under an issuer of its own (`<issuer>/spaces/<id>`): a session of one realm is nothing in
the other. The page signs in with `settings.userProvider: 'basic'` and the `/auth` paths; the `signInForm` element
draws it. A deployment may refuse new accounts past a limit (`signupRefused`: a 403, `signup-closed`).

On Plitzi the accounts are the kernel's MySQL account store, one table prefix per space, in the accounts database, the
address and the username **sealed** under the space's own data key (`@plitzi/sdk-kernel/sealing`, `personalSealing`);
their emails go out through the SMTP credential the space names, in its name.

## Roles in a tenant

On a tenant's page a person's permissions are those of the roles they hold **in that tenant** (`settings.tenants.roles`)
plus the ones they hold across the space (`settings.visitorRoles`): the product company's support may act on every
tenant; an owner of one is nobody at another. A role is given by address and claimed by the first verified account with
it.

## The tenant tasks

| Task               | Needs                                                  | Does                                                            |
| ------------------ | ------------------------------------------------------ | --------------------------------------------------------------- |
| `tenant.create`    | `signup`, a signed-in caller, no tenant in the address | creates it (`pending` under `'review'`); the caller holds `role` in it |
| `tenant.get`       | a tenant in the address                                | the tenant; its personal fields and domains for whoever manages it |
| `tenant.list`      | `tenantManage` across the space, or a schedule         | every tenant, a page at a time — those in `status` alone        |
| `tenant.setStatus` | `tenantManage` across the space, on its own pages      | takes (`active`), turns down (`rejected`) or stops (`suspended`) the tenant of a `slug` |
| `tenant.setPlan`   | `tenantManage` across the space, on its own pages      | puts the tenant of a `slug` on a plan of the contract — empty, the default |
| `tenant.setBrand`  | `tenantBrand`                                          | the fields given, checked against the contract and its plan — refused whole |
| `tenant.setSecrets`| `tenantManage`                                         | seals the secrets given (`null` drops one), its plan's alone; answers which it keeps |
| `tenant.invite`    | `tenantManage`                                         | a role of the contract, waiting for the address                 |
| `tenant.addDomain` | `tenantManage`                                         | the domain and the records that prove and route it              |

Every task but `tenant.setStatus` and `tenant.setPlan` acts on the request's tenant; none takes a tenant's id, and those
two — the space's people's, never a tenant's own: a business does not take itself nor choose its plan — name one by its
slug (`packages/sdk-actions/src/engine/tasks/tenant.ts`).
They are offered where the deployment keeps tenants (`lookups.tenants`, an `ActionTenantStore`).

## A tenant's data

A run for a tenant carries `ctx.tenant` (`{ id, slug }`), and what the platform scopes per space is scoped one level
down: `kv`, lists, realtime topics and jobs started from a tenant's request (`namespaceKv`, `realtimeScope`). Every
run's `kv` and lists are its environment's too: production's are the space's unqualified keys, another environment's
under `e~<environment>:`. A flow
reads `{{ tenant.id }}`; a function `ctx.tenant`. A `db.query` on a tenant's page should bind the tenant's id — the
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
deployment's tenants in one JSON file: `directory` for `createSpaceAdapters({ tenants })`, `store` for
`lookups.tenants`, and `access` for `createServer({ access })` — who of a tenant's people holds what. A brand's
personal fields are sealed when it is given `sealing`; without it, it says once that it keeps them unsealed. One
process writes it; a deployment with several keeps its tenants in its database behind the same two interfaces.

A project served by the CLI serves the tenants its space declares by path (`/acme`) and on `acme.localhost`, kept in
`state/tenants.json`; `PLITZI_SEALING_KEY` (32 bytes, base64) seals their personal fields.

## Trying a business in the builder

The builder's Variables → URL lists the draft's businesses (`TenantPicker`): the one picked is the canvas's
`server.tenant` (`TenantPreview`, its brand filled with the contract's defaults), so every binding, the head and the
`tenant` source read it, and its tokens are written over the space's in the canvas's document
(`TenantPreviewStyle`, the server's `tenantCss`). It is kept in the URL being tried (`urlTest.tenant`), so a scenario
remembers it, and it is never published.

What a page asks its server for — a render action, `/_action`, `/fn` — is answered for the space's own address: a run's
tenant is the one its request's address named, never one a request carries, the builder's included. To see a
business's server data, open its address.

## Left open, on purpose

- **Metering per tenant.** Server work is metered per space; a run already carries its tenant, so a business that
  spends most of a space's allowance can be told apart once a product needs it.
- **A customer database's health on the space's panel.** Its reads are bounded by a deadline and a store that does not
  answer is the space's 503, said in the log; the builder does not yet show its latency or its failures.
- **The platform as a processor of a product's people.** A space's own accounts export and delete themselves through
  `createAuth`'s flows, and deleting a space destroys its data key; anything beyond that (a product's own retention) is
  the product's.
