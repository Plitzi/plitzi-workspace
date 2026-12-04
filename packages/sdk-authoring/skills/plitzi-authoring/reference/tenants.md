# Tenants: one space, many tenants

A space may serve many tenants — salons on a booking product, stores on a shop builder — each with its own look,
address, people and data, all on the same pages. Each one is a **tenant**. Which tenants exist and how each is reached
is the deployment's (Settings → Tenants); what a tenant may change is the space's, in `settings.tenants`.

## The contract

```ts
settings: {
  tenants: {
    brand: {
      name: { type: 'text', label: 'Salon name', default: 'Your salon', head: 'title', maxLength: 60 },
      logo: { type: 'image', label: 'Logo', head: 'icon' },
      brand: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'brand', scale: true },
      phone: { type: 'phone', label: 'Phone', pii: true }
    },
    roles: { owner: ['tenantManage', 'tenantBrand', 'bookingsManage'], staff: ['bookingsManage'] },
    signup: true
  }
}
```

- Field types: `color`, `image`, `text`, `font` (`options`), `phone`, `email`, `url`, `choice`. Each has a `label`; a
  `color` needs a `default`. A `choice` offers `options: [{ value, label, css? }]` and starts on its `default` — with a
  `token`, every option says the `css` the token takes (`corners`: `0px` / `14px` / `999px`); without one, a page reads
  the value (`{{ tenant.brand.layout == 'stacked' }}`). An `image` with a `token` is a CSS `url()` — a page background.
- `token: 'brand'` makes the colour the CSS variable `--brand` on the tenant's pages, over the space's own `brand`
  variable — declare that variable too, so the space's own pages have it. `scale: true` adds `--brand-50` … `--brand-950`.
  A colour with a token must keep text readable on it; the contract is refused otherwise.
- `head: 'title' | 'icon' | 'image'` puts the field in the page's head.
- `pii: true` marks personal data: sealed where it is kept, never logged, hidden from visitors.
- `plans` sells the tenants plans — `{ free: { label: 'Free', features: [], default: true }, standard: { label:
  'Standard', features: ['payments'] } }`, one the `default`. `feature: 'payments'` on a field (or a secret) keeps it at
  its default, and refuses to save it, on a plan without that feature. Pages read `{{ tenant.plan }}` and
  `{{ 'payments' in tenant.features }}`; the space's people move a tenant with `tenant.setPlan`. A plan with a
  `price: { amount: 12, currency: 'EUR', interval: 'month' }` a tenant subscribes to itself, through the space's
  `billing: { provider: 'stripe' | 'paypal' | 'paddle', credential: '<its account>' }` — `tenant.planCheckout` answers
  the checkout's `url`, `tenant.planConfirm` (the return's `{{ navigation.queryParams|json_encode }}`) puts it on the
  plan once the provider says it paid, `tenant.planCancel` stops it at the period's end, `tenant.planSync` keeps what a
  provider's webhook notification says (`event: '{{ input|json_encode }}'`). The default plan is free.
- A plan's `seats: { included: 5, price: 4, most: 20 }` are the people it holds — what a seat is (staff, desks) the
  space's code holds, reading `ctx.tenant.seats` (a function's `ctx.tenant` carries `plan`, `features` and `seats` as
  the code starts). A tenant buys seats on top with `tenant.planCheckout`'s `seats`. Paid by hand to the space,
  `tenant.renew` keeps the plan until a day; a schedule's `tenant.suspendOverdue` (`graceDays`) suspends whoever is
  unpaid past it (`billing.status: 'past_due'`, `billing.overdueSince` on `tenant.get`) — `suspension.reason: 'unpaid'`,
  served again by itself once paid; `tenant.setStatus`'s `note` suspends as `manual`, which only the space serves again.
- Anyone reports a tenant from its page (`tenant.report` — `reason` fraud, content, impersonation or other, `details`,
  `contact`, and the space's rule: `hideAfter` people within `days` hide it — read from `settings.get`, so the space's
  people set it from its pages); the space's people read `tenant.reports`, decide with
  `tenant.resolveReports` (`dismiss` / `uphold`), and exempt a tenant from being hidden with `tenant.setAutoHide`.
