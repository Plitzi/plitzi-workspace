---
'@plitzi/cli': patch
---

A draft's page drawn with its server providers' data is kept for a few seconds, so a burst of visits renders it once.

## Server

- **`cache.draftDataTtlMs`** (5 000 by default) — a page of the draft (`main`) drawn with what its server providers
  answered is kept this long, where it was never kept: a free sub-domain serves the draft to the public, and under a
  load test of ~200 pages a second every visit was a whole render. It is still kept under the version every edit
  changes, so an edit is on the next visit at once; `0` keeps none, as before. Its RSC refresh is never kept.
- **The pages every replica shares are written in a new envelope** (`v2:`): a page kept for less than the cache's TTL
  says how long. A page an older replica wrote — or reads, mid-rollout — is a miss and is rendered again, never misread.
- **`TtlCache.set(key, value, storedAt, ttlMs)`** (`@plitzi/sdk-kernel/cache`) keeps one entry for less than the
  cache's TTL, with a stale window no longer than it.
