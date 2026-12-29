---
'@plitzi/cli': patch
---

## Server and functions

- **A run waits for a store that pauses, instead of failing at once.** When the store behind `kv` stopped answering for a
  moment — a Redis whose disk stalled two seconds — every step that read it in that moment failed. It is asked again
  now, after a tenth of a second and then further apart, for some five seconds in all; past them the step fails as
  before, and an outage costs one wait, not one per command. A counter's `increment` and a `swap` are asked again only
  when they never reached the store. A deployment that knows when its store is back says it (`redis.back`, or the
  adapter's `back`) and what waits goes on at once.
- **An attempt that is tried again is no longer counted as a failure.** A scheduled run that failed and went well a
  minute later counted as failed for good. Its record says `retried` now, its log line is a warning that says it is tried
  again, and the stats keep it apart: `retries` in `/_stats`, `plitzi_process_run_retries` in the metrics. Work whose
  last attempt fails counts once.
- **The worker counts the jobs of the space's functions it runs**, as it counts its actions and routes. Only the runner
  did, so a total over both counted every other function twice: a total of what failed leaves the runners out.
