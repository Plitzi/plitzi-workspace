---
'@plitzi/cli': patch
---

The server's copy of a space's unavailable page goes with the space's pages.

## Server

- **The copy of an unavailable page is dropped with its space's pages.** The copy the server keeps of a host's
  unavailable page for when it cannot read the space (`platformDown`) was kept by host alone, for 30 days, whatever
  changed: the page edited, removed or its space deleted, the copy drawn before still stood in for it. It is kept with
  the space and environment it was drawn of, and `server.cache.invalidate` — and an API's `createCacheInvalidator` —
  drops it as it drops the pages: in every process, and in Redis once for every replica. The next page served draws it
  again where the space still has one. In Redis it is `{unavailable}:copy:<host>` now: the copies kept under
  `unavailable-copy:<host>` by 0.39.42 are read no more, and expire within 30 days.
- **`server.cache` is always there.** With `cache.ttlMs` and `rsc.cacheTtlMs` at 0 it was `null`; the copies of the
  unavailable pages are kept either way, so it is the one way to drop them. `server.cache?.` still works; it is never
  needed.
