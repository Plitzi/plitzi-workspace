---
'@plitzi/cli': patch
---

A flow that changes kept state as the page loads keeps its change.

## Runtime

- **A key the page started with as it was kept is not put back over a change made as the page loaded.** With
  `keepState`, what was kept comes back after hydration, once auth has settled, and it won over every key it held —
  a painted one too, which the page had started with already. A flow that changed one as the page loaded (Plitzi's
  dashboard taking a space that answered 404 out of the recent ones) was undone a moment later, on a full load only:
  a link inside the app, restored long before, kept the change. A key the page started with as it was kept now keeps
  what it holds when the restore lands; a key the page started with otherwise, or did not start with, is restored as
  before.
