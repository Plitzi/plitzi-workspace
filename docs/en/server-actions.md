# Server actions

A practical guide to **server actions**: work a page cannot do in the browser, authored as a flow and run by
`sdk-server`. Charging a card, sending mail, reading a system only the server can reach, joining two APIs before
anyone sees the result.

The reasoning behind each rule lives beside the code that enforces it — the RFC this grew out of was deleted when
it shipped, and is in the history (`git log -- docs/rfc`). This is how to use
it.

---

## 1. What an action is

A named, declarative flow, stored per space, executed on the server. The browser hands it an **id** and **inputs**
and gets back the values the flow chose to answer. It never learns what happened in between — not the URL, not the
credential, not the systems involved.

Three properties everything else follows from:

1. **Data, not code.** An action is a document, like a connector manifest. No customer JavaScript runs on Plitzi's
   servers.
2. **One vocabulary.** It is the same flow editor you already use for interactions, with a different set of steps
   in it: a step here is a **task** rather than a browser callback.
3. **A server runs it or nothing does.** A page served without a Plitzi server tier leaves the step inert and says
   so once, instead of quietly doing the work in the browser — which is how a credential ends up there.

---

## 2. Authoring one

**Server Actions** in the builder's left panel. An action **is a flow**, and nothing else — the same node map an
element's interactions are, with tasks where a page has callbacks. Its name is the **trigger step's own**: the
editor already puts an editable title on every node, so rename the trigger and the action is renamed with it.
There was a Name field above the editor once; it asked an author to name the same thing twice and left two names
with no rule for which one anybody meant.

Everything about how a run begins lives on the step that begins it:

| On the trigger step | What it decides |
|---|---|
| Its kind | `call` from a page, `webhook`, `schedule`, `later`, `render` |
| Who may | Anyone / signed-in visitors / visitors holding named permissions. No default — an unstated rule is either a lock-out or a hole. A `schedule` or a `later` has no caller, so it has no rule |
| Input it accepts | What a caller may send **through that way in**, as a JSON field map. Anything undeclared is dropped before a single step runs |

Which means authoring one is: **open the flow, pick a trigger, name it, fill in its two fields, chain the tasks.**
There is no form above the editor repeating any of it — the trigger step is the only place a way in is configured,
and the only place the action is named.

**One action can have several ways in**, exactly as one element has an `onClick` and an `onSubmit`: add a second
trigger step and it heads its own chain. That is also what lets a signed webhook and a session-only page call live
in the same action without either loosening the other — the thing a single rule beside the flow could not express.

There is no list of credentials or connectors to declare. A step **names** the one it needs and resolves it inside
its own execution, which is the only boundary that ever mattered: a secret reaches the params of the step that
asked for it and nothing else. A list the author could edit was never a boundary against the author.

### Authoring one in code

A deployment that keeps its actions in a repository rather than in the builder writes the same document from a
declaration:

```ts
import { defineAction } from '@plitzi/sdk-authoring';

defineAction({
  id: 'update-post',
  name: 'Update a post',
  trigger: {
    type: 'call',
    access: { mode: 'role', permissions: ['postPublish'] },
    input: {
      slug: { type: 'text', required: true, label: 'Slug' },
      title: { type: 'text', label: 'Title' }
    }
  },
  steps: [{ id: 'updated', task: 'blog.updatePost' }]
});
```

It writes exactly what the builder would, and three things stop being written twice:

- **The chain.** `beforeNode`, `afterNode` and `flowId` are derived. Hand-written they are the classic
  half-running flow: a chain pointing at a node that moved runs the steps it still reaches and drops the rest.
- **The input contract.** A step naming no `params` takes the trigger's declared fields one for one. Written out
  by hand, that list is the contract repeated — and a field added to one and not the other is invisible from both
  ends: the caller's value passes validation, is dropped before the task, and the task sees nothing.
- **The stringly params.** `access` is typed and `input` is a field map; the flat string shape the flow editor
  stores is produced for you. A trigger with no access rule is a compile error rather than a `forbidden` at run
  time.

Write a step's `params` whenever it takes anything else — a constant, an earlier step's result, a value
interpolated into a larger string.

**An action that only runs one task** is written from the task itself:

```ts
import { taskAction } from '@plitzi/sdk-authoring';

import { tasks } from '../functions/index.ts';

export const updatePost = taskAction(tasks.updatePost, {
  trigger: { type: 'call', access: { mode: 'role', permissions: ['postPublish'] } }
});
runServerAction({ actionId: updatePost.id, input: { slug: '{{ post.slug }}' } });
```

Its input is the task's params, field for field — label, default, `required`, `maxLength`, `min` and `max`, so a caller
reads the limits off the action and a value outside them is refused before the task runs — its id `<namespace>-<action>` in kebab
case (`blog-update-post`), its name and description the task's, and its output the task's whole result. Each can be
given instead; anything more — a second step, an output that leaves fields out, an input that is not the params — is a
`defineAction`.

**Both are typed for whoever calls them.** `defineAction` keeps the literal fields of its `call` way in, and
`taskAction` reads the task's `run` — what it takes and, awaited, what it returns (`FunctionTask<T, R>` says both for a
task declared by its type). `CallInputOf<typeof action>` / `CallOutputOf<typeof action>` (`@plitzi/sdk-shared`) are
what a plugin's `useServerAction` reads (below). Nothing of it exists at run time: the type rides a phantom field of
the entry (`TypedActionEntry`), and the document is the same.

`limits` tightens the deployment's ceilings for this action alone (`limits: { timeoutMs: 2000 }`), and widens none.

**Reading one back.** An action saved in the builder reads back into the declaration that writes it:
`actionSpecFromEntry({ id, document })` answers the spec — only when `defineAction` of it writes the very same document,
every step, chain link and param (the field map a trigger declares compared as JSON, the `output` derived on save left
aside) — or the `reason` there is none: a flow code has no words for, like a branch or a step after the answer, is never
approximated. `actionToSource(spec)` writes the module (`export const updatePostAction = defineAction({ … })`). This is
how `plitzi create --from` writes a space's actions into a project — see [A space as a project](./projects-from-spaces.md)
— and every seed's actions are held to it.

### Whose permissions `role` asks about

`access: { mode: 'role', permissions: [...] }` is answered from the permissions of whoever the server says is calling.
A self-hosted server answers with its own accounts. On the Plitzi platform a visitor holds exactly the permissions of
the **visitor roles** the space gave them — never those of their Plitzi account:

```ts
settings: {
  userProvider: 'server',                     // visitors sign in with their Plitzi account, on the space's own host
  visitorRoles: { author: ['postPublish'] }   // what each role gives; who holds it is given by email in the builder
}
```

Who holds a role is not in the space: it is given by email from the builder's **Settings → People & roles**, and waits for that
address to sign in, verified. Editing the space gives no role. A page reads the same answer: `can('postPublish')`, and
the `auth` source's `permissions`.

### The output step

End the flow with an **Output** step naming what the caller gets back. That step is the contract:

```json
{ "total": {{ quote.value }}, "reference": "{{ input.orderId }}" }
```

In code it is written as the object it is: `output: { total: '{{ quote.value }}', reference: '{{ input.orderId }}' }`.
A value that is one token keeps its type, whatever it holds; one with words around it is text.

What is worth knowing:

- **It must be last.** Only the last output step that runs is answered, so a step after it is work whose result
  nobody can read. The editor warns.
- **Its JSON is the shape.** An unquoted token keeps its type (`{{ quote.value }}` → a number); a quoted one is
  text. There is no separate declaration to coerce one into the other.
- **A quoted token is escaped for its string.** `"{{ input.note }}"` stays one JSON string whatever the value holds —
  a quote a visitor typed, a line break — so a document never breaks on the text it carries. Only the values inside
  quotes are escaped: an unquoted `{{ rows }}` prints the JSON of the list, as before.

Everything the flow produced and did not name stays on the server. That is the mechanism that keeps an API's
internal fields, draft rows and tokens out of the page.

### When a step fails: giving back what was already done

A failed step ends the run, and nothing a step before it did is undone on its own. A booking that took two seats
and then could not send its confirmation leaves the seats taken, while the visitor is told it failed.

An **On Failure** step (`flow.onFailure`) is where the undo begins. Put it after the output step, and after it the
steps that give back what the flow did:

```
take seats → keep booking → send confirmation → output → On Failure → give seats back → forget booking
```

- **A run that reaches On Failure has succeeded** and ends there. Its steps never run.
- **A run whose step fails jumps to it** and runs the steps after it, in order. The run still ends **failed**, with
  the failure it had, and the undo is in the trace after it.
- **Each undo step still asks its own `when`.** The failure may have come before the thing to undo was ever done —
  a booking refused at validation took no seats — so name the step whose work it gives back:
  `fits.value = yes`. What failed is in scope as `{{ failure.step }}` and `{{ failure.message }}`.
