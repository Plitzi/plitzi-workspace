---
'@plitzi/cli': patch
---

A run's locks and claims are never seen empty.

## A file made exclusively appears with its bytes

- **Two checks of one copy no longer run at once.** `createExclusive` made a lock with `open('wx')` and wrote it after:
  for that moment the file was empty, and a contender that read it then could not tell a holder from none, took it for
  one gone, removed it and took the lock too — the very collision `oneCheckAtATime` is there to stop (a run's dev-2 broke
  its own check's server that way). It is written beside its name and linked into place: the first still wins, and
  nobody sees it empty. Every claim made that way — a task's owner, a file's lock, an identity, a message — is too.
- **A message's and a proposal's next number counts their files alone**, not a file another writer is making beside
  them.
