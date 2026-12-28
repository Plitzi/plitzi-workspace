---
'@plitzi/cli': patch
---

## Server and functions

- **A functions runner no longer keeps for good an invocation whose code could not be read.** When the platform could not
  read a space's functions — its storage not answering — it hung up, and the runner went on waiting for the code: each one
  held an isolate and its memory until the runner restarted, and a runner with enough of them turned every run away. Now
  the invocation ends as the platform goes away, or as its run is aborted, and its room is free at once. Upgrade the
  runners (and the spaces' runtimes); nothing else changes.