- **It runs on a clock of its own** (5 seconds, or the run's own budget if that is shorter) and a request budget of its
  own, because the run's may be exactly what ran out, and a caller closing the connection does not stop it. An undo
  step that fails too is added to the failure, never put in its place.

The same comes from code as `onFailure`:

```ts
defineAction({
  // …
  steps: [/* take seats, keep the booking, send the confirmation */],
  onFailure: [
    {
      id: 'seatsBack',
      task: 'kv.increment',
      params: { key: 'seats:{{ input.date }}', amount: '-{{ input.people }}' },
      when: { combinator: 'and', rules: [{ field: 'fits.value', operator: '=', value: 'yes' }] }
    }
  ]
});
```

Undo what can be undone, and only that: a message that already left or a charge that went through is not taken
back by a step after it. Put those last, so nothing that follows them can fail.

### Checking and testing it

Three cards under the flow, answering three different questions:

- **Check against this server** — what is wrong before anything runs: a task this deployment does not register, a
  credential the space has not got, a key missing from the one it has, a connector that was deleted, a database
  engine with no driver, a cron that would never fire. None of it is visible from the document, and all of it
  otherwise fails on the first real delivery.
- **Test run** — rehearses the action through whichever way in you pick: a page call, a **webhook** (paste a
  delivery body), a **schedule** (run it now), a render. It runs the **saved** document through the same runner a
  visitor's call goes through — same access rule, same limits, same single-flight — because a test path that
  skipped them would be rehearsing something other than what ships. The signature is not checked, because there
  is no sender to sign with; whether it WOULD verify is what the check answers.
- **Recent runs** — what happened when nobody was watching: runs started by a webhook, a schedule or a page,
  and the deliveries that were refused before anything ran.

The trace comes back step by step, with credential values redacted and the message of whatever step stopped the
run.

---

## 3. Calling one from a page

Add a **Run Server Action** step to any element's flow. It takes the action, its input, and a mode. The action is
**picked from the ones this space has** — the editor knows them, so there is no identifier to go and look up — and
the input control names the fields that action's `call` trigger declares. Typing an identifier still works: a page
authored before the action it names is a legitimate order to work in.

| Mode | The flow | Use it for |
|---|---|---|
| `await` | waits for the result and binds it | a quote, a validation, anything the next step reads |
| `detached` | carries on immediately | email, notifications, logging |
| `stream` | carries on, and progress arrives as events | long AI work, imports with a progress bar |

`detached` means **the page does not wait** — not that the run outlives its request. The request is still made and
the connection is still the run's lifetime; the step just does not await it. It is sent with `keepalive`, so a
navigation right after "Send" does not kill it.

Work that must survive the visitor closing the tab is not this: that is a schedule, or a webhook from the system
that owns the work.

### Reacting when it finishes

Three triggers fire on the element that launched the run:

- **On Server Action End** — `actionId`, `runId`, `status`, `output`
- **On Server Action Error** — plus `reason`: `duplicate`, `over_capacity`, `recursion`, `unauthenticated`, `forbidden`, `timeout`…
- **On Server Action Progress** — one per chunk a streaming run emitted

**Why it failed, in words the page can show.** An awaited step answers `status` and, when the run did not complete,
`reason` and — only when somebody wrote one for the caller — `error`:

```ts
named('saved', runServerAction({ actionId: 'rename', input: { title: '{{ form.values.title }}' } })),
whenFailed('saved', addNotification({ content: '{{ saved.error ? saved.error : "Could not rename it" }}' }))
// …the run and a `danger` toast with that fallback, in one call
...runServerActionOrNotify('saved', { actionId: 'rename', input: { title: '{{ form.values.title }}' } }, 'Could not rename it')
```

A step's own failure message never leaves the server — it can hold a query, a URL, a credential's name — so `error`
is there for two things alone: a refusal before the run began (`This action is already running`), and a step that
refused ON PURPOSE. In a flow that is **`flow.fail` with *Tell the caller why* on**; in a task of your own, throw
**`ActionRefusal`** (`@plitzi/sdk-actions`) with a message written for the person on the page:

```ts
import { ActionRefusal } from '@plitzi/sdk-actions';

if (taken) {
  throw new ActionRefusal('That name is taken — try another');
}
```

Anything else a task throws still fails the run and reaches its trace; the page gets `status` and `reason`, and its
own fallback text.

**In the browser, the dev-tools panel has an `Actions` tab.** Every run this page starts is recorded there as it
is SENT — which is the only evidence a `detached` or `stream` run leaves, since one is never awaited and the other
returns before its frames arrive. The runs the SERVER started to build the page are there too: an action feeding a
`runtime: 'server'` element ran before the page existed in the browser, and it is listed as a `render` run naming
the element it fed. Every `/_rsc` refresh adds the ones it caused. The same events also appear in the `Logs` tab
under their own `actions` category.

Each run opens on **what the flow did**: its steps in order, with the task each one ran, how it ended, how long it
took, and the redacted error of the one that broke it — the steps `flow.onFailure` ran shown apart from the flow,
because they undid it rather than continued it. That outline says nothing a step was given or answered, which is why
any page whose debugging is authorized receives it: a deployment in `devMode`, or a space that switched dev tools on
for its published site. **What each step read and answered** is a different matter — it can hold another visitor's
data — and reaches only an authoring request or a development server; ask a step for its result on an ordinary page
and the panel says where to look instead.

**A page nobody authorized is told none of it** — not the steps, not the render runs, not even that a flow ran
behind the section it is looking at. An action behind a session tells an anonymous caller nothing about its flow
either way.

A response carrying render runs is never cached — it is that request's own — so a page being debugged is rendered
fresh while the panel is authorized.

It also says **how many runs are in flight**, and offers **Cancel** on each of them. A long flow is otherwise
something you can only wait out: the page has moved on, no element carries a cancel step yet, and the run id is on
a server. Cancelling aborts the request — which the server reads as the caller hanging up, and stops the flow at
its next step boundary — and, once the server has named the run, sends the `DELETE` as well, which is what reaches
a run that outlives its request.

`actionId` is a parameter, so one element can launch several actions and each trigger filters with its own `when`.

### From a plugin's code: `useServerAction`

A plugin runs an action awaited, typed by its declaration, through the **same** step — the run `ActionInteractions`
makes for a flow, handed to code through `ServerActionContext` (`@plitzi/sdk-interactions`):

```tsx
import { useServerAction } from '@plitzi/plitzi-sdk';
import type { habitDone } from '../../space/actions';

const done = useServerAction<typeof habitDone>('habits-done');
const result = await done({ id }); // { ok: true, runId, output } | { ok: false, runId, reason, error? }
```

So it has the step's access, refusals, session handling (a `401` reports the session dead), dev-tools entry and
`invalidateQueries` (`all` unless the call says `none`). Where nothing runs actions — the builder's canvas, an offline
render — it answers `{ ok: false, reason: 'skipped' }` and says so in the console. One operation is one action: a
route with a `switch` over an `op` field checks nothing before the code runs, and types nothing for the page.

A **Cancel Server Action** step stops a run by its id. Every mode gives you one to bind: `await` and `stream`
return it from the step (a streaming run reports it as soon as the stream opens, which is what makes it
cancellable at all), and a `detached` run carries it on the trigger that fires when it ends. The cancel reaches
the run **whichever replica is holding it** — it is left in the shared store and read at the next step boundary —
so a run started in one tab can be stopped from another. Without a shared `kv`, cancellation only works within one
process, like everything else that has to be agreed across replicas.

---

### Over HTTP: a test, a script, another server

The step and `useServerAction` are one request, and anything can make it: `POST /_action` on the space's own host, with
`{ "actionId": "update-post", "input": { "slug": "hello" } }` (and an `idempotencyKey` of the caller's when a retry
must not run twice). A call trigger's `access` decides who may: a session cookie or an `Authorization: Bearer` token
for `session` and `role`, nothing for `public`. A page of another origin is refused (`reason: 'foreign'`); a request
with no `Origin` — `curl`, a test's own `request`, a server — is not.

A run that started answers `200 { runId, status, output, error? }`, its id in `X-Plitzi-Run-Id` too — one a step
ended (an `ActionRefusal` included) is `status: 'failed'` with that `error`: it ran. One refused before it ran answers
`{ error, reason }` with the status its reason maps to: `invalid_input` 422, `unauthenticated` 401, `forbidden` 403,
`not_found` 404, `disabled` 409, `over_capacity` 429, `timeout` 504. The same call made while it is still running is
answered by that run (`joined: true`, header `X-Plitzi-Joined`) — nothing runs twice.

## 4. The steps available

Read the catalog in the editor — it is served by *your* server, so it lists what that deployment can actually run.
The ones `sdk-server` ships:

| Namespace | What it does |
|---|---|
| `flow` | `delay`, `fail`, the `output` step above, `onFailure` — where a failed run's undo begins — and `rateLimit` |
| `transform` | `template` (twig), `json` |
| `http` | `request` — an outbound call with a credential resolved server-side |
| `connector` | `read`, `write` — the connectors this space already has |
| `auth` | `currentUser`, `requireRole` |
| `kv` | `get`, `set`, `setIf`, `increment`, `delete` — namespaced per space |
| `list` | `put`, `range`, `remove` — ordered lists (the latest, a leaderboard), per space |
| `settings` | `get`, `set` — the space's own settings, set from its pages and read by every run (below) |
| `realtime` | `publish` on one of the space's channels, `grant` a page into a private one, `revoke` it — see [Realtime](./realtime.md) |
| `email` | `send` — one plain-text message, through an SMTP server the space holds as a credential |
| `stream` | `emit` — progress for a streaming caller |

Plus whatever the deployment registered. On Plitzi's own: `db.query` when a database driver is available. And the
space's own: the tasks its [functions](./functions.md) declare, in the same catalog.

### Two people at once: `setIf`, lists and rate limits

A flow that reads a value, changes it and writes it back loses a write when two people do it at the same moment —
both read the same thing, and the second write undoes the first. **`kv.setIf`** writes only if the key still holds
the value the flow read (`expected`), and answers `written: false` when somebody got there first — read again, or
refuse. Left empty, `expected` means *only if there is nothing yet*: "claim this username", "take the last seat".

**`list.put`** keeps an ordered list — one entry per `id`, highest `score` first: the latest comments (score = when),
a leaderboard (score = points). Entries that tie come out by `id`, never in the order they were written — two put in
one millisecond, or under a test's frozen clock: when order matters past the score, put it in the score. `keep` cuts it to the highest N on every write, and `list.put` answers the ids it
dropped (`dropped`) — delete what they named, if anything. `higherOnly` keeps an entry already there with a higher score:
a player's best, or the latest of two writes that arrived out of order. `list.range` reads a window of it,
`list.remove` takes an entry out. Two writers never lose an entry to each other. A list is read whole, so it is for
what a page shows at once: at most 500 entries and 128 KB — store an id and what the page shows, the rest under its
own key.

**`flow.rateLimit`** refuses the run once a caller has asked too often: at most `limit` runs every `windowSeconds`,
counted **per person** (the signed-in account, or the address of someone who is not) or for everyone together. The
refusal is its `message`, which the caller sees as the run's `error`. Put it first, for a public action that writes —
a `call` trigger with `access: 'public'` and no `flow.rateLimit` in its flow is warned of, wherever the action is read:

```ts
steps: [
  { id: 'limit', task: 'flow.rateLimit', params: { bucket: 'comments', limit: '5', windowSeconds: '60', per: 'caller', message: 'Slow down a little' } },
  { id: 'save', task: 'kv.setIf', params: { key: 'seat:{{ input.seat }}', expected: '', value: '{{ user.id }}' } }
]
```

### The space's own settings: `settings`

What a space's people change — a support address, a number of days, a threshold — is a **setting**, set from the
space's own pages (`settings.set`, under the access rule of the action that sets it) and read by every run of the space
(`settings.get`), whatever started it: a page, a schedule, a hook, a tenant's page. Where a setting starts is its value
in `settings.get`'s `defaults` — what a seed or a project gives, its initial data — and once the space's people set it,
their value stands; set empty, it is back to where it starts. Each environment keeps its own. Every run reads them, a
tenant's included, so a setting is never a secret: secrets are credentials.

One step reads or writes several (up to 50). `settings.set` holds each to its rule — `text` (the default), `email`, or
`whole` from `least` to `most` — and writes none unless all hold, so a form saved half is never kept; it answers the
names it `changed` and says so, "Nothing changed" included. The defaults and the rules are best kept in one module of
the space, read by the steps that get and set them.

```ts
steps: [
  { id: 'kept', task: 'settings.get', params: { defaults: '{"supportEmail": "hello@shop.example"}' } },
  {
    id: 'sent',
    task: 'email.send',
    params: { credential: 'mail', to: '{{ kept.values.supportEmail }}', subject: '…', text: '…' }
  }
]
// An admin page's action: { task: 'settings.set', params: {
//   values: '{{ { "supportEmail": input.supportEmail }|json_encode }}', rules: '{"supportEmail": {"type": "email"}}' } }
```

### What a step can see

The run carries only the basics — `input`, `user`, `spaceId`, `environment`, `trigger`, `runId`, `now` — plus
each previous step's result under its own id. The steps after **On Failure** also see `failure`: the step that
stopped the run and its message.

`now` is the moment the run started, as an ISO string, and it is the same moment for every step: a check that asks
the time and the write it guards cannot straddle midnight. It is UTC, so read it in the zone the question is about
— `{{ now|date('Y-m-d H:i', 'Europe/Madrid') }}` is "what time is it at the restaurant", whatever zone the server
runs in. A calendar date a visitor picked (`2026-10-22`) is midnight UTC, so it is read with `'UTC'`. **Everything else a flow can reach is something a task chose to hand
back.**

Credentials are deliberately not in there. A step that needs one **names it** (`http.request` has a `credential`
field) and its values are in scope only while that step's own parameters render:

```
Credential: stripe
Headers:    { "Authorization": "Bearer {{ credential.secretKey }}" }
```

Written anywhere else, `{{ credential.… }}` resolves to nothing — the editor warns — because an ambient secret is
interpolable by every step, including the one that answers the browser. On a tenant's page, `credential: 'tenant'` is
that tenant's own secrets (`settings.tenants.secrets`, those its plan includes — `docs/en/tenants.md`).

The body travels as its `Content-Type` says: JSON by default; with `application/x-www-form-urlencoded` — what Stripe's
API and an OAuth token endpoint read — an object's fields are sent as a form (`{"grant_type": "client_credentials",
"line_items[0][quantity]": 1}`), and a string as it is.

A task written in code sees one thing the templates do not: `ctx.callerId`, who the server decided is asking —
`user:<id>` for a session, `ip:<address>` for everyone else, and `render` or `schedule` for the runs no visitor
started. It is what a write that asks for no account keys "once per person" on, and it is coarse by construction:
a shared connection counts as one caller.

Ask it in a **call**, not in a render. A `render` answer is built into the page and shared — one run answers the
visitors arriving together, and a published deployment keeps one copy for everybody without a session — so a field
that differs between two signed-out readers would sooner or later be handed to the wrong one. A call is per
request and never cached.

That is a page-load flow rather than one more field on the read the page already does: `onPageLoad` → the action →
`setState`, which is what the Fieldnotes blog (`plitzi-sdk-server/prisma/seeds/spaces/demo/blog`) does to arrive with its
"I have seen one" button already switched off for a reader who has pressed it before.

---

## 5. Webhooks

Add a **webhook** trigger step and the action answers at `POST /_action/hook/<actionId>` on the space's own
origin. **The panel shows the URL** — one per deployment, because a sender is configured per environment and a
single "the URL" is how a staging integration ends up delivering into production. It is public by construction, so
the signature is the security boundary:

How it is checked lives on the trigger step, one field per thing a sender does differently:

| Field | What it is |
|---|---|
| **Signing secret** | Picked from the space's credentials. **Choosing one is what turns verification on** — everything below has a working default, so a webhook is either signed or it is not, and nothing else appears until you have chosen |
| Header the signature arrives in | `x-signature` by default, with GitHub's and Shopify's in the list and anything else typeable |
| Algorithm | `sha256` or `sha1` |
| Which key of that credential | Defaults to `secret` |
| Timestamp header | Only if the sender puts the signing time in a header of its own |
| Reject deliveries older than | Seconds. Only appears once there is a timestamp header to measure against |

The digest itself is read in whatever dressing the sender uses — bare hex, base64, `sha256=<hex>`, or a
comma-separated list of `k=v` pairs — so these fields cover a real webhook and not only a tidy one.

> **A sender that packs the timestamp INSIDE the signature header is not covered.** Stripe's `t=…,v1=…` and
> Slack's `v0:…` sign `<timestamp>.<body>` with the timestamp in the same header, and the check reads a timestamp
> from a header of its own. Those two verify only if the sender is configured to sign the body alone.

**A refused delivery is not silent any more.** A signature that does not verify, a caller over the rate limit, a
body that is not JSON — each leaves an entry in the space's activity feed, with the reason and at most one a
minute so a provider retrying for two days cannot bury everything else in it. The SENDER still learns nothing but
"invalid signature": telling a caller which half of the check failed helps only the caller who should not be
there. This is what "the webhook does nothing and I cannot tell why" was, and it is the first place to look.

The credential is **named, not templated**. This check runs before the body is parsed and before a run exists, so
there is no flow scope for a token to resolve against — and one that rendered to nothing would leave the endpoint
verifying every request against an empty secret.

- The signature is checked against the **raw body**, before parsing. (This is why you cannot re-serialize a webhook
  body and verify it afterwards — the digest is over bytes.)
- Without the timestamp header, a tolerance has nothing to compare against and a captured request stays valid
  until the secret rotates — the validator says so rather than letting the field imply otherwise.
- The body arrives as input: a document naming the two fields it cares about gets those, and one declaring
  `payload: json` gets the whole envelope.
- Retries are handled: a redelivery carrying the same delivery id is answered **202** rather than run twice.
- Requests are rate limited per caller per minute, counted **before** the signature is checked.

---

## 6. Schedules

Add a **schedule** trigger step with a five-field cron — `minute hour day-of-month month day-of-week`, with `*`,
lists, ranges and steps. An expression the server cannot read is refused at save time, because one that merely
never matches would sit silent until somebody noticed the digest missing.

Times are **UTC** unless the trigger names a **timezone** — an IANA name like `America/Santiago` or
`Europe/Madrid`. A zone is not a fixed offset: `0 9 * * 1-5` under `America/Santiago` means nine in the morning
there in January and in July alike, and the schedule follows the change. A zone the server does not know is refused
at save time, for the same reason an unreadable expression is.

### What happens to a scheduled run

A schedule does not run the flow directly. It produces a **job** — a durable row — and a worker picks it up. That
is the difference between a digest that is "probably fine" and one you can answer for, because a run is only
recorded when it FINISHES: before this, work still waiting, work in flight and work that died with the machine
carrying it were all indistinguishable from work that never existed.

Four properties follow, and they are the reason the design looks the way it does:

- **A fire happens exactly once**, however many replicas reach it at the same instant. The job's id is derived from
  the fire's own stored instant, so two replicas racing write the same id and the queue keeps the first. There is
  no leader to elect, and therefore no minute in which the cluster has no producer.
- **A fire is never lost.** The job is written BEFORE the schedule moves forward. A replica that dies between the
  two leaves the schedule still due; the next sweep writes the same id — a no-op — and moves it on.
- **A job survives its worker.** A claim is held under a lease and renewed while the flow runs. A replica that is
  killed stops renewing, and the next worker to claim takes the job over — with the dead one's attempt written into
  the history as `lost`, so a machine that keeps dying is visible rather than merely slow.
- **A job that takes its worker down runs next on a larger one.** Run again on the same size, a job that ended its
  worker for its memory would end the next one too. When the workers say what they may hold
  (`jobs.claimMemory: () => ({ mb, ceilingMb })` — their container's memory, and the most any of the deployment's
  may), each reads its memory every second while it holds jobs and, near it (85% of the container, or of V8's heap
  limit), marks them and says so in its log. A marked job whose worker then died — or one a second worker in a row died
  running — needs more than that worker could hold (`needsMemoryMb`), and only a worker that may hold that takes it,
  whatever spaces it is kept for. When none may (`ceilingMb`), the job is set aside (`paused`), its error saying so,
  until a worker is given more memory and it is resumed. A worker that died for anything else leaves its jobs to the
  next, as above. `summarize` counts both (`needingMemory`). Without `claimMemory`, nothing changes.
  `summarize` also answers the jobs by status for each environment of the spaces (`environments`), for a screen
  narrowed to one — production's apart from the draft's — and `listAcross` lists one environment's jobs alone when it
  is given one (`environment`).
- **A schedule does not fire into a limit again.** A run stopped at a limit its plan sets — its memory, its CPU, its
  calls, its output, its steps, its requests — is set aside at once (`paused`): the same code reaches it again on
  every attempt. It would at the schedule's next fire too, so the schedule waits on that one job: its fires are held
  back, not made into jobs (`SweepResult.held`, and one line in the log), while it moves on with the clock and owes
  nothing afterwards. It fires again once the job is resumed or cancelled — and tries one fire by itself a day after
  it, for a schedule nobody is watching whose data had one large day. An every-minute task that needs more memory than
  its size has is then one job waiting for somebody, with what to do on it (`limits: { size: 'medium' }`,
  [functions](./functions.md)), not sixty failed runs an hour. A job's attempt says the limit it was stopped at
  (`history[].limit`). The same for a job no worker of the deployment may hold (above), and for an allowance spent for
  the period (`quota`) — which nobody resumes a job for, since it comes back by itself: there the schedule asks again an
  hour apart. A `JobQueue` of your own leaves `lastFireAt` as it is when `advanceSchedule` says `held`.
- **A schedule has one job set aside at most.** When it fires while the job of its fire before is still set aside —
  the day or the hour above is up, or that job failed every attempt, which the next fire may not — the new fire takes
  its place: the one before is cancelled (`SweepResult.superseded`), still listed with its attempts and run again from
  the Queue if wanted. A job set aside has no expiry, so one kept per fire is a queue that only grows: an API down for
  a day under an every-minute schedule was 1,440 of them.
- **A replica that is told to stop finishes what it is running, and nothing else.** `server.close()` — what a
  SIGTERM from a deploy should call — stops claiming, keeps renewing the claims it holds, and waits for each running
  job to end, however long past its lease that is. What is still waiting stays in the queue, for the replica that is
  staying or the one the deploy starts; a job claimed in the moment the stop arrived is handed back with its attempt
  refunded. A run is bounded by its own timeout, so that is the number an orchestrator's grace period has to cover.
  This is also why the queue cannot live in one process's memory past one replica: the jobs waiting in it are exactly
  the ones another process has to be able to take.
- **No node's clock is trusted.** Every instant — is this due, has this lease lapsed, may this retry be claimed —
  comes from the store the cluster shares. Replicas in different countries agree about what has run without
  agreeing about what time it is.

A failed run is retried with a widening backoff, up to the attempts the deployment allows (3 by default), and then set
aside (**paused**) for somebody: its runs and every attempt's error say why, and it is resumed once fixed — with every
attempt again — or cancelled. The worker says so in its log. An attempt that failed and is tried again is recorded with
`retried` (`onRun`), a `warn` in the log and counted apart in the process's stats (`retries`, `plitzi_process_run_retries`):
only work whose last attempt failed is a failure. **dead** is left for a job that can never run: its action
is gone or switched off, or a visitor's call was kept past a day.

Missed fires are **not** replayed as a burst. After an outage the overdue fire runs once and the schedule jumps to
the next occurrence, recording how many went by — a digest missed for a day sends once and says it missed 23,
rather than sending 23 times.

### Later: a run in so many seconds

A turn that runs out, a bot's move, a hold that lapses: one run setting another to start in a while, on the server,
whether or not a page is still open. The action that runs later says so with a **later** trigger step — like a
schedule it has no caller of its own, since the run that set it was the one let in — and declares the input it takes.

From a flow, the `flow.later` step names the action, the seconds and the input; from a space's function,
`ctx.later({ action: 'game.timeout', in: 45, input: { room }, key: 'turn:' + room })`. Either answers the job and when
it is due. A **key** names it: set again under the same key, the one still waiting is replaced — a move ends the turn,
and its timer is set afresh — and `flow.cancelLater` / `ctx.cancelLater(key)` drops it. The one already running is left
alone: it is usually the run setting the next.

It is a job like a schedule's, with every property above: due by the store's clock (from 0 to 30 days ahead, about a
second late at most), run once across replicas, retried, and shown in the queue. It outlives a restart where the queue
does: a project's server keeps it in `state/jobs.json` — one due while the server was down runs once it is back, and
one a worker held when it went down is taken again, its attempt written `lost` (below, **Scheduled jobs**). Refused before anything is queued —
an action with no later trigger, a switched-off one, a time out of range, a server that runs no jobs — and said why.

While a project is served, `plitzi functions later` lists what waits and `plitzi functions later <key> --now` starts
one now (`hosts/project/laterAsks.ts`): the CLI leaves its ask in the project's `tmp/later-ask.json`, since the server
holds its queue's file, and the server sets the job again under its key, due now — the queue's own rule drops the one
waiting — and answers in `tmp/later-answer.json`. A spec of something due in five minutes waited the five on every
pass.

### Watching the queue

Runs are history; the queue is the work. In the Plitzi dashboard, **Automations → Queue** shows what is scheduled and
when it next fires, how many fires were missed, and every job with its status, its attempts and its last error —
the runs of actions and the [jobs of the functions](functions.md#6-jobs-work-longer-than-a-request) alike, filtered to
either (**Actions** / **Jobs**) and by status. The buttons on a row: **Run again** — allowed on any finished job,
including one that went fine, because re-sending last night's digest is the ordinary reason to open the screen —
**Cancel**, which drops a waiting job and stops a running one at its next step, and **Pause** / **Resume** for a job
of the functions. The builder shows a job's runs where it is written, in **Server → Functions**.

Over HTTP the same thing is `GET /workspaces/:id/actions/queue` (`?kind=action|function&status=`), with
`POST …/actions/jobs/:jobId/retry`, `…/cancel`, `…/pause` and `…/resume`; per space, `GET /spaces/:id/actions/jobs`
and `…/schedules`. The workspace's routes are its administrators' alone.

---

## 7. Feeding a page render

An element with `runtime: 'server'` can name an action instead of a connector. It is fed the page's route and query
params and its output lands in the server payload, so the page ships with the data already in it.

Set it in the element's settings: **Data source → Server action**, then pick the action. An element names ONE
producer — choosing an action clears the connector and the other way round — because the server resolves a
connector whenever one is named and would never look at the action. The action needs a **While a page renders**
trigger; that is the way in this element uses.

This is for the read a connector manifest cannot express: two calls that must be joined, a computed field, a shape
that depends on who is looking. If the work is "fetch records to bind", a connector is still the right tool.

---

## 8. Versions

Actions are versioned with the space. **Publishing copies every action** into the revision it published, the same
way the schema and styles are snapshotted, and what you keep editing afterwards is the draft.

So a page published on Monday calls the flow as it read on Monday, however many times the action is edited since.
Ship the change by publishing again.

Which version a run reads depends on what started it:

| Started by | Reads |
|---|---|
| A page (a step, or a `render` element) | the version that page was published with |
| A webhook, a schedule, a deployment's own trigger | the draft — nothing about a sender or a clock names a revision, and a webhook pinned to an old revision would keep answering with a flow you already fixed |

The **Test run** panel runs the draft, which is what you are editing.

**Connector manifests are versioned in the same publish**, so a page reads through the manifest it shipped with
too — and one run keeps one version end to end: the action a page called and the manifests its steps read through
all come from that page's revision.

A revision holds what it was published with and nothing else: an action or a manifest it has no copy of is not there
— never the draft's in its place. A domain that follows its environment reads that environment's latest revision; the
server works out which (`adapters.space.latestRevision`, `docs/en/backends.md`) once per run, and asks every document
of the run at it.

## 9. Limits, and what stops a runaway flow

| Guard | Default | What it prevents |
|---|---|---|
| Wall clock | 10 s (120 s streaming) | a flow that never ends — an authored loop, a provider that never answers, a step that ignores its abort |
| Steps per run | 50 | an authored loop |
| Outbound requests per run | 20 | one run turning into a hundred calls |
| Bytes per outbound response | 5 MB | a backend answering a gigabyte, which no timeout catches |
| Concurrency | 10 per space | one space starving the rest |
| Single-flight | per caller + input | a double click, a retry, a reconnect becoming several runs |
| Lineage | — | an action whose HTTP step reaches its own webhook (answered **508 Loop Detected**) |

**The wall clock is a hard deadline, not a request to stop.** When it expires the run is aborted — a step that
watches its signal stops, and the flow refuses to start the next one — and the run ANSWERS whether or not the step
that was in flight ever returns. That is the difference between a stuck step and a stuck server: a task that
ignores its abort keeps burning in the background, but it no longer holds a caller, a concurrency slot or a
connection while it does. The caller gets **504**, and the run is written to the space's history like any other,
with the budget it exceeded as its reason.

Every ceiling here is the deployment's (`action.limits`, and on Plitzi's own the `ACTIONS_*` environment
variables). A deployment that sells more to some spaces than to others sets those ceilings to its largest plan's, and
`action.limitsFor(spaceId)` answers each space's — tighter or the same, never more (on Plitzi's own, the workspace's
plan). A per-action `limits` block may tighten any of them and widen none.

A run is billed once, as a `server_action`. A run that was refused is not billed — billing a 409 only teaches
callers to retry harder — and neither is one answered from an earlier run's result. A **test run from the builder
is billed like any other**: it does the same work.

### Retries, and the answer that is remembered

Two different repeats, handled in two different places. A call that arrives **while** the first one is still
running is answered by that run (`joined: true`) — or refused as a `duplicate` when it runs on another of the server's
processes. One that arrives **after** it finished is answered with what the first run returned, for as long as the deployment's replay window says (ten minutes on Plitzi) — which is how every webhook
provider retries.

Only ever for a key the CALLER named: an `idempotencyKey` on the step, or the delivery id a sender stamps on its
webhook. A key derived from the input is not replayed, because two identical calls a minute apart are usually two
things somebody meant to happen twice.

### When nothing can run it: a call kept for later

A call a page makes while nothing can run it is not lost. Two cases, the same answer:

- **No runner for the space's code.** The action uses the space's own functions and no functions runner answers — a
  restart, a deploy, an outage. A runner that cannot be reached is tried again a few times first (half a second, one,
  two), which covers a restart; past that it is taken as away for fifteen seconds. A call that needs it is then not
  started: the worker keeps it in the job queue and answers `202 { status: 'queued', jobId, ticket }`. The first call
  to find the runner gone is kept the same way when none of its steps had done anything yet.
- **No worker.** The request never reached one, or the proxy in front found none (502, 503). The page hands the call to
  the page server — which serves the page's host whatever the workers do — at `POST /_plitzi/queued`, under a key of
  its own. It is checked as `/_action` checks it (the action at the page's revision, its access for the session, its
  input) and kept the same way.

A kept call runs as **its caller's**: who made it, their roles and permissions as the session said when it was kept,
the revision and origin of the page — with the caller's `idempotencyKey` when they named one, so a call that did run
after all answers with that run rather than running twice. It runs on the first worker whose runner answers, whether
or not anybody is still on the page, and is dropped after a day unrun. A run that fails answers once (a refusal, a step's
error) and is not run again. A space has at most 500 calls waiting; past that a call is refused (`over_capacity`).

Meanwhile the page waits for the answer, saying so — **Your request is waiting for the server — it will finish on its
own**, the run reading `queued` — and reads it at `GET /_plitzi/queued/<jobId>` with its ticket (`x-plitzi-ticket`),
less often the longer it waits. When it ran, the flow goes on with the answer it would have had then: `On Server
Action End` with its output, `On Server Action Error` with its reason. A stream is never kept: it runs, and says how it
went, as before. Scheduled jobs wait the same way: a fire whose code has no runner is not started, and its attempt is
not spent.

---

## 10. When something does not work

| What you see | What it usually is |
|---|---|
| The step reports itself inert | The page has no server tier — a static export or an embed. Deploy the space with an SSR credential |
| `duplicate` | The same call is already running, on another of the server's processes (on the same one, the call joins it). Give the step an idempotency key if the repeat is legitimate. A `render` never reports this: two visitors of one page are not one caller submitting twice |
| `unauthenticated` (401) | Nobody is signed in and the trigger asks for somebody. Usually a session that ended under a page that still believed it had one — the SDK reports it to auth, which renews it or signs the visitor out there and then |
| `forbidden` (403) | The action has no trigger step of that kind, or a signed-in caller does not hold the permissions the trigger asks for. Never read as a dead session: there is nothing to renew |
| `over_capacity` | Too many runs at once. Calls are capped per space (`concurrency.perSpace`) and renders per process (`concurrency.renderPerProcess`) — a busy page is never counted against the space's call budget |
| `over_capacity` saying the server is short of memory | The process is past its share of its memory limit (`concurrency.memoryShare`, 85% of its container's limit) and starts no new run until those in it finish. Runs reading large answers are the usual cause: each holds several times an answer's size while it parses. Retry; a deployment that sees it often gives the process more memory or lowers `concurrency.perProcess` |
| `over_capacity` naming a byte budget across requests | The run's answers together carried more than `limits.maxRunBytes` (10 MB). One answer is capped at `limits.maxResponseBytes` (5 MB); this is all of them. Read less per run — a narrower query, a page of results — or raise it for that action or the deployment |
| `recursion` | The flow reached its own webhook |
| A `{{ credential.… }}` that renders empty | The step did not name a credential — set its `credential` field |
| `Request host is not allowed` | The URL points inside the network the server runs in — a private address, `localhost`, or a public name whose DNS answers one. An authored request may only reach the public internet |
| A section showing data from before | The last refresh could not reach the server. The provider publishes `isStale` alongside its records — bind it and the page can say so instead of looking current |
| A section that is always missing on a slow provider | The page's own ceiling for one section — `rsc.elementTimeoutMs`, 5 s by default — is tighter than what the action is allowed. Whichever is tighter wins, and being cut there now ends the run rather than leaving it to finish for nobody |
| A section reporting it could not be reached | A `render` action did not complete; the reason is in the server log, and one slice failing never takes the page down. The element publishes `hasError` and `errorMessage` — bind them and the page says what a visitor can act on: an action's refusal (`refuse(code, words)`) arrives as its words alone, in production too; any other failure's message only while developing |
| A webhook that appears to do nothing at all | Open the action and read **Recent runs**. A delivery refused for a signature that does not match is recorded there with the reason — it is the most common cause, and it never reaches a run |
| Sources past the twentieth answering like network errors | The run's outbound budget (`limits.maxRequests`, 20) refused them. A task that catches a failed fetch hides it, so the step that ran into the budget says so in its log, and the server logs it once, with `createPlatform({ action: { limits: { maxRequests } } })` |
| `invalid_input` (422) naming `text, got a list` | A step param that is only `{{ rows\|json_encode }}` is the value it encodes, not its text: declare the input field `json` |
| A run that ends at exactly 10 s (or 120 s streaming) with `timeout` | It hit its wall clock. Either the flow is doing more than it can in that budget — raise it for that action, or for the deployment — or a step is not coming back at all. The history says which step it stopped at |
| A step that reports `failed` with no server answer behind it | The server was unreachable — down, restarting, or the connection dropped. A run that never left the browser is reported like a refusal, so the flow still gets a status to bind |

Three cards under the flow answer three different questions:

- **Check against this server** — what is wrong before anything runs: a task this deployment does not register, a
  credential the space has not got, a key missing from the one it has, a connector that was deleted, a database
  engine with no driver, a cron that would never fire. The editor cannot see any of it, and it is what otherwise
  fails on somebody else's first delivery.
- **Test run** — rehearses the action through whichever way in you pick. A page call is the one you can already
  try by clicking the page; a **webhook** (paste a delivery body) and a **schedule** (run it now) are the ones
  nobody is watching. It runs the SAVED document, through the same runner, subject to that trigger's own access
  rule and every limit. The signature is not checked — there is no sender to sign with, which is what
  **Check against this server** answers instead.
- **Recent runs** — what happened when nobody was watching: the runs a webhook, a schedule or a page started,
  and the deliveries that were refused before anything ran.

The trace comes back step by step with credential values redacted and the message of whatever step stopped the run.

---

## 11. Reading the history from outside the builder

The same feed the panel shows is available over HTTP, for everything that is not the builder — a status page, a
dashboard, a support script, a terminal at 3am:

```
GET  /spaces/:spaceId/actions/runs?actionId=&status=&limit=&offset=
GET  /spaces/:spaceId/actions/runs/:runId
GET  /spaces/:spaceId/actions/jobs?kind=&name=&status=&limit=&offset=
GET  /spaces/:spaceId/actions/jobs/:jobId
GET  /spaces/:spaceId/actions/schedules
POST /spaces/:spaceId/actions/jobs/:jobId/retry
POST /spaces/:spaceId/actions/jobs/:jobId/cancel
POST /spaces/:spaceId/actions/jobs/:jobId/pause
POST /spaces/:spaceId/actions/jobs/:jobId/resume
```

A job says what it runs in `target`: `{ kind: 'action', name, trigger }` — a schedule's fire, a run set for later — or
`{ kind: 'function', name }`, a job of the space's functions; `kind=` lists one of them, `name=` filters by either.
The builder reads the same rows as `SpaceJobs` and acts on them with `SpaceControlJob`. The reads need a session with
`spaceView` on the space; the four that act need `spaceUpdate`, and pause and resume are for a job of the functions. They answer runs and refusals in one shape (`status: 'refused'`
carries the `reason` that turned a delivery away), and never the trace: step results are the space's own data, and
a history is which steps ran and how each ended. A `runId` is what a caller already holds — it comes back on the
answer, on the `X-Plitzi-Run-Id` header, and on the trigger that fires when a detached run lands.

---

## 12. What is deliberately not here

Four decisions that are open rather than forgotten, so nobody re-derives them from scratch:

- **Actions are per SPACE, not per environment.** The live document is what the builder edits and what a webhook
  or a schedule runs; publishing copies it into the revision a page ships with. There is no separate staging
  action, so an action that points at a production database points at it from the draft too. Naming the
  environment on the row is the change if that becomes a problem.
- **A run costs a flat `server_action`.** A flow making twenty outbound calls is billed as one doing arithmetic.
  Metering per outbound request or per second of wall clock is the refinement, and it would change what the
  default limits should be.
- **`storage.put` is not in the catalog.** Which bucket a flow may write into is a product decision, not a
  mechanical one. A self-hosted deployment registers it today as its own task.
- **One live stream has one consumer.** A second caller attaching to a run already in flight is the nicer
  behaviour and a second lifecycle to get wrong; refusing the duplicate is honest and reversible.

---

## 13. For a self-hosted deployment

Everything above is configuration; the two extension points are code you own:

- **Your own tasks** — `createPlatform({ functions: { native: [defineFunctions({ tasks: [...] })] } })`, from
  `@plitzi/sdk-runtime`. They appear in your builder's catalog with no fork, because the catalog is served
  rather than hardcoded. A task declares its parameters the same way an interaction callback does, and runs with a
  function's context (`kv`, `fetch`, `publish`, `user`, …) — the same code a space runs in the platform's sandbox. See
  [Functions](./functions.md) — and for a space's own, written in the builder and run in the sandbox.
- **Your own triggers** — mount a stage (or a queue consumer, or a CLI) and call the runner. Every check lives in
  the runner, so a trigger you add cannot end up with a weaker set of rules than the built-in ones.

Both are wired end to end and runnable. On the platform, as seeded spaces (`plitzi-sdk-server/prisma/seeds/spaces/examples`):
an action whose step is the space's own function in `shippingQuote`, and the render trigger — an action feeding a
`runtime: 'server'` element while the page is built — in `catGallery`. On a server of your own: **your own
trigger**, over a shared `kv` adapter written out in full, in
[`08-custom-trigger`](../../examples/self-hosting/08-custom-trigger). **Scheduled and delayed jobs** over a
queue and a `kv` the deployment keeps itself — the SDK's SQLite ones, in one file two replicas share — are in
[`09-schedules`](../../examples/self-hosting/09-schedules).

**How the server reaches a space** is the space's adapter (`adapters.space`, `SpaceAdapter`), each read as of the version
a run belongs to: `action` (what turns the space's actions on) and `actions`, `scheduled`, `credential`, `connector`,
`functions` (the space's [functions](./functions.md)), `pluginFunctions` (its plugins' server halves), `data` (the
space's own data, its files' text by path — what a server provider reads as `/data/<file>` when the server has no
`dataDir`) and `flags`. A credential is answered as `{ kind, values }`, and which kinds each use reads is the
server's: a run reads `custom`, `smtp`, `stripe`, `paypal` and `paddle` ones, a connector — its manifest names an
endpoint an author chose — only `custom` ones (`CREDENTIAL_KINDS`).

Also yours: the key/value store behind `kv` (in-process by default, which counts only its own replica — a cluster
supplies a shared one), the database drivers `db.query` may use, the limits on what `email.send` may send, the
per-run limits, and what a run costs.

**Every store here is yours.** `sdk-server` opens a connection to nothing at all: it reads a space through an
adapter, keeps runs wherever you tell it to, and reaches a database through a driver you register. What it ships
is the mechanism around those seams and one thing that needs no store:

| | What it is |
|---|---|
| `createRunLogger(logger)` | An `onRun` reporting each run on the log stream the server already uses. Without an `onRun` a deployment sees nothing: the request log says a call was answered, and a run started by a webhook or a schedule has no request to say anything about. It logs the shape of the run only — never `input`, `output` or `trace` |
| `createRejectLogger(logger)` | An `onReject` doing the same for the requests that never became runs. Its own hook because it answers a different question: runs are history, refusals are a fault report, and the one that matters most — a signature that does not verify — is otherwise indistinguishable from the sender never firing |

An `onRun` record carries two halves of different weight. `steps` is the shape of what happened — every step, how
it ended, how long it took, why one failed — and is safe for any history. `input`, `output` and `trace` are the run's
**data**: what it was given, what every step read and answered. They are redacted of every credential value the run
resolved, but are otherwise the space's own and possibly personal, so keep them apart from the history, behind your
strictest access, with a retention of their own. Plitzi's deployment stores them encrypted in a separate collection
that only workspace admins can read.

`onReject` receives **every** refusal, including the polite ones (a provider retrying while the first delivery is
still running). Which of them are worth keeping is yours to decide — Plitzi's own deployment writes the
misconfigurations into the space's activity feed and throttles them to one a minute, and sends all of them to the
log stream.

### On a worker of their own

One process serving pages and actions is `createPlatform` (`@plitzi/sdk-server/platform`). When calls, webhooks or jobs
start to weigh on the pages, they run on a **worker**: `createWorker` (`@plitzi/sdk-actions/worker`), the engine with
no page, no render and no sign-in, given the same adapters and identity as the page servers. The page servers are then
told where their pages call (`engineOnWorker`) and run nothing of it.

- **One origin, routed by path** — the recommended way. A gateway sends a space's `/_action`, `/fn` and `/_realtime` to
  the worker and the rest to the pages; the browser sees one origin, so the session and the cross-site check are
  unchanged.
- **Another origin** — `action.origin` on both (`https://actions.example.com`), and `action.pageOrigins` on the worker:
  the pages call there with the visitor's cookies, and the worker answers those origins alone, with CORS and
  credentials. It refuses to start with the first and not the second. The session must be readable on that host (a
  cookie on a parent domain both share), and a page's `/fn` routes and channels stay on its own origin.

