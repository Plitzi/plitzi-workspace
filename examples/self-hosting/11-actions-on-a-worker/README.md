# Actions on a worker of their own

Pages on one server, their actions on another: a **worker** that serves no page. The page server renders, the worker
runs every `/_action` call and `/fn/` route, and the space's own code runs on a **runner** beside it. Each can be
restarted, scaled or moved to another machine without the others. Each part here is a process of its own, as it would
be on a machine of its own.

```bash
yarn start             # worker, page server and a gateway in front: one origin, http://127.0.0.1:4018/
yarn start:elsewhere   # the worker on an origin of its own, no gateway: the page on http://127.0.0.1:4019/
```

```
[runner] on ws://127.0.0.1:4021 — the space's own code, in isolates
[worker] on http://127.0.0.1:4020 — /_action and /fn, and nothing else
[pages] on http://127.0.0.1:4019/ — actions called at this origin
[gateway] the pages on http://127.0.0.1:4018/ — /_action, /fn sent to the worker
```

Open the page and press **Press**: the count comes from the worker. The `report` action says it in words, from a
function of the space (`src/functions`) that runs on the runner — what it reads of the kv, the worker answers:

```bash
curl -X POST http://127.0.0.1:4018/_action -H 'content-type: application/json' -d '{"actionId":"report","input":{}}'
# {"runId":"…","status":"completed","output":{"said":"Pressed 2 times"}}
```

Each part also starts alone (`yarn start:runner`, `start:worker`, `start:pages`, `start:gateway`), and `RUNNER_URL`,
`WORKER_URL`, `PAGES_URL` and `PUBLIC_URL` say where the others are when they run on other machines.

## What is in it

| File                             |                                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `src/pages.ts`                   | The page server: `createServer` with `engineOnWorker` — told where its pages call their actions, running none     |
| `src/worker.ts`                  | The worker: `createWorker`, with the actions' documents, the space's kv, its functions and the runner they run on |
| `src/runner.ts`                  | The runner: `startFunctionsRunnerService`, the space's code in isolates — no database, no key but its secret      |
| `src/functions/`                 | The space's own code, as any space writes it (`docs/en/functions.md`)                                             |
| `src/gateway.ts`                 | The one origin people see, sending `/_action` and `/fn` to the worker and the rest to the pages                   |
| `src/actions.ts`, `src/space.ts` | The page and its one action, documents like any space's                                                           |
| `src/main.ts`                    | All of them on this machine, each started once the one behind it listens                                          |

## Two ways to reach the worker

**One origin, routed by path** (`yarn start`) — the recommended way. A gateway — here thirty lines of Node; an ingress,
nginx or a load balancer in a real deployment — sends a space's `/_action` and `/fn` to the worker. The browser sees one
origin, so the visitor's session cookie and the cross-site check work as they do on one server.

**Another origin** (`yarn start:elsewhere`) — the worker at `https://actions.example.com`, say. The page server is told
`action.origin`, and its pages call there with the visitor's cookies. The worker is told the same, and which pages call
it (`action.pageOrigins`): it answers them with CORS and credentials, takes them as its own in the cross-site check, and
refuses every other site. It refuses to start with `origin` and no `pageOrigins`. What it needs of the deployment:

- the session readable there — a cookie scoped to a parent domain both share (`auth.cookie.domain: 'example.com'`);
- the space resolved from that host: its `space.resolve` sees `actions.example.com`, not the page's;
- a page's `/fn/` routes and realtime channels on its own origin still — only the actions move.

## Scaling it

The worker keeps nothing between requests: run as many as the load asks, behind whatever balances `/_action` and
`/fn`, sharing a Redis (`redis`), a job queue that outlives them and the runners. The runners scale apart, behind one
address every worker names. Every process that runs the space's actions is given the runner — without it, a run that
uses the space's code is refused, saying so. sdk-server's README, _Several workers and runners_, says it whole.

The guide is `@plitzi/sdk-server`'s README, _Actions apart from pages_, and
[`docs/en/server-actions.md`](../../../docs/en/server-actions.md).
