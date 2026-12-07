---
'@plitzi/cli': patch
---

A server provider's action answer reused for its `cacheSeconds` is kept once for every replica, not once a process.

## Actions

- **The renders' reused answers are shared through the deployment's Redis** (`redis`, under `<prefix>render:`). A
  render trigger's `cacheSeconds` kept its answer per process: eight page servers computed an hour-long answer eight
  times, again after every restart — a GitHub star count spent the site's sixty unauthenticated calls an hour. A
  replica that never ran it now reads the one another kept, until that one's own end. Best-effort: Redis not answering
  is the answer computed where it was asked, as before. The in-flight join stays per process.