Both, as separate processes: [`11-actions-on-a-worker`](../../examples/self-hosting/11-actions-on-a-worker). The
whole configuration is `@plitzi/sdk-server`'s README, *Actions apart from pages*.

### Scheduled jobs

A `schedule` trigger works with no configuration at all — over an in-process queue, which is correct for one
replica and silently wrong for two, because each keeps its own schedules and the nightly email goes out once per
replica, and which a restart empties. `false` turns the whole thing off for a server that must only render pages.

Where the queue is kept is an adapter, as the `kv`'s is — every one passing the same contract tests, over the same
rules (`queueRules`):

| Store | | For |
| --- | --- | --- |
| `createMemoryJobQueue()` | `@plitzi/sdk-actions` | tests, and a server whose jobs may go with it |
| `createFileJobQueue({ file })` | `@plitzi/sdk-actions` | one process that must survive a restart — **a project's server: `state/jobs.json`, beside its `kv`** |
| `createSqliteJobQueue({ file \| db })` | `@plitzi/sdk-actions/sqlite` | every process on one machine sharing it — beside `createSqliteKv({ db })` |
| `createMongoJobQueue` / `createMysqlJobQueue` | `@plitzi/sdk-actions/mongo` · `/mysql` | replicas sharing a database (below) |
| your own `JobQueue` | | any other store: the seam below |