- `hooks: { suspended: 'salon-notice', reported: 'report-notice', … }` — events `suspended`, `served`, `reported`,
  `paymentFailed`, `renewDue` — start an action with a `later` trigger once a tenant, in it, with `{ event, tenant, … }`;
  its trigger declares the fields it reads (`event`, `tenant` as `json`, …); it writes to the tenant's own people with `tenant.notify` (`roles: 'owner'`, `field: 'email'`, through an SMTP
  credential). `tenant.remindRenewals` (a schedule) starts `renewDue`, and `paymentFailed` (`provider: 'manual'`) for a
  plan paid by hand whose day passed unpaid.
- `secrets` are a tenant's own keys — `{ stripeKey: { label: 'Stripe secret key', feature: 'payments' } }` — saved with
  `tenant.setSecrets`, never shown again, and read only by a step whose credential is the tenant:
  `{ task: 'http.request', credential: 'tenant', params: { headers: '{"Authorization": "Bearer {{ credential.stripeKey }}"}' } }`
  — `credential.*` exists only in the step that names it, never in another step or the answer.
- `roles` are held in one tenant only. `tenantManage` (people, domains) and `tenantBrand` (the brand) are the names the
  platform's tenant tasks ask for; the rest are your actions' own.
- `signup: true` lets a signed-in account create a tenant and own it; `signup: 'review'` creates it `pending`, served
  once a role across the space holding `tenantManage` takes it (`tenant.setStatus`). Only an `active` tenant is
  served: `pending`, `rejected` and `suspended` answer the 404.
- Each environment keeps its own tenants, people and data: a tenant made in staging is never production's.

## One page, two audiences

The same page answers with or without a tenant in the address. `tenant.slug` is empty on the space's own pages:

```ts
container({ visible: '!tenant.slug', children: [heading({ content: 'Bookings for small salons' })] }),
container({ visible: 'tenant.slug', children: [heading({ content: '', bind: { content: 'tenant.brand.name' } })] })
```

