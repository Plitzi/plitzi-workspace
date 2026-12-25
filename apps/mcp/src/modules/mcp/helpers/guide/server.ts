import { DEFAULT_DEFER_AFTER_MS } from '@plitzi/sdk-shared/schema';

/** The space's server side: connectors, server actions, functions, data, realtime channels and feature flags. */
export const serverGuide = `## Connectors — CMS and API integrations
A **connector** is how a space reads real content from Strapi, WordPress, Contentful, Directus or any REST service.
It is **a manifest, not code**: you declare the base URL, the endpoints, the auth template and the filter operators,
and the **server** executes it during the render. Integrating a new CMS never means shipping an adapter — it means
writing one document, which you can do here with \`upsertConnector\`.

Why the server and not the browser: the request (and the token behind it) never reaches the visitor, and the content
is in the HTML search engines see. That is also the one hard rule below — a provider element that is not
server-rendered ignores its connector entirely.

**Read these two first:**
- \`plitzi://connector-presets\` — **working manifests** for Strapi v5, WordPress, Directus, Contentful and a plain
  REST API, each with the \`credentialKeys\` that provider needs, **plus every template token** the engine binds.
  Start from the preset for the user's provider and edit it; do not invent a shape from memory.
- \`plitzi://connectors/{env}\` — the connectors **this space already has**, each with its read/write endpoint names,
  its filter operators and its published fields. \`plitzi://connectors/{env}/{ref}\` opens one manifest in full.

### Credentials are NOT yours to write
You never create, see or transmit a secret. Author the manifest with the token in place
(\`"value": "Bearer {{credential.token}}"\`) and **leave \`connection.credential\` unset** unless the user hands you an
identifier. The connector **saves fine that way** — validation reports it as a *warning*, not an error — and its
requests go unauthenticated until the space owner creates the credential in the builder and attaches it. Say that to
the user as the last step of any integration you build, naming the keys the preset lists (e.g. Strapi needs \`token\`).

### The manifest
Every string is a template the server renders per request. \`{{resource}}\` is the collection the element asked for;
\`{{limit}}\`/\`{{offset}}\`/\`{{page}}\`/\`{{cursor}}\` the window; \`{{routeParams.x}}\`/\`{{queryParams.x}}\` the
visitor's URL; \`{{credential.x}}\` the secret; \`{{field}}\`/\`{{value}}\` inside an operator; \`{{id}}\`/\`{{values}}\`
inside a write. The op splits it in two, exactly as the engine does:
- **\`connection\`** — what applies to every call: \`credential\`, \`auth\`, \`headers\`, \`pagination\`, \`operators\`,
  \`mediaBaseUrl\`, \`fields\`, \`projection\`.
- **\`endpoints\`** — the individual calls: \`read\` (named; **\`list\` is the one an element addresses when it names
  none**) and \`write\` (named; **omit for read-only** — an undeclared write can never be executed).

A read endpoint says where things live in *that* provider's response: \`itemsPath\` (the array), \`totalPath\` (the
count), \`idPath\` (the record's id), \`valuesPath\` (its fields; left out, the record itself, nested as the
provider nests it: a WordPress title is \`values.title.rendered\`, already HTML). Strapi's \`data\` +
\`meta.pagination.total\` and Contentful's \`items\` + \`fields\` are the same manifest with different paths.

**Every field of a record leaves the server**, bound or not, unless \`connection.fields\` names the ones that do: set it
when the user wants the rest private. A binding onto another is then empty (warned \`connector-field-unknown\`).

Two traps the validator will catch for you, both silent at runtime otherwise:
- An **operator template must render a whole \`key=value\` entry** (\`"eq": "filters[{{field}}][$eq]={{value}}"\`). A
  filter naming an operator the manifest does not declare is **dropped** — the query then returns *unfiltered*
  records, not none.
- **Paging must appear in the request.** Declaring \`pagination: "page"\` without \`{{page}}\` in the query makes every
  page resolve to the first one.

Example — Strapi, from the preset:
\`\`\`json
{ "type": "upsertConnector", "ref": "strapi-blog", "name": "Blog CMS",
  "baseUrl": "https://cms.example.com",
  "connection": {
    "auth": { "in": "header", "name": "Authorization", "value": "Bearer {{credential.token}}" },
    "pagination": "offset",
    "operators": { "eq": "filters[{{field}}][$eq]={{value}}", "contains": "filters[{{field}}][$containsi]={{value}}" },
    "mediaBaseUrl": "https://cms.example.com" },
  "endpoints": { "read": { "list": {
    "path": "/api/{{resource}}",
    "query": { "pagination[start]": "{{offset}}", "pagination[limit]": "{{limit}}", "populate": "*" },
    "itemsPath": "data", "totalPath": "meta.pagination.total", "idPath": "documentId" } } } }
\`\`\`
\`patchConnector\` changes part of one (endpoints merge **by name**; \`null\` removes one) — that is how you add a
\`detail\` read to a large manifest without resending it. \`deleteConnector\` is destructive: every element pointing
at it stops resolving, so confirm first.

### Using a connector on a page
The provider element is \`apiContainer\`, and it needs **both halves**:
1. \`runtime: "server"\` — set it on \`upsertElement\`/\`patchElement\`. **Without it the connector is ignored** and the
   element falls back to fetching its own \`query\` URL from the browser. This is the single most common mistake; the
   validator warns when it sees one half without the other.
2. props: \`connector\` (the ref), \`resource\` (the collection → \`{{resource}}\`), and optionally \`endpoint\` (a read
   other than \`list\`), \`filters\`, \`limit\`, \`singleRecord\`, \`pagination\`, \`pageParam\`.

It then publishes one source **to its descendants only** (like any provider — bind *inside* its subtree):
\`apiContainer_<name>.records\` (an array of \`{ id, values }\` — a record's fields are under \`values\`, so a row
reads \`list_<name>.item.values.<field>\`), \`.pageInfo\` (\`page\`, \`pageCount\`, \`total\`, \`hasNextPage\`…),
\`.isEmpty\`, \`.hasError\`, \`.errorMessage\`, \`.isLoading\`. With \`singleRecord: true\` it publishes \`.record\`
instead of \`.records\` — that is what a **detail page** uses. Bind an empty-state block's visibility to \`.isEmpty\`
and an error block's to \`.hasError\`; they are ordinary bindings, no special mechanism.

**A list page** — provider, then a \`list\` inside it bound to the records, then the row template reading the item
(a \`list\` is a \`<ul>\`, or \`<ol>\` by \`subType\`; its row a \`listItem\`, an \`<li>\` — any other row is warned
\`list-row-not-li\`):
\`\`\`json
{ "operations": [
  { "type": "upsertElement", "pageRef": "blog", "element": {
      "ref": "posts-api", "type": "apiContainer", "runtime": "server",
      "props": { "connector": "strapi-blog", "resource": "articles", "limit": "9", "pagination": "url" },
      "children": [ { "ref": "posts", "type": "list", "children": [
        { "ref": "post-row", "type": "listItem", "children": [
          { "ref": "post-title", "type": "text" } ] } ] } ] } },
  { "type": "upsertBinding", "pageRef": "blog", "ref": "posts", "category": "attributes",
    "binding": { "to": "items", "source": "apiContainer_posts-api.records" } },
  { "type": "upsertBinding", "pageRef": "blog", "ref": "post-title", "category": "attributes",
    "binding": { "to": "content", "source": "list_posts.item.values.title" } } ] }
\`\`\`

**A detail page** is the same provider with \`singleRecord\` and a filter resolved from the URL. Create the page with a
route param (\`"slug": "blog/:postSlug"\`), then filter on it — the filter \`value\` is a template the server resolves:
\`\`\`json
{ "type": "upsertElement", "pageRef": "post-detail", "element": {
    "ref": "post-api", "type": "apiContainer", "runtime": "server",
    "props": { "connector": "strapi-blog", "resource": "articles", "singleRecord": true,
      "filters": [ { "field": "slug", "operator": "eq", "value": "{{routeParams.postSlug}}" } ] } } }
\`\`\`
Its children then bind to \`apiContainer_post-api.record.values.<field>\`. A filter whose template resolves to nothing
returns **no records** rather than the whole collection — a URL that addressed one post never renders a different one.

**Not found is not "did not arrive".** \`.isEmpty\` and \`notFound\` are for an answer that came and holds nothing;
\`.hasError\` for one that never came (\`.errorMessage\` says why). Give each its own words, or a connection down reads
as "Article not found" (\`failure-unsaid\`).

**Server data is on by default**: \`rsc: { enabled: false }\` leaves its sections with mock data
(\`server-data-without-rsc\`). **Check a detail page both ways** — by its address, and by a link from its list.

**Paging** is the \`pagination\` prop: \`"none"\`, \`"url"\` (the page number rides the query string, so pages are
shareable and indexable — prefer it) or \`"append"\` (a "load more" list). Give each list on a page its own
\`pageParam\` so two lists page independently. The provider also offers the \`loadMore\` and \`goToPage\` callbacks to
interaction flows, \`performQuery\` to refetch, and \`cancelQuery\` to drop a request in flight (a STOP).

**Writing back** (a form, a "delete" button): declare the endpoint under \`endpoints.write\`, then call the provider's
**\`writeRecord\`** callback from an interaction flow — nodeType \`callback\`, \`elementId\` the apiContainer's ref,
params \`action\` (the write endpoint's name) and \`recordId\`. The write goes through the server, which owns the
credential and refuses any action the manifest does not declare. Writes exist **only** on a server-rendered provider.

**How long the page waits** for a \`runtime: "server"\` provider: up to ${String(DEFAULT_DEFER_AFTER_MS)} ms by default — one slower is sent after the
page, the browser asking for it (\`.isLoading\` until then). \`"defer": true\` never waits (a count read from another
site, a report); \`"defer": false\` always does (what a search engine must read). What the page's title or its 404
reads is always waited for. \`"props": { "essential": true }\` marks one the page cannot go without: waited for whole, and failing —
or answering nothing within what a section is given — the space's unavailable page is drawn in the page's place, at its
address, with a 503 (\`upsertPage { pageType: "unavailable", unavailableWhen }\`); a provider not marked arrives empty.

**Connectors need a server.** A space published without server rendering has nowhere to resolve one: it works in the
builder and renders empty when published. If the user has no SSR deployment, say so rather than leaving them to
discover it — the alternative is a browser-side \`query\`, which cannot keep a secret.

## Server actions
Work a page cannot do in the browser — charge a card, send mail, read a system only the server reaches. An action
is a stored flow the SERVER runs; a page names it and never learns what it does. Write one with
\`upsertAction\` / \`patchAction\`, then call it from a page flow with the \`runServerAction\` step (mode
\`await\` to use the result, \`detached\` to fire and carry on).

Five rules worth knowing before you write:

- **Steps are server tasks.** \`plitzi://actions/{env}/tasks\` lists what this deployment can run — a browser step
  (\`setState\`, \`navigate\`) has nothing to act on here, and the reverse is true too: a task cannot run in a page
  flow.
- **A trigger says who and what.** Its params: \`access\` (\`"public"\` anyone, \`"session"\` whoever is signed in,
  \`"role"\` with \`permissions\`) and \`input\`, the fields a caller may send:
  \`{ "email": { "type": "text", "required": true }, "people": { "type": "number", "min": 1 } }\` — text, number,
  boolean, date, json or file. A \`schedule\` has \`cron\` instead (UTC, or its \`timezone\`).
- **The contracts.** \`input\` is coerced and anything undeclared is DROPPED. The OUTPUT is whatever the final
  \`flow.output\` step names — there is no separate list to keep in step with it — and that step must be LAST,
  since only the last one that runs is answered. Everything else a step produced stays on the server.
- **Whether it runs lives on its TRIGGERS.** Each trigger step carries \`enabled\`, and the action is on when any
  way into it is — there is no switch beside the flow. So "pause this action" means disabling its trigger step(s),
  never deleting them.
- **A step names the credential it uses**, and sees no other. \`credentials\` on the document says which ones the
  action may ask for at all; the secret itself is never yours to see, exactly as with a connector.

\`deleteAction { ref }\` removes one; every \`runServerAction\` step that names it stops resolving, so confirm first.

## Functions
When no server task does what a flow needs — parse a feed, call an API with its own shape, compute something — the
space can have its own: **functions**, TypeScript the platform builds and runs in a sandbox. Their tasks are steps like
any other (\`<namespace>.<action>\`), listed in \`plitzi://actions/{env}/tasks\` once saved.

- **Write** files with \`upsertFunctionFile { path, content }\` (whole files; \`deleteFunctionFile { path }\` removes
  one). \`index.ts\` default-exports the definition:
  \`export default defineFunctions({ allow: { hosts: ["api.example.com"] }, tasks: [{ namespace, action, title, params, run: async (params, ctx) => … }] })\`,
  \`defineFunctions\` from \`@plitzi/sdk-runtime\`. Files import each other by relative path — no package,
  no Node built-in.
- **\`ctx\` is all a function reaches:** \`ctx.kv\` (the space's store), \`ctx.fetch(url, init)\` to the hosts
  \`allow.hosts\` names (\`*.example.com\` for subdomains), \`ctx.publish/grant/revoke\` (channels),
  \`ctx.data("products.json")\` (one file of the space's data, parsed — never imported), \`ctx.log\`, \`ctx.user\` (who
  asked, never their session). A secret is NAMED, never read, and placed only by \`credential\`: \`ctx.fetch(url, { credential:
  { name: "stripe", headers: { authorization: "Bearer {{ apiKey }}" } } })\` (or \`query\`, \`form\`); the URL, headers
  and body are never a template. \`signal\` in the init cuts a slow request short
  (\`AbortSignal.timeout(12000)\`).
- **Refuse with \`ActionRefusal\`** (from \`@plitzi/sdk-runtime\`): its message is written for whoever asked and
  reaches them (\`{{ step.error }}\`, a route's \`400 { error }\`); anything else thrown stays in the run's record.
  \`new ActionRefusal(message, { code })\` names it for code that catches it — compare \`error.code\`, never the message.
- **An API on behalf of a visitor** (their calendar, their music) is an OAuth connection declared as data:
  \`defineFunctions({ oauth: { calendar: { issuer, credential, scopes } } })\` — \`issuer\` for OpenID, or
  \`authorizeUrl\`/\`tokenUrl\`; the credential holds the app's \`clientId\`/\`clientSecret\`. A route redirects to
  \`(await ctx.oauth.connect("calendar", { returnTo: "/settings" })).url\` (\`authorizeParams\` adds to that one consent:
  \`{ prompt: "select_account" }\`), and \`ctx.oauth.fetch("calendar", url)\` calls the API with the token written in;
  \`status\`, \`disconnect\` beside them. The platform keeps the token sealed and renews it — never put one in \`kv\`. The
  user registers \`/fn/oauth/callback\` on the space's host with the provider (\`ctx.oauth.callbackUrl()\` says the
  exact address, for a page that shows it). Not connected yet is a refusal with
  \`code: "oauth-not-connected"\`. \`token\` hands the access token only to a connection declaring \`exposeToken: true\`.
- **Stateless:** nothing a function keeps in memory outlives the call — a module-level cache or counter starts empty
  every time, on whichever instance runs it. What must last goes in \`ctx.kv\`. A call gets 100 ms of CPU and 10 s;
  a task that needs more says so — \`limits: { cpuMs: 1000, wallMs: 20000 }\`, or \`defineFunctions({ limits })\` for
  all — up to the plan's ceiling. Asking above it is refused at save, never quietly cut.
- **Routes** answer HTTP on the space's own host under \`/fn/\`: \`routes: { "GET /boards/:board": (request, ctx) =>
  Response.json(…) }\` answers \`/fn/boards/kanban\` (\`ctx.params.board\`). No page may live under \`/fn\`.
- **Saving builds and checks** the files: the batch is refused with each problem where it is (file and line). A
  namespace the platform uses (\`kv\`, \`http\`, \`flow\`…) is refused.
- **Try it** with \`plitzi_try_function { task, params }\` before a page relies on it: the value, the logs, the error.
  The live site runs what the space was last published with, never the draft. Running functions is part of the paid
  plans: on another plan they save, and a run answers why it did not start — tell the user rather than work around it.

## Data
JSON the space's pages read on the server and never serve — a catalog, prices, a menu: what a page needs whole and
nobody edits element by element. **Plitzi keeps it, for this space alone**: there is no bucket, CDN or credential to set
up or ask for, for it or for the space's functions — the CDN in the builder's Files is for images, videos and plugins.

- **Read** it as a provider does: \`apiContainer\` with \`runtime: "server"\` and \`query: "/data/products.json"\` reads
  \`products.json\` of \`plitzi://data/{env}\`, and the page arrives with it. \`runtime\` is the element's own field,
  beside its \`props\`, never one of them. A browser provider reading \`/data/…\` is
  refused — the data is the server's.
- **Write** it with \`upsertDataFile { path, content }\` (the whole file, as JSON text, indented — a person edits it
  too): a path of plain segments ending in \`.json\`. To change part of one, send only that part:
  \`patchDataFile { path, changes: [{ at: ["posts", { "slug": "a" }, "title"], set: "New" }] }\` (or \`append\`,
  \`remove\`); \`deleteDataFile { path }\` removes one. A newer copy (somebody saved since you read it) refuses the
  batch — read it again. \`writable: false\` in the listing: the plan keeps none — a dry run is refused too — so tell the person. Files on a
  computer go up with the CLI (\`plitzi space push\` sends a project's \`src/data/\`), never through you.
- **What a provider reads is in the page it renders**: data a page must not carry belongs in a server action, which
  answers only what is shown. The live site reads what the space was last published with, never the draft.
- **Records a visitor browses — posts, products, profiles — are rows here, never a page each**: one page at
  \`posts/:slug\` reads its record (\`navigation.routeParams.slug\`), with \`notFound\` for an address no record has; a
  new post is a row, not a page copied. Pages written again per record are said (\`pages-of-one-shape\`).
- **\`notFound\` reads what its provider publishes**, as \`source\`: a \`query\` — a \`/data/…json\` file too — under
  \`source.data\` (\`{{ source.data.title is empty }}\`), an \`action\` its own fields (\`{{ source.found == false }}\`).
  Look at both addresses with \`plitzi_look\`: its \`status\` is 200 for a record and 404 for none.

## Realtime channels
Pages that see each other — cursors, presence, a shared board, a game. Three parts, all needed:

1. **Declare** the topic pattern with \`patchSettings { channels: { "board:{id}": { access: { mode: "public" }, publish: "server" } } }\`.
   \`publish: "server"\` is for what must be validated and saved first; \`"clients"\` (the default) for what pages send
   directly — add \`presence: true\` for who-is-here.
2. **Subscribe** with a \`channel\` element whose \`topic\` a pattern matches (\`board:{{ id }}\`, a route param).
   Its descendants bind \`channel_<id>\`: \`connected\`, \`members\`, \`messages\`, \`last\`, \`retained\`; flows use its \`onMessage\`,
   \`onJoin\`, \`onLeave\` triggers (\`from\`, \`user\` and the \`state\` the member announced — \`onJoin\` only for who
   came after this page) and its \`publish\` / \`setPresence\` callbacks. Only a page that announces itself is one of
   the \`members\`: give the element its \`presence\` (an object bound, or JSON), or nobody is counted.
3. **Announce from the server**: an action whose last step is the \`realtime.publish\` task — validate, save, then say so.

A topic no pattern matches is refused by the server and reported by the linter (\`channel-topic\`).

**Private topics** (a room behind a password, a customer's order): declare the pattern \`grant: true\`. The action that
decides the visitor may be there ends with \`realtime.grant { topic }\` and answers its \`grant\`; the \`channel\`
element binds \`grant\` to it. Without one the topic is refused however well its name is known (\`channel-grant\`).
\`realtime.revoke { topic, grant }\` takes one back — or all, naming none — and lets go whoever is on it with it.

**State every screen shares** (a dashboard's lists, a board's settings): declare the pattern \`retain: true\` with
\`publish: "server"\`. The server keeps the latest message of each type it says (\`realtime.publish\`) and hands them to
every page that joins — and to its \`onMessage\` flows, as if just said; the page binds \`desk.retained.lists\`, with no
read of its own and no copy in \`state\`. \`data: null\` forgets a type; a topic keeps at most 64 types and 512 KB.

**Two writers at once**: read-change-write with \`kv.setIf\` (written only if the value is still the one read — empty
\`expected\` = only if nothing is there yet), ordered lists with \`list.put\` / \`list.range\`, and put
\`flow.rateLimit\` first in any public action that writes.

## Tenants: one space, many tenants
A space may serve many tenants — salons on a booking product — each on the same pages with its own look, address,
people and data. What each may change is the space's contract:
\`patchSettings { tenants: { brand, plans?, secrets?, roles, signup } }\`. A \`brand\` field is \`{ type:
"color"|"image"|"text"|"font"|"phone"|"email"|"url"|"choice", label, default? (a color's is required), token?, scale?, head?, pii?, feature? }\`
— \`token: "brand"\` makes it \`--brand\` on the tenant's pages (declare the space's own \`brand\` variable too; an image
is a \`url()\`, a choice its option's \`css\`: \`options: [{ value, label, css }]\`); \`pii: true\` keeps it sealed and
hidden from visitors; \`feature\` holds it back to the \`plans\` (\`{ free: { label, features: [], default: true } }\`)
that include it. \`secrets\` (\`{ stripeKey: { label, feature? } }\`) are a tenant's own keys, sealed, read only by a step
with \`credential: "tenant"\`. \`roles\` (\`{ owner: ["tenantManage", "tenantBrand"] }\`: a role, its permissions) are held in
one tenant only. \`signup\`: true, or "review".
Which tenants exist and how they are reached is the deployment's (Settings → Tenants), never a document's.

- **Two sites, apart**: the space's own pages (\`upsertPage { tenant: "none" }\`) and a tenant's (\`"required"\`),
  or a folder's for every page in it (\`upsertFolder { tenant }\`) — even at one slug, each its own home at \`""\`:
  the request's tenant picks the page. Never one page drawing both on \`tenant.slug\`; a page both share (a sign-in)
  says nothing, and may read it. Layouts too (\`upsertLayout { tenant }\`): each site its frame, a shared page in a
  shared one.
- **Read** \`{{ tenant.slug }}\` (empty at the space's own address), \`{{ tenant.name }}\`,
  \`{{ tenant.brand.<field> }}\`, \`{{ tenant.plan }}\`, \`{{ "payments" in tenant.features }}\`.
- **Act** through the tasks, each on the request's tenant and asking for its permission: \`tenant.create { slug, name }\`
  (\`signup\`), \`tenant.get\`, \`tenant.list\` (\`tenantManage\` across the space, or a schedule),
  \`tenant.setBrand { brand }\` (\`tenantBrand\`), \`tenant.invite { email, role }\`, \`tenant.addDomain { domain }\`, \`tenant.setEmbedSites { sites }\` and
  \`tenant.setSecrets { secrets }\` (\`tenantManage\`); \`tenant.setPlan { slug, plan }\` is the space's people's
  (\`tenantManage\` across the space).
- **A priced plan** (\`price: { amount, currency, interval }\`, billed through \`settings.tenants.billing: { provider,
  credential }\` — Stripe, PayPal or Paddle) a tenant subscribes to itself: \`tenant.planCheckout { plan, returnTo }\`
  answers the checkout's \`url\`, \`tenant.planConfirm { query: navigation.queryParams }\` puts it on the plan once the
  provider says it paid, \`tenant.planCancel\` stops it at the period's end, and a webhook action running
  \`tenant.planSync { event }\` keeps what the provider notifies.
- A run on a tenant's page keeps its \`kv\`, lists and topics apart from every other tenant's; a \`db.query\` binds
  \`{{ tenant.id }}\` (\`db-query-without-tenant\`).

## Feature flags
A flag turns a part of the space on or off without anyone editing it: a feature still being built, a version for
beta users, the old checkout kept until the new one ships. **Not a visibility** — visibility hides an element that is
still rendered; a flag decides whether it exists at all.

- **Declare** with \`upsertFlag { name, description?, value, rules? }\`. \`value\` is its answer when no rule matches;
  \`rules\` are \`[{ when, value }]\` read top to bottom, the first match deciding. A rule's \`when\` is a rule group over
  \`environment\` (\`main\`, \`development\`, \`staging\`, \`production\`), \`hostname\`, \`routeParams.<name>\`,
  \`queryParams.<name>\` and the visitor: \`user.authenticated\`, \`user.email\`, \`user.username\`, \`user.roles\` (with
  \`contains\`). A group with no rules is skipped, never read as "always". \`deleteFlag { name }\` removes one.
- **Roll out gradually** with \`rollout: { percent, value }\` on \`upsertFlag\`: when no rule matches, \`percent\` of the
  visitors get \`value\`, the rest the flag's \`value\`. Each visitor keeps their place (a cookie), so raising the percent
  keeps everyone who was in. Not access control: a visitor's place is theirs to change.
- **Gate** an element with \`flag\` on \`upsertElement\` / \`patchElement\`: \`"newCheckout"\` exists only while the flag is
  on, \`"!newCheckout"\` only while it is off — put both side by side for a rollout. On \`upsertPage\` a gated-off page
  answers 404. \`null\` on a patch removes the gate. Gated off, it is not rendered and its server data is not
  resolved — but the space's document, gated elements included, still reaches the browser: a flag is not a secret.
- **Read** it anywhere a source is read: \`{{ flags.newCheckout }}\` in a binding, a \`when\` of a flow step, a computed
  value — and in a server action's steps, where it is resolved on the server.

**Not only on or off — which visitor, which moment:**
- **A/B tests**: a \`variants\` shows each visitor one of its \`variantItem\`s, 2–5 of them, each \`weight\` its share.
  Each visitor keeps theirs, read as \`{{ experiments.<experiment> }}\` — \`'a'\`, \`'b'\`…, its id when unnamed; a
  \`reachGoal\` step counts a conversion.
- **Content for some visitors**: the same element with \`chooseBy: 'rules'\` shows the first whose \`when\` matches (a
  flag's rule fields, plus \`visitor.returning\`/\`language\`/\`device\`/\`country\`); end those with one without \`when\`.
- **A window of time**: a \`timeWindow\` shows its children only between \`startsAt\` and \`endsAt\` (ISO 8601 with the
  offset); a \`countdown\` says how long is left until its \`to\`, or its window's end.

A gate or a read naming a flag the space does not declare is an error (\`flag-undeclared\`, \`flag-unknown\`): an
undeclared flag is off. A declared flag nothing reads is a warning (\`flag-unused\`) — remove it once the feature
ships. The draft applies flags at once. Flags are not part of a snapshot: each environment has one set, shared by every
snapshot it serves — publishing a snapshot sends the draft's with it (and the snapshot keeps a copy, as a fallback), the
builder's *Publish flags* sends only them, and a rollback keeps them. Above the space, the server rendering it, the SDK embedding it and a tester with the dev tools
may each override a flag; you only ever write the space's own.

`;