The JSON file and the SQLite table keep the queue's state whole — right for what a project's queue holds; a deployment
of thousands of jobs a minute keeps it in a database.

```ts
createPlatform({
  adapters,
  action: {
    jobs: {
      // Two collections, a table, whatever the replicas already share. Not a cache: this holds work nobody can
      // re-derive if it is evicted.
      queue: myJobQueue,
      // The spaces this server schedules for. A multi-tenant deployment answers the same question with
      // `adapters.space.scheduled` instead.
      spaces: [1],
      // Jobs this replica runs AT ONCE. The number to raise when a backlog drains too slowly.
      workers: 4
    }
  }
});
```

Everything else has a working default: `leaseMs` (30s — how long a claim survives without a heartbeat, which is
the window a killed replica's jobs are picked up in), `maxAttempts` (3), `backoff` (30s doubling to 15 minutes),
`pollMs`, `schedulePollMs`, and `produce` — set it `false` on a pod that should consume without sweeping, or set
`workers: 0` on one that should sweep without consuming.

`workers` never widens the run guards: `concurrency.perSpace` still caps one space's runs per replica, and a job
over that ceiling goes back to the queue rather than failing, with its attempt refunded.

**The queue is a seam, and it has one rule the adapter cannot be written without: every instant comes from the
store.** `now()` is the cluster's clock, and every comparison the queue makes internally — is this schedule due,
has this lease lapsed, may this retry be claimed — is made against it, never against the caller's. That is why
`settle` takes a `delayMs` and not a deadline, and `claim` a `leaseMs` and not a `leaseUntil`: durations survive a
cluster spread across time zones and machines whose clocks drift; absolute instants minted by a caller do not.
`enqueue` must be idempotent by id and answer whether it created the job — that alone is what makes a fire happen
exactly once with several replicas producing — and `claim` must be atomic and must also reclaim jobs whose lease
has lapsed. `cancelPending({ spaceId, key, olderThan? })` is what a `later` job with a `key` stands on: it drops the
space's jobs waiting under that key and answers how many — with `olderThan`, only those enqueued before that job (earlier,
or the same instant with a smaller id), so of two set at once the newer is left on every replica — and never a running
one, which is usually the run that set the next. `cancelWaiting({ spaceIds, status?, kind?, name? })` is an
operator's: every job of those spaces that has not started — `pending` or `paused`, or one of the two, of one kind or one
name — is `cancelled` in one statement, and it answers how many and which of them were jobs of the functions, whose
watchers `createJobControl` then tells. A queue a schedule filled with runs set aside is emptied with it; what runs is
left to `cancel`, a job at a time. `resumeWaiting({ spaceIds, kind?, name? })` is its other half, once what set them
aside is fixed: every `paused` job of those spaces narrowed the same way goes back to the queue as `resume` sends one. `listJobGroups` reads the queue as a person scans it: the jobs `listJobs` would list,
one group per space, work and status — its latest job, how many it holds, the earliest and latest due — paged and
counted by groups, so a schedule with a thousand runs set aside is one row that says a thousand, and exactly what
`cancelWaiting` narrowed to it drops.

