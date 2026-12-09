---
'@plitzi/cli': patch
---

A page server given `redis` shares its pages through it, and a space's pages go on while its database is gone.

## Server

- **The pages are shared through `redis`, as reported.** A page server given `redis` and no `cache.store` of its own
  built the Redis page store, said so at boot ("shared by every replica (cache.store)") and never wrote a page to it:
  each process kept its own. Every replica now keeps and reads the pages there, so a new one — a scale-up, a restart —
  starts with them, and serves them though the space's database is gone.
- **A held space document is served while its version cannot be read.** Every request asks `space.version`; that
  store gone, a space failed every page it had already drawn. The document held in the process is answered instead,
  and the version asked again on the next request. With nothing held, the request fails as before.
