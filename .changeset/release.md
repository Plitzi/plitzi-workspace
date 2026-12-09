---
'@plitzi/cli': patch
---

`kv` is said to be working state, never a space's records; a Redis that goes prints no unhandled errors.

## Docs

- **`kv` is working state, not a database.** Counters, claims, a run's progress, a short-lived value: what a
  deployment may lose whole — a Redis restarted empty, a key evicted — with nothing breaking when it does. A space's
  records (bookings, orders, what a person saved) go to a database it reaches — a connector, `db.query` — never to `kv`
  alone. The docs said "anything that must outlive the call goes to `ctx.kv`"; `ActionKvAdapter`, the `kv` store's
  section of the server actions guide, the functions guide and the CLI skill's functions reference now say this.

## Server

- **The listening connection the server opens on a shared Redis listens to its own errors.** `redisSubscriberOf`
  duplicated the client with no `error` listener, so while Redis was gone `ioredis` printed "Unhandled error event" for
  every attempt to reconnect, on every role — and an emitter whose `error` nobody listens to can end the process. The
  outage is the client's own connection's to say, once; what listens on it reads `close`, `reconnecting` and `ready`.