Schedules are rows derived from the action documents. Call `reconcile(spaceId)` whenever a space's actions change
— the deployment is the only thing that knows when that is — and the periodic pass over `listScheduledSpaces`
catches whatever a missed call left behind.

**If the replicas already share Mongo or MySQL, the adapters are written.** The package keeps no data of its own and
opens no connection: these take the database the deployment already has, create what their queries need (indexes,
or three tables) on first use, and pass the same contract tests as the in-process queue.

```ts
import { createMongoJobQueue, createMongoKv } from '@plitzi/sdk-actions/mongo'; // `mongodb`, your client
import { createMysqlJobQueue, createMysqlKv } from '@plitzi/sdk-actions/mysql'; // `mysql2`, your pool

const db = mongoClient.db('app');
createPlatform({ adapters, action: { kv: createMongoKv({ db }), jobs: { queue: createMongoJobQueue({ db }) } } });
```

On MySQL a key is bytes (`VARBINARY`) — `Board` and `board` are two keys, as they are in Redis — and a value is a
`MEDIUMTEXT`, so one past 64 KB is kept whole, and a job carries the `job_key` a run set for later is replaced by.
Its tables keep a version (`action_schema_version`): the queue brings them to its build's as it opens, so an upgrade
is a restart — tables an earlier release made, `@plitzi/sdk-server`'s 0.38 and 0.39 among them, included. With
`createTables: false`, your own migrations apply `mysqlJobSchemaStatements(tablePrefix, version)`, the steps since that
version, and the queue refuses tables behind its build, naming the version to apply from. Either way it says where they
stand at the server's `/health` (`schemas`, `sdk-actions-jobs`), which `plitzi upgrade` and `plitzi doctor` read
against the release just installed.

