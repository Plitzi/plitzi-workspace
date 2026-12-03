# Schedules and delayed jobs, self-hosted

Work that runs on a clock — every minute, at nine on weekdays in Madrid — and work that runs **later**: in five
seconds, after a backoff, on whichever replica is free. All of it over a durable queue this server keeps itself, in
one SQLite file, with nothing to install.

```bash
yarn start
yarn start:dev   # the same, reloading on save, while you edit it
# http://127.0.0.1:4016/
```

The page is the whole demo. **Queue the reminder** and a banner appears at the top of the page, amber, counting
down: *due in 5s… 3s… 0s*. When a worker runs the job the banner turns green — *It is time* — and says which
replica ran it; the job goes from *Waiting* to *Done* on the board and the reminder lands in the activity feed.

The three buttons under the form are the failures a queue exists for:

| Button | What you see |
|---|---|
| Flaky sync — refused twice, then works | Two failed attempts, each retried after a backoff; the third goes through |
| Doomed sync — refused every time | Three failed attempts, then *Gave up* — press **Run again** and it is back in the queue with its history kept |
| Slow export — 20 seconds of work | *Running* for twenty seconds. Press **Cancel** and it stops within a heartbeat |

Above them, the **Minute heartbeat** fires on every minute boundary, on its own.

## Two replicas

```bash
PORT=4017 yarn start   # in a second terminal
```

Same file, so it is a second replica rather than a second copy: the two share the jobs, the schedules and the run
guards' keys. The heartbeat still fires **once** a minute — whichever replica sweeps first writes the job, and the
other one's identical write is a no-op. The activity feed names the replica that did each thing.

Start a slow export and press `^C` in the terminal of the replica running it (the board says which one) — what a
deploy does to a replica it is replacing. The replica does not exit until the export is done, and keeps its claim on
it meanwhile, so the history reads `#1 succeeded on replica-4016`: finished once, where it started. Anything queued
while it winds down is left to the other replica. Start it again, and it is the updated replica joining.

Now start another and `kill -9` the replica running it (the board says which one). Its lease lapses after ten
seconds and the other replica takes the job over — the history reads `#1 lost on replica-4016 · #2 succeeded on
replica-4017`. The takeover waits for the dead replica's single-flight key to expire too (the run timeout, thirty
seconds here), which is what stops a replica that merely *stalled* from running the export alongside its
replacement.

Stop both for three minutes and start one again: the heartbeat runs **once**, and its schedule row says it missed
two. An outage is not replayed as a burst.

## What matters

**The queue is a seam, and this example fills it with a file.** `createSqliteJobQueue` (`@plitzi/sdk-actions/sqlite`)
keeps the jobs and the schedules in the same SQLite file as everything else, and every replica on the file claims
from it. The queue `@plitzi/sdk-server` keeps in memory by default is right for one process and silently wrong for
two. The rules that make a queue safe to share are written once, in the SDK, and every stock queue — memory, file,
SQLite, Mongo, MySQL — runs them to the letter:

| Rule | What it stops |
|---|---|
| `enqueue` is idempotent by id | The same fire written twice, by two replicas sweeping at once |
| `claim` is atomic, and it reaps | Two replicas taking one job; a dead replica's job waiting forever |
| `advanceSchedule` is compare-and-set | A schedule's next fire moved twice, so a minute is skipped or doubled |
| `cancelPending` keeps the newer of two | An older request undoing a newer one |

