# Functions: a space's own server code

When no server task does what a flow needs — parse a feed, call an API with its own shape, compute something — a
space can have its own: **functions**, TypeScript the platform builds and runs in a sandbox. A function's **tasks** are
steps like any other (`<namespace>.<action>` in an action's flow); its **routes** answer HTTP under `/fn/` on the
space's own host.

Running them is part of the paid plans (Lifetime included); on any plan they can be written and saved, and a run
answers why it did not start.

- [1. What you write](#1-what-you-write)
- [2. What a function can do: `ctx`](#2-what-a-function-can-do-ctx)
- [3. Where you write it](#3-where-you-write-it)
- [4. Trying it, and what ships](#4-trying-it-and-what-ships)
- [5. Routes under `/fn/`](#5-routes-under-fn)
- [6. Jobs: work longer than a request](#6-jobs-work-longer-than-a-request)
- [7. Limits](#7-limits)
- [8. Security: why one space cannot reach another](#8-security-why-one-space-cannot-reach-another)
- [9. For a deployment](#9-for-a-deployment)
- [10. What still needs a server of your own](#10-what-still-needs-a-server-of-your-own)
- [11. A plugin's server half](#11-a-plugins-server-half)

## 1. What you write

A space's functions are a handful of files under `functions/`. A file at the top of the folder exports a definition by
default — one `index.ts`, or one per domain (`tracks.ts`, `billing.ts`), merged into one: a task id, a route, a job or
an OAuth provider said in two files is refused naming both, `limits` is said in one, and `allow.hosts` is every file's
together. A top-level file that exports no definition, and anything in a subfolder (`lib/`), is code they import:

```ts
import { defineFunctions } from '@plitzi/sdk-runtime';
import { parseFeed } from './lib/feed';

export default defineFunctions({
  // The hosts ctx.fetch may reach. Anything else is refused before it leaves: 'api.example.com', '*.example.com'.
  allow: { hosts: ['earthquake.usgs.gov'] },
  tasks: [
    {
      namespace: 'seismic',
      action: 'feed',
      title: 'Earthquake Feed',
      description: 'The last day of earthquakes, strongest first.',
      params: { minMagnitude: { type: 'text', label: 'Minimum magnitude', defaultValue: '2.5', canBind: true } },
      run: async ({ minMagnitude }: { minMagnitude: string }, ctx) => {
        const response = await ctx.fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
        ctx.log('feed', response.status);

        return parseFeed(await response.json(), Number(minMagnitude));
      }
    }
  ],
  routes: {
    'GET /quakes/:id': async (request, ctx) => Response.json({ id: ctx.params.id })
  }
});
```

- **A task's `params` name how the builder edits each one** — `text`, `textarea`, `number`, `boolean`, `select`,
  `codemirror-json` for JSON — while an action's `input` names what the value is (`text`, `number`, `boolean`, `date`,
  `json`, `file`, `list` — several values, one per line in the builder, with `maxItems`). A JSON value is
  `codemirror-json` in a task's params and `json` in an action's input.
- **Files import each other by relative path**, and `@plitzi/sdk-runtime` — nothing else: no package, no
  Node built-in (`fs`, `process`, `Buffer`). Saving refuses anything else, with the file and line. A package the code
  needs — an iCal reader, a CSV parser — comes with it, as a function carries its dependencies: installed in the
  project, `plitzi functions add ical.js` bundles it into `src/functions/vendor/` (web APIs only; one that reaches Node
  is refused), imported as `./vendor/ical.js.js` and pushed with the rest, within the 1 MB the functions weigh built.
- **Web-standard only.** `Request`, `Response`, `Headers`, `URL`, `URLSearchParams`, `TextEncoder`/`TextDecoder`,
  `AbortController`/`AbortSignal`, `setTimeout`, `structuredClone`, `atob`/`btoa`, `crypto.randomUUID`,
  `crypto.getRandomValues` and `crypto.subtle` — digests, HMAC (what verifying a webhook needs) and PBKDF2
  (`deriveBits`, or `deriveKey` to an HMAC key: what keeping a password needs). A body is text or bytes: there are no
  streams, `Blob` or `FormData`. That is what lets the same bundle run on any runner (§9).
- **A derivation is the run's CPU.** The runner does PBKDF2 outside the isolate, so what it takes is added to the
  run's CPU time and counts against its limit and the plan's budget; one derivation is at most 1,000,000 iterations
  and 1024 bits. Pick the iterations that fit the budget on the machine the runner is on: the cost is linear in them,
  so time one call (`Date.now()` before and after) and scale.
- **A password hash is compared in constant time**: `crypto.subtle` has no `timingSafeEqual`, so XOR every byte and
  check the total is zero — or derive an HMAC key and let `crypto.subtle.verify` compare.
- **A task is a step.** `params` are drawn in the action editor the way any step's are — static ones only: a computed
  `type`, `when` or `options` is code, and the builder never runs a space's code. A namespace the platform uses (`kv`,
  `list`, `http`, `flow`, `realtime`, `email`, …) is refused.
- **A param says what it takes**, and a call outside it is refused with the reason before `run` — the page reads it as
  `{{ step.error }}`: `required: true` (empty, and no default), `maxLength` on a `text` or `textarea`
  (`title is longer than 80 characters`), `min`/`max` on a `number`. A number handed to a `text` param arrives as its
  text. `run` need not check them again.
- **The whole bundle is at most 1 MB** once built.

## 2. What a function can do: `ctx`

Everything a function does besides computing goes through `ctx` — the same object natively and in the sandbox.

| | |
|---|---|
| `ctx.kv` | The space's key/value store — working state, never its records ([§ The `kv` store](./server-actions.md#the-kv-store)): `get`, `set`, `delete`, `increment`, `swap` (compare-and-set), `change` (read, change and write back — again when somebody wrote first) and scored lists (`listPut`, `listRange`, `listRemove`, and `listSwap` / `listChange` — one entry, as `swap` / `change` do a key) — the same store the `kv.*` and `list.*` steps use |
| `ctx.rateLimit(bucket, { most, perSeconds, per, refuse })` | Counts one more and answers `{ allowed, count, remaining }` — per caller, or `per: 'everyone'`. The same count as `flow.rateLimit` on that bucket. With `refuse`, past the limit it refuses the call with those words instead; without, what to answer is the code's |
| `ctx.sign(value)`, `ctx.verify(value, signature)` | HMAC-SHA-256 with a key of the space's own that the platform keeps: a link, an invitation, a key handed to a page. The code never holds the key, and what one space or environment signed no other verifies |
| `ctx.fetch(url, init)` | To the hosts in `allow.hosts` only (`*.example.com` is every subdomain of it, not `example.com` itself), through the platform's outbound guard: private and cluster addresses are refused whatever you declare — on a server of your own, but its own origins it names (`outbound.privateOrigins`: a backend on its network). `init.signal` cuts the request short (`AbortSignal.timeout(12_000)`), as the run's end does |
| `ctx.publish`, `ctx.grant`, `ctx.revoke` | The space's realtime channels, as the server — see [Realtime channels](./realtime.md) |
| `ctx.presence(topic)` | Who is on a topic of a `presence: true` channel now — `{ count, members: [{ from, user?, since }] }` — every page connected to it, on whichever replica (the server keeps the count in the actions' `kv`, a member gone when its replica stops seeing it). A room's listeners, never what pages report |
| `ctx.visitors.get(username \| id)` | One of the space's people as another may read them: `{ id, username, name?, avatar? }`, never an email nor roles — and only someone who belongs to the space (on Plitzi its visitors and members; on a server of yours, its accounts; `adapters.users.visitors` says otherwise). `undefined` for anyone else |
| `ctx.jobs` | The space's jobs — work longer than a request, run on the server slice by slice: `start`, `get`, `pause`, `resume`, `cancel` — see [Jobs](#6-jobs-work-longer-than-a-request) |
| `ctx.oauth` | OAuth 2.0 on behalf of a visitor (or the space) through the connections it declared: `connect`, `status`, `fetch` with the token written in, `disconnect`, `callbackUrl` (the address to register); `token` only for a connection declaring `exposeToken`. Otherwise the code never holds a token — see [OAuth connections](#oauth-connections) |
| `ctx.data(file)` | One file of the space's data — a project's `src/data/<file>`, `ctx.data('products.json')` — parsed, as of the version the run belongs to; read-only. What a page must not carry is read here and answered only as far as it is shown. The platform's `getData` answers it, or a self-hosted server's `dataDir`. Functions never import it — a path out of `functions/`, or `@data/<file>`, is refused at build, naming `ctx.data` — but type what it holds with `typeof import('@data/products.json')`: the project's tsconfig and the builder's editor map `@data/` to the data |
| `ctx.user` | Who asked — `id`, `username`, `email`, `verified`, `roles`, `permissions` — never their session |
| `ctx.callerId` | `user:<id>` or `ip:<address>`: what a limit per person keys on |
| `ctx.log(...)` | A line on the step that ran it: shown by Try, and in the run history |
| `ctx.emit(chunk)` | Progress for a caller that asked for a stream |
| `ctx.signal` | Aborted when the run is — cancelled, or out of time |

**Changing a value two people may change at once** is `ctx.kv.change`: it reads, hands the value to your function, and
writes back what it answers only if nobody wrote in between — otherwise it reads again and asks again. Answer
`undefined` to write nothing; the lifetime may be worked out from what is written:

```ts
const board = await ctx.kv.change(`board:${id}`, current => ({ ...asBoard(current), title }), next => ttlOf(next));
```

The function may run more than once, so it only computes: anything it must do once goes after.

One entry of a list is changed the same way — a vote that re-scores a queued track, `undefined` when it already left:

```ts
await ctx.kv.listChange('queue', trackId, entry => (entry ? { score: entry.score + 1, value: entry.value } : undefined));
```

`listSwap(list, id, expected, next)` writes `next` only while the entry is still `expected` (`null` takes it out), and
answers whether it did.

**Refusing is `ActionRefusal`**, from `@plitzi/sdk-runtime`: throw it with a reason written for whoever
asked, and the page reads it as the step's error (`{{ step.error }}`) — a route answers it with a `400` and
`{ "error": … }`. Anything else a function throws stays in the run's record and the caller only learns that it failed:
an error can carry a query, a URL or a credential's name, and a page is read by anybody. A refusal may carry a `code`
(`new ActionRefusal(reason, { code: 'board-full' })`) for code that catches it to tell it apart by: the reason is
written for a person and may change. The platform's own refusals carry one too — `ctx.oauth`'s
`oauth-not-connected` — and reach the code as refusals, in the sandbox and in a runtime alike.

```ts
import { ActionRefusal, defineFunctions } from '@plitzi/sdk-runtime';

if (!isBoardId(id)) {
  throw new ActionRefusal(`"${id}" is not a board`);
}

// The same refusal, from a rate limit told what to say
await ctx.rateLimit(`open:${id}`, { most: 10, perSeconds: 300, refuse: 'Too many tries — wait a few minutes' });
```

`ctx.kv.change` refuses the same way when others kept winning the value: `Many people are changing this at once`.

**Secrets are named, never read.** A function cannot see a credential's value. It says where its keys go —
`credential: { name, headers, query, form }`, each `{{ <key> }}` one of the credential's — and the platform writes them
in:

```ts
await ctx.fetch('https://api.stripe.com/v1/charges', {
  method: 'POST',
  body: 'amount=1000&currency=eur',
  credential: { name: 'stripe', headers: { authorization: 'Bearer {{ apiKey }}' } }
});
```

`query: { key: '{{ apiKey }}' }` adds a query parameter, `form: { password: '{{ password }}' }` a field to a form body
(`application/x-www-form-urlencoded`, beside the fields the code sent) — a sign-in that takes a password. Nothing else of
the request is a template: the URL, the headers and the body go out exactly as the code wrote them, because a visitor's
text is in them, and a review that read `{{ credential.token }}` must reach the host as it was typed — never with the
token in it. A name alone (`credential: 'stripe'`) is refused, saying how it is written now.

The value never enters the code, and it is redacted from every trace and log.

The global `fetch` refuses: the network is reached through `ctx.fetch`, which knows the hosts a space declared.

## 3. Where you write it

One source — the space's `functions/` files — and three editors of it. They never disagree silently: a save is
refused when the space's copy changed since the editor read it.

**In the builder** — **Server → Functions**, built around the code: the tasks, routes and files on the left, the editor
in the middle (TypeScript that knows `ctx`: completion, hover, errors as you type), the selected task or job on the right.

- The list follows `defineFunctions` **as it is typed**, imported tasks included; a task written and not saved says so.
  Clicking a task or route opens its file at its line, and moving the cursor into a task selects it.
- **+** asks for a namespace, action and title and writes the task into `defineFunctions`, with a `run` to start from.
- A slider sets a task's CPU per run, 100 ms to 1 s (`limits: { cpuMs }` written into the task; **Use default** takes it
  out). `DEFAULT_FUNCTION_ASKED_LIMITS` in `@plitzi/sdk-shared/actions` is the default both the panel and the server use.
- **Test** fills a task's params the way its step does; with unsaved changes it reads **Save & run**.
- **Jobs** are listed beside the tasks and routes, with how long each may run. Selecting one shows how it is started,
  who may watch it, and the space's runs of it — live while one moves, its progress and step as its code reported
  them, with **Pause**, **Resume**, **Cancel** and **Run again**, as the dashboard's Queue has them.
- The header says Saved, Unsaved (in how many files) or how many problems the last save found. **Save** (⌘S) builds and
  checks on the platform — a problem opens its file at its line — and **Discard** puts every file back to what was last
  saved.

A space with none starts from one file and one task already written. In an action's step picker the space's functions
are listed under **Functions** and the server halves of its plugins under **Plugins**, apart from the platform's
**Tasks** (the catalog's `origin`: `space`, `plugin` or `deployment`).

**In a project**, with the CLI:

```bash
plitzi space pull functions        # the space's files into src/functions/ — refused if it would overwrite what is not pushed
plitzi space push functions        # src/functions/ as the space's draft — refused if the space moved on since the pull
plitzi functions try seismic.feed --params '{"minMagnitude":"4"}'
plitzi functions dev seismic.feed --params '{}' --watch   # on this machine, as the platform runs it
```

`src/functions/` is a working copy: `.plitzi/functions.json` keeps what was pulled, so a pull knows what it would
overwrite. `dev` runs the files with the project's own `@plitzi/sdk-actions` and `@plitzi/sdk-runtime` (install `isolated-vm`
beside them) — the same build, checks, isolates and limits as the platform; nothing reaches the space. Credentials for `dev`
come from `PLITZI_CREDENTIALS`, a JSON object of credential id → its keys — the same variable a project's own server
(`serveProject`) reads in production, so a self-hosted space's code names its secrets the same way.

**A project's own server** (`npm start`) runs them natively, held to nothing — so it says, once per task and limit, an
invocation that spends more than a sandbox would let it (calls to `ctx`, CPU, time, the bytes it answers), with the
refusal it would meet hosted. `plitzi doctor`, for a project of a space on a platform, says what its plan gives one run
there against what `src/config/serverOptions.ts` asks of the project's server — `rsc.elementTimeoutMs`,
`action.limits`, `functions.limits` — and that `dev` lacks `isolated-vm`, never installed unasked: a native module to
build.

**By an agent**, over MCP: the `upsertFunctionFile` / `deleteFunctionFile` operations of `plitzi_apply`, the
`plitzi://functions/{env}` resources, and `plitzi_try_function`. The same build, checks and history as a person's —
see [AI agents](./mcp.md).

Every save is in the space's [change history](./history.md), file by file, with who made it.

**Where they are kept**: in a **private bucket** of the space's own CDN, like its [runtime](./runtimes.md)'s code — the
source and what was built from it, named by what they hold, so a publish copies a name and not the files. A CDN is your
storage account (S3 or R2), which you run and pay for, and holds as many buckets as you give it, each public or private.
Server code never goes in a public one: in the builder's **Assets → Files**, add a bucket to a CDN with its visibility set to
**Private** (a bucket with no public access, read by the platform with the CDN's credential); until then a save is
refused, saying so. With several, the oldest private bucket is used. Resources lists the files under **Server code**
with the versions that run each, and what none runs any more can be removed from there. A bucket that keeps code a
version runs cannot be made public, pointed at another bucket or removed.

**A space made from a template** does not get the template's functions copied — it has no private bucket yet. The
Functions panel (**Server → Functions**) offers them instead: once the space has a private bucket, **Install the template's functions** saves the
template's source as the space's own, built and checked like any save.

## 4. Trying it, and what ships

**Try** runs one task of the saved draft, in the sandbox, as you: the value, what it logged, how long it took, why it
failed. It is a real run — its fetches and writes happen, it counts against the plan, it has the same limits.

The draft is what the builder, its preview and Try use. **Publishing the space freezes its functions with it**: the
live site runs what it was published with, never the draft, and rolling back is publishing an earlier revision.

## 5. Routes under `/fn/`

A route is a web-standard handler — `(request, ctx) => Response` — keyed by method and path:
`'GET /boards/:board'` answers `GET /fn/boards/kanban` with `ctx.params.board === 'kanban'`. Literal segments and
`:params`; methods `GET`, `POST`, `PUT`, `PATCH`, `DELETE`.

- **The visitor's credentials never reach it**: the `cookie` and `authorization` headers are removed. `ctx.user`
  is who the session says.
- **It sets no cookies**: `Set-Cookie` is dropped — the host's cookies are the platform's.
- An answer is `Cache-Control: no-store` unless the route says otherwise.
- A route that refuses (`ActionRefusal`, its own or one of the platform's it let through) answers `400 {"error":…}`
  with the reason. One that throws anything else answers `500 {"error":"This route failed"}`; one stopped by a limit
  `503`. That reason is in the server's log, not in the answer.
- `/fn` is never a page: a page (or folder) whose path falls under it is refused (`page-route-reserved`).

### OAuth connections

A space that calls an API on behalf of whoever it serves — their calendar, their music, their repositories — declares
each connection as data, by the name its code calls it. Any OAuth 2.0 provider: none is known to the platform by name.

```ts
export default defineFunctions({
  allow: { hosts: ['www.googleapis.com', 'api.spotify.com'] },
  oauth: {
    // An OpenID provider: its endpoints are read from <issuer>/.well-known/openid-configuration.
    calendar: {
      issuer: 'https://accounts.google.com',
      credential: 'google-app', // the space's credential with the app's clientId and clientSecret
      scopes: ['openid', 'https://www.googleapis.com/auth/calendar.readonly'],
      authorizeParams: { access_type: 'offline', prompt: 'consent' }
    },
    // One that publishes no metadata: its endpoints, written out.
    music: {
      authorizeUrl: 'https://accounts.spotify.com/authorize',
      tokenUrl: 'https://accounts.spotify.com/api/token',
      credential: 'spotify-app',
      scopes: ['user-read-playback-state'],
      clientAuth: 'basic'
    }
  },
  routes: {
    'GET /connect/calendar': async (request, ctx) => {
      const { url } = await ctx.oauth.connect('calendar', { returnTo: '/settings' });
      return Response.redirect(url, 302);
    },
    // Another account: what this one consent adds to the connection's authorizeParams.
    'GET /connect/calendar/another': async (request, ctx) => {
      const { url } = await ctx.oauth.connect('calendar', {
        returnTo: '/settings',
        authorizeParams: { prompt: 'select_account' }
      });
      return Response.redirect(url, 302);
    },
    'GET /agenda': async (request, ctx) =>
      ctx.oauth.fetch('calendar', 'https://www.googleapis.com/calendar/v3/users/me/calendarList')
  }
});
```

- **The flow** is the authorization code with PKCE. `connect` answers where to send the visitor, and remembers who
  asked for ten minutes. The provider sends them back to **`/fn/oauth/callback`** on the space's host, the one address
  to register with every provider. The platform exchanges the code there and sends the visitor to `returnTo` (a path of
  the space) with `?oauth=<connection>&oauth_result=connected`, or `&oauth_error=<what>`. `connect`'s
  `authorizeParams` adds to the connection's for that one consent (`prompt: 'select_account'`, a `login_hint`); one the
  platform writes (`state`, `redirect_uri`, `scope`, PKCE's) is refused, saying so.
- **Where they come back, self-hosted.** A server of one space reached on several addresses — a project's on
  `localhost`, its loopback and the network — fixes the one providers send visitors to: `functions.oauth.callbackOrigin`
  in `createServer`. The project's server (`serveProject`) sets it to `PUBLIC_URL` when that is HTTPS. Otherwise, while
  developing, to this machine's loopback, `127.0.0.1` — the one address every provider takes; never its address on the
  network, which the router may change and providers refuse (a private IP, a `.local` name), nor `localhost`
  (RFC 8252). In production it fixes none: the callback is on the address each visitor's request came on — the
  site's domain, read from `Host` and `X-Forwarded-Proto`, so a proxy in front must pass the visitor's `Host` and say it was
  HTTPS (Cloudflare, an AWS load balancer and Caddy do; nginx with `proxy_set_header Host $host` and
  `proxy_set_header X-Forwarded-Proto $scheme`; CloudFront only with an origin request policy that forwards `Host`) —
  or set `PUBLIC_URL`. It says which as it starts — `OAuth providers send visitors back to …` — and
  that is the address to register; a site on several domains registers each. `ctx.oauth.callbackUrl()` answers the same
  to the code, for a page that shows whoever sets up the app what to register: the address its `connect` hands the
  provider, never one worked out again. A sign-in another device starts while developing (a tablet on the Wi-Fi) needs
  a name of its own that providers accept: `functions: { oauth: { callbackOrigin } }` in `src/config/serverOptions.ts`,
  which wins over all of it. From the callback the visitor goes on to `returnTo` on the address they started from.
  The consent under way and the tokens live in the space's `kv`: with several replicas it is the shared one, or a
  callback that reaches another replica finds no consent to finish.
- **Whose:** a signed-in visitor's own by default (`user:<id>`). `{ owner: 'space' }` makes one the whole space shares,
  and any key of the code's own (`{ owner: 'profile:ana' }`) one per whom the code serves. With nobody signed in and no
  owner named, the call is refused, saying so.
- **The token is the platform's.** It is kept in the space's `kv`, sealed with a key of the space's own that no
  signature of `ctx.sign` reaches. `ctx.oauth.fetch` writes it into the request, renews it a minute before it lapses,
  and renews it once more on a 401. It goes only to `allow.hosts`, through the same outbound guard as `ctx.fetch`, and
  `init.signal` cuts it short as it does there. With nobody connected for that owner, `fetch` and `token` refuse with
  `code: 'oauth-not-connected'`; with nobody signed in and no owner named, `oauth-no-owner` — tell them apart by the
  code, never the sentence.
  `status` says whether there is a connection, its scopes and when it lapses, never the token.
- **An SDK in the page that asks for the token itself** (Spotify's Web Playback, Google's Picker) can't go through the
  server. Its connection declares `exposeToken: true`, and `ctx.oauth.token(name)` answers the access token
  (`{ token, type, expiresAt, scopes }`), renewed first when it is about to lapse, for a route of the code to hand the
  page. The refresh token never leaves. Whoever gets the access token holds it until it lapses, so answer it only to
  the connection's owner. A connection without `exposeToken` refuses `token`, saying so.
- **The app's secret** is a credential, as for `ctx.fetch` (`clientId`, `clientSecret`). The code names it, the
  platform resolves it, and a plugin's functions reach none of the space's connections.
- **Needs `signingSecret`** on the server: without a key to seal with, no token is kept, and the call says so.

## 6. Jobs: work longer than a request

A task step or a route lives as long as one invocation. Work that takes minutes — training a model, importing a
catalogue, a crawl — is a **job**, declared beside them and run on the server in the queue the schedules use: durable,
taken over when a server dies, retried, and shown in the Queue.

```ts
export default defineFunctions({
  jobs: {
    train: {
      // Who may watch it besides whoever started it — a channel's access. Absent: only whoever started it.
      watch: { mode: 'role', permissions: ['models.read'] },
      run: async (input, job, ctx) => {
        let state = job.state ?? { epoch: 0 };
        for (; state.epoch < input.epochs; state.epoch++) {
          if (job.signal.aborted) return; // paused, cancelled, out of time: what was saved is where it goes on
          await trainEpoch(state, ctx);
          await job.save(state);
          job.report((state.epoch + 1) / input.epochs, `epoch ${state.epoch + 1}`);
        }

        return { accuracy: state.accuracy };
      }
    }
  },
  routes: {
    'POST /train': async (request, ctx) => Response.json(await ctx.jobs.start('train', await request.json())),
    'POST /train/:id/pause': async (request, ctx) => Response.json({ paused: await ctx.jobs.pause(ctx.params.id) })
  }
});
```

- **A job runs in slices.** A slice ends when `run` returns (the job is done), throws (an attempt failed: the next
  starts from the last save, with the queue's backoff), or is asked to stop. `job.save(state)` is the one checkpoint:
  every slice after the first starts with `job.state` set to the last state saved. Nothing else survives a slice.
- **Asked to stop**, `job.signal` aborts and `job.stopping` says why: `pause`, `cancel`, `limit` (its time in one go is
  up) or `shutdown` (the server is going away). The code has 5 s to save and return before the slice is cut. Returning
  once asked to stop is stopping, not finishing: only a slice that returns on its own is the job's answer.
- **Its time in one go.** In the sandbox a slice runs at most its plan's slice time (5 min on Pro), then goes on in
  the next — **if it saved since it began**. A slice cut by its time that saved nothing is a failed attempt, so a job
  that never checkpoints cannot loop forever. In a runtime, or a self-hosted server's own code, a slice runs until the
  job's total time is up, held by its lease.
- **`ctx.jobs`**: `start(name, input, { key })` answers the job `pending`; with a `key`, at most one of it is under way
  — starting it again answers that one, and once it ended starts it over with the new input. `get(id)`,
  `pause(id)`, `resume(id)`, `cancel(id)` answer whether they changed anything. Who may call them is the code's to
  decide: they run in its routes and tasks, behind its own checks. A plugin's functions start none of the space's jobs.
- **`ctx.user`** in every slice is whoever started it, as they were then. **Its code** is the version it was started
  from: a publish meanwhile does not change what its slices run.
- **Watching it.** Every time it moves the platform says it on `$job:<id>`, a topic of its own that no space declares:
  `{ id, name, status, progress, step, result, error, createdAt, updatedAt }` — never its input or what it saved, and
  of a failure only its code's own refusal (`ActionRefusal`); anything else it threw reads `The job failed`, and stays
  in the Queue for an operator. Whoever started it may always watch it; anyone else as its `watch` says. In a page,
  `useJob(id)` (`@plitzi/plitzi-sdk`) holds it live; in the schema, a `channel` element with `topic: '$job:{{ id }}'`
  binds it as `<channel>.retained.job`. A page that joins late is handed the latest.
- **Status:** `pending` → `running` ⇄ `paused` → `succeeded` | `failed` | `cancelled`, and `dead` once its attempts
  are spent.

What a space's jobs may spend is the deployment's to say, per space — on Plitzi, its plan's:
`functions.jobs.limitsFor(spaceId)` answers `running` (at once, across `pool`: the spaces of one account), `waiting`,
`maxSeconds`, `sliceMs`, `sliceCpuMs`, `sliceCalls` and `stateBytes`; each unset one is `DEFAULT_FUNCTION_JOB_LIMITS`'
(10 at once, 1,000 waiting, 6 hours, slices of 5 minutes with 30 s of CPU and 10,000 calls, 1 MB kept). A job may ask
for less time with `maxSeconds`, never more.

Left out on purpose: **steps memoized by name** (`job.save` is the one checkpoint, explicit, and enough for a loop — a
job that wants steps keeps their results in its state); **waiting for an event inside a job** (a job that waits should
end, and be started again by what it waited for); and **jobs of a plugin's functions** (the space's are the space's).

## 7. Limits

Per invocation — a task step or a route request:

| | Default | |
|---|---|---|
| CPU | 100 ms | awaits not counted |
| Wall time | 10 s | and never past the run's own deadline |
| Memory | 32 MB (`small`) | kept whole for it while it runs |
| Answer | 1 MB | as JSON |
| Calls to `ctx` | 100 | `kv`, `fetch`, `publish`… |

Past one, the invocation stops and says which ("Stopped after 100 ms of CPU"). On top of them, an **account's
functions share a CPU budget per minute** (30 s by default): past it the next invocation is refused until the minute
turns, so one space's loop slows its own account and nobody else. Each deployment sets both (§9).

**Asking for more.** A task that needs more — it reshapes a big feed, it waits on a slow API, it parses a large
answer — says so with `limits`: CPU and time in milliseconds, memory by size; `defineFunctions({ limits })` asks it for
every task and route at once, and a task's own wins over it:

```ts
const feed: FunctionTask<{ window: string }> = {
  namespace: 'seismic',
  action: 'feed',
  // …
  limits: { cpuMs: 1000, wallMs: 20_000, size: 'medium' },
  run: ({ window }, ctx) => report(window, ctx.fetch)
};
```

Up to the server's ceiling — 2 s of CPU and 30 s of time unless it sets other ones — and the space's plan. Asking for
more than the server allows is a problem when the functions are saved, never quietly cut down; the builder shows each
task's time and size beside it.

**Sizes.** `small` is 32 MB, `medium` 128 MB, `large` 256 MB (`FUNCTION_SIZES`, `@plitzi/sdk-shared/functions`). A
space's plan says which its tasks may ask for: a size it leaves out is refused when the task runs, naming the plan, and
the builder shows it locked. Start small and go up when a run says it went over (`Went over its 32 MB of memory (a
small task)… { size: 'medium' }`): the runner keeps a task's memory for it whole while it runs, so a large task takes
the room of eight small ones, and waits longer for a runner with that much free. What a call answers counts as the
task's own memory the moment it arrives: a value read whole (`ctx.kv.get`, a `ctx.fetch` body) that the task has no
room for stops that run at its memory, as a line of its own code would have — never the runner it shares.

## 8. Security: why one space cannot reach another

- **Nothing is shared at run time.** Every invocation gets an isolate of its own, from a fresh heap; nothing it leaves
  is seen by the next, even of the same space.
- **Scope comes from the platform, never from the code.** The `kv` namespace, the channels and the credentials are
  chosen by the platform for the run; there is no argument a function can pass to reach another space's.
- **The runner holds nothing.** It is a process of its own with no database, no keys but the one the platform presents,
  and no network: every call a function makes goes back to the page server that invoked it.
- **Editing is a permission**: the same one as editing the space's actions (`spaceManage`), from a person or an agent's
  grant — and every version is in the history with its author.

## 9. For a deployment

Everything here is `@plitzi/sdk-server`'s, but for what runs the code: the runner and its isolates are
`@plitzi/sdk-runtime/runner`'s, which holds nothing of a run (docs/en/server-packages.md).

**A self-hosted server's own functions** are loaded natively — trusted code, in the process. `loadFunctions` builds a
folder of them (`src/functions/` in a project the CLI writes) the way the platform builds a space's (same files, same imports, same checks) and loads it:

```ts
import { loadFunctions } from '@plitzi/sdk-actions/functions';
import { createPlatform } from '@plitzi/sdk-server/platform';

const functions = await loadFunctions(path.join(PROJECT_ROOT, 'src/functions'));

createPlatform({ /* … */ functions: { native: functions } });
```

A server project made by `plitzi create` already does this, so the files `plitzi space pull functions` brings run there as
they run on the platform. A `defineFunctions({ … })` written in the server's own code goes in `native` the same way.
Their tasks join the catalog and their routes answer under `/fn/` on every space the server serves. This replaces
the old `action.tasks`: a deployment's own tasks and a space's are written the same way.

**The spaces' functions** need a runner — `functions.runner`, any `FunctionRunner`:

| From | |
|---|---|
| `startFunctionsRunnerService({ secret, port })` (`@plitzi/sdk-runtime/runner`) | The runner as a service of its own: V8 isolates (`isolated-vm`; the web APIs a bare isolate lacks come built in the package), one per invocation, behind a shared secret. Run it where it reaches nothing: its pod needs no network out |
| `createRemoteRunner({ url, secret })` (`@plitzi/sdk-actions/functions`) | The client to it of every process that runs a space's actions — the page server, and each worker (`createWorker({ functions: { runner } })`): one WebSocket per invocation, over which every call the code makes comes back and is answered by the replica holding the run — so replicas share nothing about it. `url` may be a function of the space, for runners of different sizes. A process without one refuses a run that uses the space's code, saying so |
| `createIsolateRunner()` (`@plitzi/sdk-runtime/runner`) | The isolates in the page server's own process — for tests, or a deployment whose process holds nothing a space must not reach |
| `createLocalFunctions({ runner })` (`@plitzi/sdk-actions/functions`) | What `plitzi functions dev` runs: build, check and try a source on this machine, over the isolates it is handed |
| `buildFunctions(source)` (`@plitzi/sdk-actions/functions`) | The build every runner runs first, alone — no isolate: a bundle, or `FunctionsBuildError` with each problem by file and line. What `plitzi doctor` checks a project's `src/functions/` with |

Wherever isolates run, Node must start with **`--no-node-snapshot`** (`NODE_OPTIONS=--no-node-snapshot`):
isolated-vm crashes beside Node's own startup snapshot, so the runner refuses to start without it and says so.
`plitzi functions dev` runs itself again with it. The page servers that only hand code to a remote runner need nothing.

A space's functions reach a run through `adapters.space.functions(spaceId, at)` — the bundle and what it declared
when it was saved, as of the revision the run belongs to. `actions.prepareFunctions(source)` is the one way to make
one: built, read by the runner and checked. `functions.limits` sets the per-invocation ceilings — what a task may ask
for in CPU and time, and the largest size (`DEFAULT_FUNCTION_CEILINGS` for each unset one: 2 s, 30 s, large), and what
every invocation gets of the rest; `limitsFor` answers a space's plan the same way;
`functions.admit` and `functions.onUsage` are how a deployment budgets a space's functions: `admit(spaceId)`
answers why one may not start — `{ limit: 'cpuBudget', message }` for a busy minute (429 at a route, a job waits),
`{ limit: 'quota', message }` for its plan's allowance for the period spent, a paywall (402, a job set aside) — and
`onUsage` is told what each spent, the memory it held among it. `admitRun(spaceId)` on the actions config is the same
paywall for runs: refused before any step (402 at `/_action`), a render never asked.

**What a runner keeps, and what it does not.** A function is stateless, like a Lambda: everything it needs comes in its
params and `ctx`, and what the next invocation needs goes to `ctx.kv` — working state the deployment may lose, never a
space's records ([Server actions § The `kv` store](./server-actions.md#the-kv-store)) — so any runner, any replica, can
run any invocation. What a runner keeps is only what makes the next start cheap:

- the web-API prelude as a V8 snapshot, made before the service listens — the first request does not pay for it;
- each bundle's compiled code, by size (`cacheBytes`, 32 MB), least recently used out. A run carries its bundle by
  reference (`FunctionsBundleRef`): the code crosses the wire, and is read from storage, only when the runner does not
  keep it.

**A runner takes an invocation only with room for it, and turns the rest away at once.** An isolate free (at most
`concurrency` at once) and memory for it — what it holds plus a quarter of what the invocation may grow to, under
`memoryShare` (85%) of its container's — or it answers `busy` and starts nothing. Memory, not a count, says how many it
runs: an invocation waiting on the network holds a few MB, so a runner with room runs many at once, as many isolates as
fit — each its own, as each Lambda invocation has its own sandbox.

**The platform places each invocation on a runner with room.** `createRemoteRunner` resolves the runner's name to every
runner behind it (a headless Service, a network alias), tries one at random, and takes what one turns away to the next
at once. Only while every runner is full does it wait — `waitForRunnerMs`, 10 s, while their autoscaler adds some — and
then the run is over capacity, never the code's error. An invocation's time starts once a runner takes it (`accepted`,
protocol 1.2): a burst never spends an invocation's wall time waiting for a runner. Past it the isolate is disposed, and
the client gives up `graceMs` after that (5 s) even if the runner never answers — the step fails with `wall`.

The runner is an adapter: the same bundle runs on another one — a Cloudflare Workers for Platforms dispatcher, or a
Lambda per bundle — that implements `describe` and `invoke` over the same messages.

## 10. What still needs a server of your own

Functions answer a step or a request and are done — or run a [job](#6-jobs-work-longer-than-a-request) that checkpoints
as it goes. What does not fit that is a [runtime](./runtimes.md) of the space's own — a process beside the platform, on
it — or a self-hosted `@plitzi/sdk-server`'s:

- anything that holds a connection or state across requests in memory — an agent session living on one replica, a game
  loop;
- native dependencies, a filesystem, or more CPU than a plan's limit;
- code a deployment wants on its own machines, for any reason — self-hosting stays first-class, and the same
  `defineFunctions` file loads natively there (§9).

## 11. A plugin's server half

A plugin can bring server code of its own — saving what its component arranged, asking an API on its behalf — so the
use case stays inside the plugin instead of leaking into every space that uses it as functions, actions and flows. It is
a `functions/` folder in the plugin's main element folder (`src/plugins/Board/functions/index.ts`), written exactly as a
space's functions are (§1): `plitzi plugin add board --server` starts one.

```ts
import { defineFunctions } from '@plitzi/sdk-runtime';

export default defineFunctions({
  routes: {
    'GET /layout': async (_request, ctx) => Response.json(await ctx.kv.get(`layout:${ctx.callerId}`)),
    'POST /layout': async (request, ctx) => {
      await ctx.kv.set(`layout:${ctx.callerId}`, await request.json());

      return new Response(null, { status: 204 });
    }
  }
});
```

- **Its routes answer under `/fn/plugins/<type>/`** — `GET /fn/plugins/board/layout` — and the component names them
  with `usePluginRoute('board')` (`@plitzi/plitzi-sdk`): no flow, no server action, nothing for the space to wire. The
  hook answers `undefined` where no server runs code (the builder's canvas, an embed), as a `runServerAction` step is
  inert there. `/fn/plugins/` is the plugins' alone: a space's or a deployment's route under it is refused.
- **Its tasks are steps named after it**, `board.<action>` — for a space that wants one in a server action. A task
  named after anything else is refused when it is saved or loaded.
- **It gets a plugin's `ctx`, narrower than a space's.** The space chose to use the plugin, not to hand it what it
  keeps: `ctx.kv` and `ctx.rateLimit` are the plugin's own corner of the space's store (`plugin:<type>:…`), what it
  signs with `ctx.sign` verifies only as its own — it cannot mint a value the space's code would accept — and it names
  none of the space's credentials and reaches none of its realtime channels or its data (`ctx.data` is refused: the
  data is what the space's pages must not carry, and the plugin's `fetch` could carry it anywhere). `ctx.fetch` reaches the hosts its own
  `allow.hosts` declares; `ctx.user`, the limits (§7) and the plan's budget are the space's, as for its own code.

**Where it runs.**

- **A project `plitzi create` writes** loads each plugin folder's `functions/` natively, beside its own `src/functions/`:
  `createPlatform({ functions: { native, plugins: { board: definition } } })`. While developing, a save to it is loaded
  again in place (`server.functions.setPlugin(type, definition)`) — the server is not restarted.
- **A packed plugin** carries its server half as source: `plitzi plugin pack` writes `functions.source.json`
  (`PLUGIN_FUNCTIONS_SOURCE`, `@plitzi/sdk-shared/actions`) beside the bundle and names it in the manifest (`functions`). Uploaded to a space, the platform builds and checks it as the
  plugin's and keeps it in the space's private bucket like the space's own functions — never on the public CDN with
  the rest of the plugin. An upload whose server half does not check out, or to a space with no private bucket, is
  refused with what to do. A server of one's own that runs a packed plugin loads it with `loadFunctionsSource`.
- **A deployment** hands the server halves of the plugins a space uses to a run through
  `adapters.space.pluginFunctions(spaceId, at)` — a `SpaceFunctions` per plugin type, run by the same runner as
  the space's own.