Anything else — Postgres, Redis Streams, a managed queue — is the same seam written against that store: the
`JobQueue` contract (`@plitzi/sdk-actions/types`), keeping the rules above. The stock queues' tests are what to hold one
to. [`09-schedules`](../../examples/self-hosting/09-schedules) runs the SQLite one with a page to watch two replicas
share it.

**Close the server on SIGTERM.** A deploy stops a replica with a signal, and a process that simply exits leaves every
running job to be retried by somebody else. `closeOnSignals(server, { afterClose })` (from `@plitzi/sdk-kernel/http`) calls
`server.close()` — which finishes the jobs this replica is running and leaves the waiting ones in the queue — and only
then lets the process exit. A deployment that already handles its own signals calls `server.close()` from there.

**Stop without cutting anything.** `shutdown: { announceMs, graceMs }` on `createServer`, `createWorker` and the
functions runner says how. For `announceMs` the server keeps serving while `/health` answers 503, so a load balancer takes
it out of rotation before its port closes; 0 by default, a few seconds behind one. Then what it is answering has
`graceMs` to finish (10 s by default). Make that at least your longest action's time limit, or a deploy cuts a run
halfway. While stopping, a runner answers new invocations `busy`, and the platform takes them to another runner. Give
the orchestrator a grace longer than the two together (a pod's `terminationGracePeriodSeconds`), and roll the runners
before the workers and the workers before the page servers: a callee accepts the protocol versions before its own,
never after.

### The `kv` store

**`kv` is working state, not a database.** Counters, claims, a run's progress, a short-lived value: what a deployment
may lose whole — a Redis restarted empty, a key evicted — with nothing breaking when it does. A space's records
(bookings, orders, what a person saved) go to a database the space reaches — a connector, `db.query` — never to `kv`
alone. A demo or an example keeps its records there to need nothing else; a real space does not.

`kv` falls back to an in-process Map, which is honest for one replica and a rate limit that multiplies by however
many you run. **Four things need it to be shared**, and each of them degrades silently without it: single-flight
(the same double click on two replicas runs twice), cancellation (a `DELETE` never reaches the replica holding the
run), replay (a redelivery runs the work again), and the webhook rate limit. A cluster passes an **adapter** over
whatever it already runs — Redis, Memcached, a table:

**Kept across a restart, with no database.** The in-process Map goes with the process: a saved layout, a counter, a
source's cached answer — and, in development, every save that restarts the server. Two stores need nothing installed:

```ts
import { createFileKv } from '@plitzi/sdk-actions';
import { createSqliteKv } from '@plitzi/sdk-actions/sqlite';

createPlatform({ adapters, action: { kv: createFileKv({ file: 'state/kv.json' }) } });   // one process, a readable file
createPlatform({ adapters, action: { kv: createSqliteKv({ file: 'state/kv.sqlite' }) } }); // every process on the file
```

`createFileKv` keeps the Map in one JSON file, written whole (through a temporary file) as soon as anything changes —
for ONE process, which reads the file when it starts and owns it after. `createSqliteKv` is a table in a SQLite file
over Node's own `node:sqlite` (Node 22.13+, which prints an `ExperimentalWarning` when it loads): every operation is
one atomic statement, so replicas on one machine, or a server started with `workers`, share it safely. A project
`plitzi create` writes starts with `createFileKv` in `state/kv.json`, and names another in `src/config/serverOptions.ts` —
then the server opens no file of its own for it. What it does keep — the `kv` in `kv.json` when the project names none,
the queue in `jobs.json` when it names no `action.jobs.queue` — is in `state/`, or in the folder `PLITZI_STATE_DIR`
names: the visual suite's own server keeps its own there (`tmp/visual/state`), and a store the project opens itself (a
SQLite database) follows that variable too, or the suite writes into the person's.

