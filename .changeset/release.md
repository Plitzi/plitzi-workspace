---
'@plitzi/cli': patch
---

A server provider's action answer reused for its `cacheSeconds` is kept once for every replica, not once a process; a
page's deferred sections are asked for in one request.

## Actions

- **The renders' reused answers are shared through the deployment's Redis** (`redis`, under `<prefix>render:`). A
  render trigger's `cacheSeconds` kept its answer per process: eight page servers computed an hour-long answer eight
  times, again after every restart — a GitHub star count spent the site's sixty unauthenticated calls an hour. A
  replica that never ran it now reads the one another kept, until that one's own end. Best-effort: Redis not answering
  is the answer computed where it was asked, as before. The in-flight join stays per process.

## SDK

- **A page's deferred sections are asked for in one request.** Each deferred server element asked for its own answer
  as it mounted — four on Plitzi's home were four `/_rsc` requests for one answer, each running its action on whichever
  page server it reached. The elements asking in one turn now go out together (`ids=<a>,<b>`), each said to be
  refreshing from the moment it asked; a refresh of another kind, or a cancel, sends or drops what was queued first,
  so the newer question still wins.