A deployment with a store of its own — Postgres, say — writes the `JobQueue` contract (`@plitzi/sdk-actions/types`)
against it, with the same rules; `SELECT … FOR UPDATE SKIP LOCKED` is that shape there. For Mongo and MySQL you do
not write it at all — see [On Mongo or MySQL](#on-mongo-or-mysql) below.

**So is `kv`, and it is not optional past one replica.** A worker takes a job's single-flight key before running
it, and with the default in-process Map each replica holds its own keys — so a stalled replica waking up would run
the job a second time. `createSqliteKv` (`@plitzi/sdk-actions/sqlite`) keeps them in the same file, in a table of its own.

**Three keys wire it**, in [`src/main.ts`](./src/main.ts):

```ts
adapters: { ...json, space: { ...json.space, ...space } },
action: { kv, jobs: { queue, spaces: [SPACE_ID], workers: 2 } }
```

`space.actions` is what turns scheduling on at all — without it there is no way to know what a space has
scheduled. `spaces` is the self-hosted shape: one space, named once. The rest of `jobs` is tuned so the demo moves
at the speed of somebody watching it; the defaults are the right ones in production.

**A stop finishes what it started.** [`src/main.ts`](./src/main.ts) ends by calling
`closeOnSignals(server, { afterClose: () => db.close() })`: on `^C` or a deploy's SIGTERM the server stops claiming,
finishes the jobs it is running — renewing their claims meanwhile — and only then exits. What is still waiting stays
in the file for the other replica.

**A schedule is a row, not a timer.** [`src/actions.ts`](./src/actions.ts) declares three `schedule` triggers — one
of them switched off, which keeps its row so the board can say so. At boot the server derives each one's next fire
and writes it down; from then on every replica reads that instant instead of asking its own clock. A cron with no
zone is evaluated in UTC, and everything the board prints is UTC too: replicas in different countries agree about
it and about nothing else.

**"In five seconds" is a job with a due time.** The page calls `remind-me`, whose one step, `example.enqueue`,
puts a job on the queue for the `reminder` action and answers at once. `reminder` has no `call` trigger — only a
`custom` one named `queue` — so a page cannot run it directly, and the enqueue step refuses any action that does
not declare that trigger. When the job comes due, a worker runs it through the same runner a page call goes
through, with every check that implies.

**A retry is not a new job.** The flaky sync counts its attempts in `kv`, keyed by its own job id, because the run
id changes with every attempt and the next attempt may run on the other replica. When a job gives up, its error
names the step that failed and what it said.

**The board is one server provider that refreshes itself.** `refreshSeconds: 2` on the `apiContainer` asks the
server for its slice again every two seconds — the same `queue-board` render action, run again. It pauses while the
tab is hidden and never stacks a refresh on one still in flight. The page has no endpoint of its own and no client
code; the operator's **Run again** and **Cancel** are two more actions.

> The operator actions are `access: 'public'` because this example has no sign-in. On a real site they are behind
> `{ mode: 'role', permissions: [...] }` — running a job again sends the email again.

## On Mongo or MySQL

This example keeps its queue in a SQLite file so it runs with nothing installed. A deployment that already runs Mongo
or MySQL uses the queue and the `kv` `@plitzi/sdk-actions` has for both, written against the same contract and tested
against the same rules. They use the connection you already have and keep nothing of their own — Mongo gets the
indexes its queries need, MySQL gets three tables on first use.

Only the two stores change in [`src/main.ts`](./src/main.ts); the actions, the tasks and the page stay as they are.

**Mongo** — add `mongodb` to the project:

```ts
import { MongoClient } from 'mongodb';
import { createMongoJobQueue, createMongoKv } from '@plitzi/sdk-actions/mongo';

const client = await new MongoClient(process.env.MONGO_URL ?? 'mongodb://127.0.0.1:27017').connect();
const db = client.db('app');

const queue = createMongoJobQueue({ db }); // collections action_jobs and action_schedules
const kv = createMongoKv({ db }); // collection action_kv

// …the same createPlatform({ adapters, action: { kv, jobs: { queue, … } } }) as today, then:
closeOnSignals(server, { afterClose: () => client.close() });
```

**MySQL** — add `mysql2` to the project:

```ts
import mysql from 'mysql2/promise';
import { createMysqlJobQueue, createMysqlKv } from '@plitzi/sdk-actions/mysql';

const pool = mysql.createPool(process.env.DATABASE_URL ?? 'mysql://user:password@127.0.0.1:3306/app');

const queue = createMysqlJobQueue({ pool }); // tables action_jobs, action_schedules and action_kv, made on first use
const kv = createMysqlKv({ pool });

closeOnSignals(server, { afterClose: () => pool.end() });
```

Running your own migrations? Pass `createTables: false` to both and apply `mysqlJobSchemaStatements()` yourself. A
`tablePrefix` keeps the three tables apart from yours.

Two things this example keeps that you would move too. The **activity feed** ([`src/store/activity.ts`](./src/store/activity.ts))
is the demo's own table, not part of the queue: on replicas that do not share a disk it belongs in your database as
well. And **every replica points at the same database** — that, not the helper, is what makes them share the jobs:
two replicas on two databases are two clusters, and the heartbeat fires once in each.

## The file

The queue lives in `.data/queue.db` (ignored by git). Delete it to start from nothing, or point `QUEUE_DB` somewhere
else. `REPLICA` overrides the name a process goes by; it defaults to `replica-<port>`. `LEASE_MS` (10 000) and
`RUN_TIMEOUT_MS` (30 000) are how long a claim lasts unrenewed and how long a run may take — shorter, a killed
replica's job moves over sooner.

## Next

The mechanism is documented in [`server-actions.md`](../../../docs/en/server-actions.md) — §6 for schedules, §13 for
the seams a self-hosted deployment owns.