Read the brand as `tenant.brand.<field>` (the tenant's value, else the default), and `tenant.name`, `tenant.slug`. A
template over several fields is a binding with a transformer over `tenant.brand`:

```ts
bind: [{ to: 'content', source: 'tenant.brand', transformers: [{ action: 'twigTemplate', params: { template: '{{ source.phone }} · {{ source.email }}' } }] }]
```

Style with the token, `backgroundColor: 'var(--brand)'`. Links stay space-relative (`/book`): a page under a tenant's
path (`/acme/book`) carries its prefix itself.

The space is two sites at its addresses — its own (`tenant: 'none'`) and each tenant's (`tenant: 'required'`) — and
each page is of one, or of both when it says nothing (a sign-in). Never one page that draws both with `tenant.slug`
conditions: give each site its page, even at the same slug, and the request's tenant picks — each site its own home
at `''`, each address its own 404:

```ts
pageFolders: [
  { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' }, // every page in it: a tenant's
  { id: 'account', name: 'Account', slug: '' }                               // no slug: only groups, at both
],
pages: [
  page({ id: 'home', name: 'Home', slug: '', tenant: 'none', body: [/* the product's landing */] }),
  page({ id: 'salon', name: 'Salon home', slug: '', tenant: 'required', body: [/* a tenant's front page */] }),
  page({ id: 'today', name: 'Today', slug: '', folder: 'dashboard', body: [/* /acme/manage */] }),
  page({ id: 'sign-in', name: 'Sign in', slug: 'sign-in', folder: 'account', body: [/* both */] })
]
```

A folder's `tenant` is said of every page in it; a page saying the other site there is refused, as `tenant` in a
space without `settings.tenants` is. At one address a page of the site wins over one both share. Layouts take a
`tenant` too: a page renders in a layout of its site or of both, and a page both share only in one both share
(`page-layout-other-site`) — so each site has its own frame, and only the shared one reads `tenant.slug`. The builder's
Pages panel lists the sites one under the other.

## Server actions

A run on a tenant's page is that tenant's: its `kv` keys, lists and realtime topics are the tenant's alone, with
nothing to write — and every run's `kv` and lists are its environment's, so staging never reads production's. `{{ tenant.id }}` and `{{ tenant.slug }}` are in every flow's scope. A `db.query` must bind
`{{ tenant.id }}` (`db-query-without-tenant` says when it does not).

The tenant's own work goes through the platform's tasks, each acting on the request's tenant and asking for its
permission:

| Task | Params | Needs |
| --- | --- | --- |
| `tenant.create` | `slug`, `name`, `role` (`owner`) | `signup`, a session, no tenant in the address |
| `tenant.get` | — | a tenant in the address |
| `tenant.list` | `after`, `limit`, `status` (`pending`…) | `tenantManage` across the space, or a schedule |
| `tenant.setStatus` | `slug`, `status` (`active`, `rejected`, `suspended`), `note` | `tenantManage` across the space, on its own pages |
| `tenant.setPlan` | `slug`, `plan` (empty: the default) | `tenantManage` across the space, on its own pages |
| `tenant.renew` | `slug`, `plan`, `seats`, `until` (`YYYY-MM-DD`, UTC) — a plan paid by hand | `tenantManage` across the space, on its own pages |
| `tenant.suspendOverdue` | `graceDays` (3); answers `suspended`, `message` | `tenantManage` across the space, or a schedule |
| `tenant.report` | `reason`, `details`, `contact`; answers `message` | anyone, on a tenant's page |
| `tenant.reports` | `slug` (none: the inbox) | `tenantManage` across the space, on its own pages |
| `tenant.resolveReports` | `slug`, `outcome` (`dismiss` / `uphold`), `note` | `tenantManage` across the space, on its own pages |
| `tenant.setAutoHide` | `slug`, `autoHide` (`on` / `off`) | `tenantManage` across the space, on its own pages |
| `tenant.notify` | `credential` (SMTP), `subject`, `text`, `roles` (`owner`), `field` (`email`); answers `sent`, `unreached` | a run for the tenant |
| `tenant.remindRenewals` | `daysAhead` (7); answers `reminded` | `tenantManage` across the space, or a schedule |
| `tenant.setBrand` | `brand` — JSON of fields; `null` resets one; its plan's fields alone | `tenantBrand` |
| `tenant.setSecrets` | `secrets` — JSON of keys; `null` drops one; answers which it keeps | `tenantManage` |
| `tenant.planCheckout` | `plan`, `seats` (bought on top), `returnTo` (a page of the same site); answers `url` | `tenantManage` |
| `tenant.planConfirm` | `query` — the return address's; answers `tenant`, `changed`, `message` | `tenantManage` |
| `tenant.planCancel` | — ; answers `tenant`, `message` | `tenantManage` |
| `tenant.planSync` | `event` — a provider's notification, or empty on a tenant's page | none: what it keeps is the provider's |
| `tenant.invite` | `email`, `role` | `tenantManage` |
| `tenant.addDomain` | `domain` | `tenantManage` |
| `tenant.setEmbedSites` | `sites` — its own websites that may frame its pages, each `https://`; `[]` none | `tenantManage` |

```ts
defineAction({
  id: 'save-brand',
  trigger: { type: 'call', access: { mode: 'role', permissions: ['tenantBrand'] }, input: { name: { type: 'text' }, brand: { type: 'text' } } },
  steps: [{ id: 'saved', task: 'tenant.setBrand', params: { brand: '{"name": {{ input.name|json_encode }}, "brand": {{ input.brand|json_encode }}}' } }],
  output: '{"ok": true}'
});
```

A brand editor is a `form` of `formControl`s (`color`, `tel`, `email`, `select` for a `font` or a `choice`) whose defaults are bound
to `tenant.brand.<field>`, submitting to such an action — not an element of its own.

## Signing a tenant's people in

A space whose people have accounts of its own signs them in on its host: `settings.userProvider: 'basic'` with
`loginUrl: '/auth/login'`, `userUrl: '/auth/session'`, `refreshUrl: '/auth/refresh'`, `logoutUrl: '/auth/logout'`, and
the `signInForm` element. A sign-up posts `{ username, email, password }` to `/auth/signup` with a `webHook` step.

A page for a tenant's people is gated with `access: { permissions: ['bookingsManage'] }` and `unauthorizedRedirect`; a
part of it for one permission is a binding on `auth.details.permissions` that starts hidden (`visible: false`).
