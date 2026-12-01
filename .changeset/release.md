---
'@plitzi/cli': patch
---

The MySQL store no longer hangs when several open at once.

## Opening the account store never waits on its own pool

- **`createMysqlStore` migrates through the connection that holds its schema lock.** It held one connection for the
  lock and asked the pool for another to read the schema's version, so a pool of one connection hung on the first
  store, and as many stores opening at once as the pool had connections — one per environment of a space, say — all
  hung, each holding a connection and waiting for one none would give back. Nothing failed and nothing was said: the
  request that opened them simply never answered.
