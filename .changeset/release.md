---
'@plitzi/cli': patch
---

The builder's sockets come back after a renewal, and a renewal is asked for once.

## A refusal names the credential it refused

- **`reportAuthFailure` takes the refused `credential`**, and the auth provider answers a refusal of a token it has
  already replaced with the renewal that replaced it, never another. A tab back after a day asked everything at once
  with its old token: the first refusal renewed, and each later one renewed again, rotating the token the retries had
  just been handed — refused in turn, "Authentication required" again, and sometimes a trip through the sign-in page.

## The builder's sockets across a renewal

- **Presence** (`realtime-ws`): the server closes a socket whose session it refuses with `SESSION_REFUSED` (4004, the
  refusal's reason with it) instead of `NOT_AUTHORISED`; the builder renews and opens it again with the renewed
  credential, read as it opens. A renewed token no longer closes the socket that was open, nor leaves it closed.
- **Subscriptions** (`graphql-ws`): the server closes a connection whose session it refuses as `Forbidden` (4403),
  which the client answers by connecting again and asking again for every subscription it held; the builder renews
  first and connects as soon as the renewed credential reaches it. Before, each subscription was answered "Token
  expired" and ended, and live edits from others stopped until the page was loaded again.

## Presence toasts

- **"X joined" / "X left" only when someone did**: every builder that reconnected — a deploy, a server restart, a laptop
  waking — announced itself again, and was "joined" for people it never left (yourself in another tab, as "admin
  joined"). A builder instance already known is never new, and one that leaves is said to have left only if it is not
  back within ten seconds.

Upgrading: a deployment that serves the builder's sockets closes a socket whose session it refuses with these codes —
`RTEventCloseCode.SESSION_REFUSED` for presence, graphql-ws `CloseCode.Forbidden` for subscriptions — or the builder
keeps today's behaviour: the socket stays closed until the page is loaded again.

## A tab out of sight comes back without a pile of toasts

`@plitzi/plitzi-ui` 1.6.43: a toast lives its time on the clock, seen or not. A page out of sight runs no animation and
a toast closed when its progress bar's did, so whatever was said while nobody looked — collaborators joining, a
renewal, a save — waited there. Now one that closes by itself, said while the page is hidden, is drawn on return only
for what is left of its time, and not at all once that has passed; one on screen whose time ran out is closed on
return. Every toast of the builder and of a space's pages, whoever says it.

## Tenants: one space, many tenants

- **A space serves many tenants** — each on the same pages with its own name and look, its own address (its domain,
  `acme--<space>.plitzi.app`, `/acme`), its own people and its own data. What each may change is the space's contract,
  `settings.tenants` (brand fields with tokens, head and personal data; roles; sign-up), checked by authoring, the
  builder and the MCP's `patchSettings`. Which tenants exist is the deployment's: Settings → Tenants, or a
  `TenantDirectory`. Docs: `docs/en/tenants.md`; the authoring skill's `tenants.md`.
- **Pages read `tenant`** (`{{ tenant.brand.<field> }}`, `tenant.slug`), get its tokens in the head, its title and icon;
  the page cache keeps each tenant's pages apart. A suspended tenant, and one that never was, is the 404.
- **`tenant.create`, `tenant.get`, `tenant.list`, `tenant.setBrand`, `tenant.invite`, `tenant.addDomain`**: a tenant
  signs itself up, brands itself, brings its people and its domain — each task on the request's tenant, asking for
  `tenantManage` or `tenantBrand`. A run keeps a tenant's `kv`, lists, topics and jobs apart from every other's; the
  linter says when a `db.query` binds no tenant.
- **A space's own accounts**: its people sign up and in with accounts of the site's own, a realm apart from Plitzi's,
  their data sealed (`@plitzi/sdk-kernel/sealing`); `signupRefused` closes a sign-up with a 403 that says why.
- **Each environment keeps its own tenants and data**: a space's tenants, its own accounts, their roles and every
  run's `kv` and lists are the environment's — a tenant made in staging is never production's. The tenant stores
  take a `TenantScope` (`{ spaceId, environment }`), `TenantDirectory.find` and `spaceAccounts.authOf` the
  environment; production's keys are the space's unqualified ones, as they were.
- **A tenant that signs itself up may wait to be taken**: `settings.tenants.signup: 'review'` creates it `pending`,
  and `tenant.setStatus` — the space's own people's, on its own pages — takes, turns down or stops one by its slug;
  `tenant.list` filters by `status`. Only an `active` tenant is served.
- **The space's own database**: Settings → Tenants and Accounts pick where a space keeps its tenants and its
  accounts — Plitzi, or a MySQL or MariaDB database of its own, named by one of its database credentials (which the
  credentials list now says, `database`); choosing another moves them, as they are. Who may delete a space may export
  its data key there (`SpaceExportDataKey`), to read its people's data without Plitzi.
- **Self-hosted**: `createFileTenants` (`@plitzi/sdk-server/spaces`) keeps tenants in a file, `createServer({ access })`
  gives a tenant's people their roles; `plitzi serve` serves a project's tenants by path and on `acme.localhost`
  (`state/tenants.json`, `PLITZI_SEALING_KEY`).
- **A space served under a path finds its pages**: the route table no longer carries the router's base path, which
  made a tenant's home its router's 404 (`getPaths` takes no base path). Every address its pages make keeps the
  path: a link's `href`, a redirect to the sign-in and the `redirect` it carries back (`navigation.location.href`),
  and the page a client-side visit asks the server for.
- **A tenant's people are told what they hold there**: signing in, renewing and `/auth/session` answer with the
  roles `access` gives the person on the page asking (`createServer({ access })`, `spaceAccounts.access`), and the
  SDK asks them under the tenant's path and keeps the session it learnt per tenant — told from the account
  alone, an owner's page hid itself as it hydrated. The space a page fetches after it (`/_plitzi/space/…`, its parts)
  is asked under the tenant's path too: it is split for the visitor, and what they may see is that tenant's.
- **The builder keeps each environment's tenants apart**: Settings → Tenants lists the tenants of one
  environment at a time, the draft's by default, and those waiting to be taken among them (Take it, Turn down,
  Suspend, Serve again). How a tenant comes in is one choice — only you add them, they sign up and wait, or they
  sign up and are served at once (`signup: 'review'`). What each tenant brands moved to Variables, a Tenant tab of
  its own. Roles — a space's visitors' and a tenant's people's — are a card each, a line per permission with what it
  opens, offered from what the pages ask for, and the editor says when a page asks for a permission no role gives.
- **The builder tries a page as one tenant**: Variables → URL picks one of the draft's tenants, and the canvas
  reads it as `tenant.*` and wears its tokens over the space's, as a page at its address does; a scenario remembers
  it. What a page asks its server for stays the space's own address's: a run's tenant is only ever the one its
  address named.
- **The `tenant.*` tasks run on a real server**: the engine's config seam (`actionLookupsOf`) dropped
  `action.lookups.tenants`, and `ActionLookupsConfig` did not declare it, so a server given its tenants — Plitzi's and
  `plitzi serve`'s — offered none of the tasks: a product's sign-up (`tenant.create`) and its people's review
  (`tenant.list`, `tenant.setStatus`) answered "No server task is registered". Carried through now, and declared.
- **A space's functions know their tenant in the sandbox too**: `ctx.tenant` reached code run in process but not code
  run by a functions runner — the invocation's context (`FunctionInvocationContext`) left it out, and the runner read
  it back without it. One builder now (`invocationContextOf`, `@plitzi/sdk-shared/functions`) for a task's, a job's
  and a route's invocation; a runner older than this release still drops it.
- **A space's routes know their tenant too**: a route under `/fn/` on a tenant's address ran as the space's — no
  `ctx.tenant`, and the space's own `kv`, realtime topics and credentials rather than the tenant's. The request's tenant
  is carried to the route as it is to an action's run (`RouteVisit.tenant`), for the deployment's own routes, a
  plugin's and the space's alike.
- **A page says which audience it is for**: in a space that serves tenants, a page's `tenant` is `'required'`
  (served only under a tenant — its dashboard) or `'none'` (only at the space's own address — its sign-up, its
  back-office); left out, at both. Asked for at the other it answers the space's 404 page with status 404, as a page
  switched off by a flag does. Written with `page({ tenant })`, `upsertPage`'s `tenant`, or the page's Site setting
  settings; refused in a space with no `settings.tenants`; marked in the builder's Pages panel.
- **The builder opens every page again**: inside the dashboard, whose router mounts no base path, the canvas matched
  its own address (`/spaces/<space>/update/<page>`) against routes that no longer carried it, and every page opened
  as the space's 404. It now reads the router's location, within where it is mounted.
- **A render is shared within its tenant only**: renders of the same page asked at once share one run, and that run
  was shared across a space's tenants — two tenants opened together were both drawn with one's data.
- **A flag set from the builder** declared a GraphQL type the server never had, and was refused; every builder document
  is now checked against the server's schema.

## A space's address is checked as it is authored

- **`permanent-url-invalid`**: a space's `permanentUrl` missing, empty or not a host's label (1–63 lowercase letters,
  digits or hyphens, starting and ending with a letter or a digit) is refused, saying what it must be. It is the
  space's sub-domain: authored without a word, such a space answered at no address.

## The space's map

- **Map**, an entry of the sidebar of its own beside **Pages**, in place of the canvas (the button inside Pages is gone):
  the space at a glance — its pages in their folders, the server actions each page runs (from a flow, or for its
  data), the actions that run on their own (on a clock, from a webhook, on a tenant's event, or never), the ways
  between pages (links, `navigate`, redirects) and what the actions reach (kept data, settings, email, outside hosts,
  databases, connectors, the space's own code). Each kind of card in its own colour — a page plain, an action the
  pages run violet, one that runs alone blue, what actions reach green — on a frame of the same hue, light and dark;
  the frames laid in rows about the view's shape, so a large space never becomes a strip to scroll. Arrows leave and
  arrive by the cards' sides, round a column rather than through it.
- No arrow until a card is pointed at or selected — then its whole chain: a page → what it runs → what that reaches, a
  resource ← the actions that reach it ← the pages that run them. Inside a selection, the part under the pointer is
  singled out — the line itself marching, with a glow of its colour — and every arrow brought forward carries a pulse
  from its start to its arrow. **Only what it touches** keeps one card and its chain, laid out alone. Layers
  and each kind of arrow are switched from the legend; **Every arrow at once** draws them all.
- An action opens in its editor (Server › Actions), a function, credential or connector where it is kept; a reference
  to an action or a page the space does not have is listed in the toolbar, with where it is.
- **The MCP reads it**: `plitzi://map/{env}` is the whole map — its calls and ways said once per element, with every
  page it is on — and `plitzi://map/{env}/{ref}` one card's chain (`page:<id>`, `action:<id>`, `resource:<id>`; a bare
  ref that names two says so): every page an action would change, before an agent changes it.
- **`spaceMapChain`** (sdk-authoring): a card's chain, the one answer the builder's focus and the MCP give.
- **`spaceMapOf`** (sdk-authoring): the same map as data — calls, links, triggers, tenant hooks, what each action
  reaches and whether it writes, and the references to nothing — read off the document and the actions alone. A link
  is followed where its page is served: in a space that serves tenants, `/` from a tenant's page is the tenant's home.

## A space's own settings

- **`settings.get` / `settings.set`**, for every space: what its people change from its own pages — an address, a number
  of days, a threshold — rather than its code or its variables. Set from the space's pages (never a tenant's), under
  the access rule of the action that sets it; read by every run, a tenant's included, so never a secret. `defaults` is
  where each starts — a seed's or a project's initial data — until it is set. Several at once; `set` holds each to its
  rule (text, an email, a whole number in a range) and writes none unless all hold. Each environment keeps its own.

## Server code no version uses

- **Resources → a private bucket → Remove unused**: says how many files of server code, and how much, no version of
  the space uses, and removes them after asking (`SpaceRemoveUnusedServerCode`). The platform removes them itself after
  every save that replaces some.

## Tenants: seats, plans paid by hand, and the unpaid

- **A plan holds people** (`seats: { included, price, most }`): what it includes, and more a tenant buys on top —
  `tenant.planCheckout`'s `seats`, charged with the plan's price and written on the subscription with its owner, read
  back off the provider as the plan is. PayPal's `custom_id` now writes its owner with a letter a key (`s=…;t=…;n=…`),
  which a tenant's id, a long plan key and the seats fit in; a subscription made before reads as nobody's.
- **A function knows its tenant's plan**: `ctx.tenant` carries `plan`, `features` and `seats` (`FunctionTenant`), read
  off the store as the code starts — a job set from a page days before runs under the plan of that day.
  `functionContextFor` is async.
- **`tenant.renew`**: a plan a tenant paid the space some other way, until a day (`provider: 'manual'`); past it the
  subscription reads `past_due`. No provider is asked of it; `tenant.planCancel` refuses it; `tenant.setPlan` — and the
  builder's plan change — end it with the plan; a checkout takes over from it.
- **`tenant.suspendOverdue`** (a schedule, or `tenantManage`): suspends every active tenant unpaid past `graceDays`.
  Unpaid is since the provider first said a payment failed (`TenantBilling.pastDueSince`), or past the day one paid by
  hand ran out; the view says `overdueSince`.
- **The store finds a tenant by its slug** (`ActionTenantStore.find`): a deployment's own store adds it.
- **A plan's price of two decimals is taken whatever its float**: 4.10 and 9.10 were refused as more than two decimals.
- **One reader of a stored subscription**, `tenantBillingOf` (`@plitzi/sdk-shared/tenants`), for every store.
- **A suspended tenant keeps why** (`suspension`: `unpaid`, `reports`, `manual`, a `note`, when): `ActionTenantStore.setStatus`
  takes it (a deployment's own store keeps it; dropped with any other status). A tenant suspended for not paying is
  served again by its payment; one the space's people stopped is not. `tenant.setStatus` takes a `note`.
- **Reports**: `tenant.report` (anyone, on a tenant's page, once a day a person and tenant), `tenant.reports`,
  `tenant.resolveReports` and `tenant.setAutoHide`; the report's `hideAfter` and `days` — the space's rule, from its
  settings — hide a tenant that many people reported. Kept in the space's own store (`ActionTaskContext.spaceKv`, the platform's tasks alone).
- **What happens to a tenant, heard**: `settings.tenants.hooks` — `suspended`, `served`, `reported`, `paymentFailed`,
  `renewDue` — start an action of the space's once a tenant, in it (`ActionTaskContext.laterIn`), from whichever run;
  `tenant.notify` writes to the tenant's own people (its accounts by role, the address its brand keeps), a message
  each; `tenant.remindRenewals` reminds plans paid by hand, and tells one whose day passed unpaid (`paymentFailed`). `ActionTenantStore.people` (a deployment's own store adds
  it; `createFileTenants` takes `emailOf`). `tenantHooksOutside` starts them from outside a run — a deployment's own
  console; the builder's tenant console does, as it stops a tenant or serves it again.

## A builder document nobody sent

`SpaceUpdate` is no longer a builder mutation (`BuilderMutationsMap`): nothing sent it, its answer was typed `unknown`,
and it only repeated `SpaceUpdateSchema` and `StyleUpdate` — send those.

## A page's "Shared as", said in words

The page's settings asked for a "Kind of page" with no word on what it changed, and offered "website" twice — as the
empty choice and as an entry. It is **Shared as**: what a social network or a chat shows a link to the page as (Open
Graph's `og:type`), each type in words ("An article — a post, a story"), the website the default the empty choice
stands for, and a line under it saying when to change it.

## A wrong password from someone signed in is a 403

Changing the password or closing the account with the wrong current password, and confirming or removing a second
factor with the wrong code, answered `401` — which every client reads as its session refused, and renews: the account
page went through a renewal it never needed. They answer `403` now, naming the secret (`code: 'wrong-password'` or
`'wrong-code'`, apart from a refused CSRF check, a 403 too); the session is good and stays. Only a `401` refuses the
session.

Upgrading: a page that tells these refusals apart reads `403` with that `code` for them now.

## A space sells its tenants plans, offers them choices, and keeps their keys

A space serving many tenants (`settings.tenants`) gains three things, each general to any product on Plitzi:

- **`plans`**: what it sells its tenants — `{ free: { label: 'Free', features: [], default: true }, standard: { label:
'Standard', features: ['payments'] } }`. A brand field or a secret marked `feature: 'payments'` reads its default, and
  is refused when saved, on a plan without it; pages read `{{ tenant.plan }}` and `{{ tenant.features }}`. The space's
  people move a tenant with `tenant.setPlan { slug, plan }`, or from the builder's Tenants.
- **`choice` brand fields**: two or more `options: [{ value, label, css? }]` — with a `token`, the chosen option's `css`
  is the token's value (corners, density, how a background is drawn). An `image` field may drive a token too, as a CSS
  `url()`.
- **`secrets`**: a tenant's own keys (its payment account's), sealed, never answered back, saved with
  `tenant.setSecrets` and read only by a step that names the tenant as its credential — `http.request { credential:
'tenant' }`, `{{ credential.stripeKey }}` — those its plan includes.

The builder edits all three in Settings → Tenants and Variables → Tenant, shows each tenant's plan, and previews a
tenant on its own plan.

Upgrading: a deployment's tenant store (`ActionTenantStore`) implements `setPlan`, `setSecrets` and `secrets`, and
keeps a tenant's `plan` and `secrets` (`ActionTenantRecord`); a `TenantRecord` its directory answers may carry `plan`.

## A tenant pays for its plan itself — through the space's Stripe, PayPal or Paddle

A plan may have a price — `price: { amount: 12, currency: 'EUR', interval: 'month' }` — and the space names its payment
account: `settings.tenants.billing: { provider: 'stripe' | 'paypal' | 'paddle', credential: '<its account>' }`. A tenant
subscribes on its own page, and is on the plan only once the provider says it paid:

- **`tenant.planCheckout { plan, returnTo }`** makes the checkout at the provider and answers its `url`; **`tenant.planConfirm
{ query }`**, back on the page, hands the provider what its return address carried — paid, this tenant's, this
  space's and environment's, read off the provider with the space's key — and puts it on the plan; a plan it left stops
  being charged. **`tenant.planCancel`** stops it when what was paid for runs out; **`tenant.planSync { event }`** keeps
  what a provider's notification says, asking the provider rather than believing the body.
- **Payment credentials**: Stripe (its secret key), PayPal (an app's client ID and secret, live or sandbox) and Paddle
  (a Billing API key) are kinds of their own in Settings → Credentials, which an action's steps may name.
- **The builder** sets each plan's price and the account it is billed through (Settings → Tenants → Plans and secrets),
  and says of each tenant whether it pays and until when.
- **`tenant.plan` and `tenant.features`** are declared fields of a page's `tenant` source: the linter no longer refuses
  a page that reads them.

Upgrading: a deployment's tenant store keeps a tenant's subscription (`ActionTenantRecord.billing`) and writes it with
its plan at once (`ActionTenantStore.setSubscription`); `createFileTenants` does. A deployment's credential reader hands
an action the new payment kinds where it should reach them.

## A space that serves tenants is two sites — and the builder shows them apart

A space that serves tenants is two sites at its addresses: its own (the product's landing, sign-up, back-office)
and each tenant's (its front page, its dashboard). Each page is of one — `tenant: 'none'` or `'required'` — or of both
when it says nothing, as a sign-in is. Until now a page of the other site was matched and then turned into the 404, so
two pages could not share an address, and a product's home and a tenant's home were one page drawing both on
`tenant.slug`.

- **The router sees only the site asked for** (`getPaths(…, underTenant)`): the product's home and a tenant's are
  both `/`, and the request's tenant — its path, its sub-domain or its own domain — picks. A page of the site wins over a
  shared one at the same address. The server's page match, the browser's prefetch, `/sitemap.xml` and `/llms.txt` read
  the same: a tenant's sitemap lists its site's pages, under its path (it listed every page, the product's too).
- **A page folder says whom its pages are served to** (`PageFolder.tenant`, `PageFolderSpec.tenant`, `upsertFolder
{ tenant }`), for every page in it and in the folders inside it (`pageAudienceOf`, `folderTenantOf`); a folder with an
  empty slug only groups its pages.
- **Each site has its home**: making a tenant's page the home leaves the product's (`homeReplacedBy`); authoring gives
  each site's page at `''` its home.
- **Layouts are of a site too** (`tenant` on a layout, `LayoutSpec.tenant`, `upsertLayout { tenant }`): a page renders
  in a layout of its own site or of both, and a page both share only in one both share (`page-layout-other-site`).
- **The builder's Pages panel** lists the sites one under the other — _Your space_, _Tenants_, _Shared by both_ — each
  a heading with its count over its pages, folders and layouts, and a "+" that makes a page, a folder or a layout for
  it; what is listed apart from its site says it. **Find a page** narrows it to a name or an address; a page, layout or
  folder is dragged onto a folder or a section to move it; the page open is marked by its row, and its actions show
  under the pointer. The map of pages draws each site in a frame of its own, and dropping anything in one moves it
  there; its 404 page is marked as the panel marks it. The settings call it a page's **Site**, in the same words. Opening a tenant's
  page tries the canvas as one of the draft's tenants; a page's settings, and a layout's, say when a folder decides
  its site, and offer only the layouts of its site. Addresses on the map no longer show a slash twice.
- `page-route-taken` holds two pages at one address only within one site.

Upgrading: `getPaths` takes where the request is as its fifth argument; `matchRscPage` takes it as its fourth, and
`sitemapPaths`/`sitemapPages` as their second. `SpaceAddPage` and `SpaceAddPageFolder` take a `tenant`, and a page
folder and a layout carry one.

## `http.request` sends a form

With `Content-Type: application/x-www-form-urlencoded` an `http.request` sends its body as a form — an object field by
field (`{"grant_type": "client_credentials", "line_items[0][quantity]": 1}`), a string as it is — which is what Stripe's
API and every OAuth token endpoint read; it sent JSON whatever the header said, and they refused it. JSON stays the
default.

## A `tests/` folder stays in the project

What a project's `functions/` holds for its tests alone is left out of what a push, `plitzi pack` and a server loading
its own read: `*.test.*`, `*.spec.*`, `*.fixture.*` — and now anything in a `tests/` (or `__tests__/`) folder, where
the tests' helpers live. Such a helper was uploaded as one of the space's functions.

## Settings, arranged by what a person came to do

The space's settings were six tabs of raw fields — sixteen of a sign-in API beside the page state's keys, a share image
typed as an address, the accounts in one tab and their roles in another. They are now a menu at the side, grouped by
task, each a page of cards of setting rows (what it is and what it changes on the left, the control on the right):

- **Site** — its name, language, icon and theme colour, and the share image beside a preview of the link and the tab.
- **Search & AI** — each kind of AI crawler a switch, and robots.txt, llms.txt and security.txt (folded) as files.
- **Sign-in** — one of four ways chosen as cards: no sign-in, Plitzi accounts, your site's accounts (recommended) or
  your own API, each with only the settings it reads under it. Nothing is written until **Save sign-in**, and the card
  says first what saving does to who is signed in. Your site's accounts write the site's own `/auth` paths themselves;
  your own API starts empty. The pages that need a signed-in visitor are counted under it, with what the others see.
- **People & roles**, **Tenants** and **Realtime** as before; **Advanced** keeps the breakpoints, the pages sent with the
  first one, the state between visits, the notifications' look (folded) and the published site's dev tools.

Settings → General, Sharing, Accounts and Visitors are gone: their settings are in the pages above. A tenant is a row of
a table — its plan, where it stands, *Take it* and *Turn down* on the row of one that waits — with the rest in its ⋯ menu,
the list narrowed by chips and the list first once the space serves tenants.

The builder's views share these pieces: `ViewNav` (the side menu), `ViewSection` (a card, with its description and
footer), `SettingRow`, `SettingGroup`, `Disclosure`, `SaveBar`, `ChoiceCards`, `FilterChips`, `StatusBadge` and
`StatTiles`.

## Server opens on an overview, and an action is edited beside its runs

**Server** is the same side menu as Settings: an **Overview**, then Build (Actions, Functions), Data (Data,
Connectors), Keys (Credentials) and Runtime at the foot. The overview shows each part with how many there are and how
they stand, a **Start here** of three steps ticked by what the space holds (an action, a run of it, a credential) —
hidden by its owner or once done — and the newest runs of every action.

**Actions** is a table a person scans: what starts each, where it stands — *Needs a fix* (it would not save), *Last run
failed*, *On* or *Off* — and when it last ran, found by a word or narrowed by chips (needs a look, each kind of trigger,
off). An action's flow is a list of its steps beside the one being edited: the list reads the whole flow — what starts it,
each step by its place and name, *Off* and anything that asks for a look marked on its row, a step added between any
two or after the last — and the inspector beside it holds every field of the step chosen (a step just added opens
itself). What to look at sits above, each issue named by its step's title, never its id; **Test run**, **Check against
this server**, where webhook deliveries go and **Recent runs** under it. A step never titled says what kind it is, as
its picker names it, not the task's id. Element interactions keep their cards opened in place (`Workflow`'s `layout`).

Settings → Site shows how the site shows: a small browser with its tab — the icon and the name — on top, and the link
someone shares, each named.

Tests' numbers and side cards are the same cards as the rest of the builder (`StatTiles`, which now takes what a count
is out of).

## The side panels, the same pieces as the views

An element's Settings sections are drawn as its Style sections are — the same header, type, open tint and spacing — so
the two tabs read as one panel. An element with no interactions says what a flow is, with **New flow** under it,
instead of a lone button on a grid. A list's chosen filter is marked as the menu and the element picker mark what is
chosen. Tabs never cut a label short: in a narrow panel the row scrolls; the State Manager's tabs fit its width
(**URL**, as Variables says it, and the state's count in its list rather than on its tab), its legend no longer slips
out of place and its keys have the room. Settings → Site's theme colour names each scheme, opens the system's colour
picker from its swatch, and says *Not set* rather than an example that read as a value.

## An element's fields named as the rest of the builder names things

Every field of an element's settings, and the options of its menus, are written in sentence case — *Page name*,
*Accessible name*, *Is disabled*, *Before elements* — as Settings and Server write theirs, with names and abbreviations
kept as they are (*URL*, *ID*, *JSON*, *HTML*). So are the fields and options of the steps an interaction offers
(*JSON object*, *Time (milliseconds)*, *Space page*). The names of the elements and of the kinds of step — *Rich Text*,
*Set State* — are names, and stay.

## Settings opens on an overview, and the element's tools are the builder's tabs

**Settings** opens on its **Overview**, as Server does: each part as it stands — the identity it shows (how much of
name, language, icon and share picture is set), the AI crawlers kept out, how people sign in and how many pages need
it, the roles and who holds them, whether it serves tenants, its channels — each card the way into its page; a
**Before you publish** list of what a visitor sees first while any is missing; and a warning while the published
site's dev tools are on. The checklist and the cards are the builder's own pieces now (`Checklist`, `BlockCard`),
Server's overview the same ones.

An element's tools — Style, Settings, Bindings, Motion, Interactions — are the segmented tabs of every other panel and
view (`ViewTabs`, its `dense` row for a narrow panel), not a row of their own.

## Authoring says what a visitor meets first

A space that names no `siteName` or no `language` is warned of (`site-name-missing`, `site-language-missing`): a tab
and a shared link call it by a page's title alone, and its pages carry no `lang`. Its icon is Plitzi's until it names
one, never warned of; the picture a shared link shows, left out where a page anyone may open names none of its own, is
a suggestion (`share-image-missing`). The blank, empty and catalog starters say their name and language — a copy under
another name carries that name as its `siteName` — and every recipe says its name, language and share picture. A
snippet, authored inside a scaffolding space, says none of them.

Settings' and Server's menus keep their last entry (Advanced, Runtime) after the groups under a line, never at the foot
of a tall menu.

## No warning found only by opening what it is in

An action that saves and runs but is warned of — open to anyone, a step misconfigured — said *On* in the list and
nothing in the menu. It now says **To look at**, joins the *Needs a look* filter and the overview's count, and Server's
menu marks **Actions** with how many ask for a look (red while one would not save). The same mark, wherever a part
holds what asks for a look:

- **Server → Runtime**, while a runtime stopped with an error.
- **Settings → Site** while the name or the language is missing; **Sign-in** while the site's own accounts send no
  email; **Tenants** while the declared contract does not read; **Advanced** while the dev tools are on for visitors or
  the kept-state lists contradict each other.
- **Pages**: each page and layout with the errors and warnings its elements hold, and each folder with what the pages
  under it hold — a closed folder never hides one.

One piece says it everywhere (`AttentionMark`).

## A shared link shows a picture even where the site names none

- **`adapters.getShareImage`** (`@plitzi/sdk-server`, optional): the picture of a space's address — its space,
  environment and revision — for the pages that name none of their own (`seoImage`) under a site that names none
  (`settings.shareImage`). Given it, every page's head says `og:image`/`twitter:image` at
  `/_plitzi/share-image` (`DEFAULT_SHARE_IMAGE`), which the server answers with that picture, its `version` as the
  `ETag` (a `304` when it matches), cached an hour; a 404 while it has none. Without it, nothing changes: a page that
  names no picture says none.
- **Plitzi draws the home page** for it: each revision's the first time a link to it is asked for, kept until the
  site is made again. **Settings → Site** shows it in the link's preview, with how old it is, and **Make it again**
  draws the draft's once the page changed and has each published version's drawn again when next shared
  (`SpaceShareImage`, `SpaceMakeShareImage`).
- `share-image-missing` says so: a link shows the one the server makes, if it makes one.

## A cookie banner, as an element

- **`cookieConsent`** (Elements → User): the site's cookie banner, as the EU asks of a site that sets cookies it does
  not need. Added from the builder it starts whole — a heading, a line, **Accept all**, **Only necessary**,
  **Settings** and its categories — every part an element of its own, edited and styled as any other
  (`cookieConsentButton`, `cookieConsentSettings`, `cookieConsentCategory`). The categories are the platform's —
  necessary (never asked), preferences, analytics, marketing — and the banner asks about the ones the site uses
  (`categories`); "Accept all" grants those and no other. Shown until the visitor decides, then kept out of the page;
  a "Cookie settings" link anywhere brings it back (its step **Change cookie choices**). Drawn by the SDK's own
  stylesheet — a card in the corner, light and dark, a phone's width — so a space written in code or by an agent gets a
  working banner with no class of its own; its classes say otherwise.
- **`consent`**, a global source: `{{ consent.marketing }}`, `consent.decided`, `consent.choice`. The answer is kept
  in a cookie of the browser's (`plitzi_<web>_consent`, six months) that the page server reads too: a page is drawn
  with the banner only while nothing was decided, and its cache keyed by what was allowed, never by when.
- **An `embed` or a `video` waits for its cookies** (`consent: 'marketing'`): nothing of the other site is asked for
  until the visitor allows that category — in the banner, or with the placeholder's **Allow and show**
  (`consentMessage`, `consentAction`, its `consent` slot). The builder always shows it. Authoring warns of one waiting
  for a category no banner asks about (`consent-not-asked`).
- **`initialItems` may say what an item starts as**: `{ type: 'cookieConsentButton', attributes: { action: 'save' } }`
  beside a bare type — a compound element's parts, each with its words. `cookieConsent()` in authoring starts with the
  same children the builder adds.
