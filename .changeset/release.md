---
'@plitzi/cli': patch
---

`kv` is said to be working state, never a space's records.

## Docs

- **`kv` is working state, not a database.** Counters, claims, a run's progress, a short-lived value: what a
  deployment may lose whole — a Redis restarted empty, a key evicted — with nothing breaking when it does. A space's
  records (bookings, orders, what a person saved) go to a database it reaches — a connector, `db.query` — never to `kv`
  alone. The docs said "anything that must outlive the call goes to `ctx.kv`"; `ActionKvAdapter`, the `kv` store's
  section of the server actions guide, the functions guide and the CLI skill's functions reference now say this.