**A store that pauses is waited for.** A run's `kv` — and the key that keeps a call from running twice — asks a store
that does not answer again, for some five seconds in all: after 100 ms, 100, 200, 300, 500, 800, 1300 and 2100, or as
soon as the store says it is back (the adapter's optional `back`, `redis.back` for a `redis`). Then the step fails with
the store's own error, and for the next minute at once: an outage costs one wait, not one per command. `increment` and
`swap` are asked again only when they never reached the store (`ECONNREFUSED`), since doing them twice is not doing them
once.

The keys an adapter receives are the server's — prefixed per space (`kv:action:<spaceId>:…`) — and are not a
contract: an adapter stores them as it gets them, and keeps them all.

On Redis there is nothing to write: the deployment's `redis` keeps it under `<prefix>kv:`, with the rest several
replicas share (`apps/server/README.md` § Several replicas). On its own, over any client that speaks the commands
(ioredis does):

```ts
import { createRedisKv } from '@plitzi/sdk-actions';

createPlatform({ adapters, redis: { client: () => redis, prefix: 'myapp:' } });
createPlatform({ adapters, action: { kv: createRedisKv(redis, { prefix: 'myapp:' }) } });
```

Anything else is five operations:

```ts
const kv: ActionKvAdapter = {
  get, set, delete,
  // Adds atomically; the counter it creates — or a live one holding no lifetime — takes `ttlSeconds` in that step.
  increment: (key, amount, ttlSeconds) => …,
  // Writes `next` only if the key holds `expected` — or, with `expected` undefined, only if it holds nothing.
  swap: (key, expected, next, ttlSeconds) => …
};
```

`createMemoryKv` (in-process), `createFileKv`, `createSqliteKv`, `createRedisKv` and the MySQL and Mongo adapters
implement all five, and are held to one contract in `sdk-server`'s own tests — racing writers included.

Five operations over strings. How a counter behaves is the server's, the same for every deployment — the key
prefixing and the JSON round trip. The one rule a store keeps is the one a rate limit lives or dies by: a window's
lifetime is set once, by the increment that creates the counter, and never extended. Refreshed on every hit, a
one-minute window never closes while traffic keeps arriving.

Two things your adapter does owe:

- **`increment` and `swap` must be atomic — a lifetime included.** They are what get-then-set cannot be: a rate limit
  counts with `increment`, and single-flight, `setIf` and every list write stand on `swap`. Each writes its key's
  lifetime in the same step as its value, never in a call after it: an increment and an expire in two steps left the
  counter for good when the store failed the second (a Redis timing out between them did). On Redis each is a script
  (`createRedisKv` has both); on SQL, one upsert — `UPDATE … WHERE v = ?` and an insert that ignores a key already
  there for `swap` — comparing bytes, not a collation that ignores case.
- **Throw when the store is unreachable.** Nothing above catches, deliberately: this is not a cache, and a miss
  here means the rate limit did not count and the idempotency key was not seen.

### Signing

`signingSecret` (on the actions' config — `createPlatform({ action: { signingSecret } })`) is what a space's functions
sign with: `ctx.sign` and `ctx.verify`. At least `MIN_SIGNING_SECRET_LENGTH` (32, from `@plitzi/sdk-actions`)
characters — the server does not start with a shorter one — and the **same on every replica**, since a key one of
them signed is verified by whichever the next request reaches. Each space and environment signs with a key derived
from it, so the secret itself signs nothing and no space can vouch for another. Without it a space's `ctx.sign` is
refused with the reason, rather than signing with a key each replica made up for itself.

### Email

`email.send` is shipped and offered by every server, because the mail account is the **space's**, not the
deployment's: a step names one of the space's credentials of provider `smtp`, and the message goes through that
server as its `fromEmail`. The builder offers the space's SMTP credentials to pick from; a credential holds `host`,
`port`, `security` (`starttls`, `tls` or `none`), `username`, `password`, `fromEmail` and `fromName`, and is judged by
`readSmtpCredential` from `@plitzi/sdk-shared/actions` — the same rule the credential form, the check and the task
apply.

The task owns what is the same everywhere: exactly one recipient, a one-line subject, plain text only, sizes that
fit a message. Who the mail comes from is the credential's, never a parameter a flow renders. A step with no
credential, or one naming a credential that is not a usable SMTP server, fails at `email.send` and says so — and the
check reports it before anybody runs the flow.

The server still opens the connection, from the deployment's addresses, so two things stay the deployment's:

```ts
createPlatform({ adapters, action: { email: { dailyLimitPerSpace: 200, allowPrivateHosts: false } } });
```

- **`dailyLimitPerSpace`** (default 200) — messages one space may send per UTC day, counted in `kv` before each
  send and never given back. A public action can be made to send to any address a visitor types; the limit is what
  stops a space relaying mail. Counted in the shared store, so a cluster needs a shared `kv` for it to hold.
- **`allowPrivateHosts`** (default off) — whether a credential may name `localhost` or a host that resolves to a
  private network. A credential is typed by a customer and the connection starts inside your network, so a hosted
  server keeps it off. Turn it on for a development mail catcher such as [Mailpit](https://mailpit.axllent.org), or a
  self-hosted relay beside the server.
- **`transport`** (optional) — how a message leaves, when that is yours to decide. Without it the server opens an
  SMTP connection to the credential's host itself. With it, your function receives `{ spaceId, smtp, message, signal }`
  and owns the connection — a relay pool, a provider's API, a capture in tests — and with it the network rule, so
  `allowPrivateHosts` is not consulted. The step's checks, the credential being judged and the daily limit stay the
  server's; throwing fails the step with that message:

  ```ts
  const transport: ActionEmailTransport = async ({ smtp, message }) => {
    await ses.send({ from: smtp.fromEmail, to: message.to, subject: message.subject, text: message.text });
  };

  createPlatform({ adapters, action: { email: { transport } } });
  ```

Where the SMTP credentials come from is the other half a self-hosted deployment owns: `adapters.space.credential` reads
them (`kind: 'smtp'`) from whatever store it keeps secrets in, so its spaces send through its own servers without Plitzi in the path.

### The database driver

A `db.query` step runs through a driver you register, which is three fields:

```ts
const mysql: ActionDbDriver = {
  engine: 'mysql',
  query: async (dsn, sql, params, signal) => { /* your client, your pool */ }
};

createPlatform({ adapters, action: { dbDrivers: [mysql] } });
```

Four things are worth copying from a working one, because each fails in a way that does not point at itself:

- **Parse the DSN.** Both `mysql2` and `mariadb` take *either* a URI string *or* an options object — passing a
  `uri` field alongside options is silently ignored, and the pool then connects to the driver's own defaults.
- **Refuse stacked statements** (`multipleStatements: false`). One `;` inside a bound value and the second
  statement runs.
- **Dates, decimals and BIGINT in shapes JSON can carry.** A flow serializes what it gets, and JSON has no BigInt:
  the first `SELECT COUNT(*)` otherwise dies far from the step that ran it.
- **Let the abort destroy the connection**, not merely stop waiting on it. A query left running on the far side
  keeps its locks after the run is gone. (A per-query `timeout` is not the answer: `mariadb`'s works only against
  a MariaDB server and refuses every statement against MySQL.)
