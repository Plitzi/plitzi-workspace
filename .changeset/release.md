---
'@plitzi/cli': patch
---

A kept page is drawn again when the deployment would draw it otherwise, and a page with its providers' data is kept
seconds in every environment.

## Server

- **A kept page drawn with what no longer holds is drawn again.** The badge, the quota's notices and the analytics key
  a deployment's meter decides are drawn into the page, and change with no write to the space — a plan that removes the
  badge, a quota spent or reset, a key rotated. A kept page was served with the old ones until its TTL ran out; each
  hit now compares what the page was drawn with to what the meter says, and draws it again when they differ, counting
  the visit once. The shared page store's envelope is `v3` (it carries that), so a replica of the release before reads
  the new pages as none, and the other way round.
- **The pages are shared under the SDK they load.** A replica of the build before, still finishing a rollout, kept its
  pages where the new build read them: drawn for the old SDK, served with the new for a whole TTL.
- **`cache.draftDataTtlMs` is `cache.dataTtlMs`, for every environment, 15 s by default.** A published page drawn with
  its server providers' data was kept the cache's whole TTL — minutes of old data; it is kept these seconds now, as the
  draft's were. A page whose data is all deferred is the space alone, kept the whole TTL.

## Migrations

- `dataTtlOption`: renames `draftDataTtlMs` to `dataTtlMs` where a file imports `@plitzi/sdk-server`
  (`plitzi upgrade migrations`).
