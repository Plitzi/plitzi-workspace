---
'@plitzi/cli': patch
---

A function's call the platform refuses as it reads it fails that call, never the worker.

## Actions

- **A call refused as it is read no longer ends the worker.** A space's function whose call the platform refused before
  answering — a `ctx.fetch` with a `credential` written as a name alone, say — threw out of the remote runner's socket
  listener and took the worker down with it (an uncaught exception, the pod restarted). It is now that call's failure,
  which the function catches or the run reports.
