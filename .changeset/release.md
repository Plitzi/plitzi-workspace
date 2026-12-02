---
'@plitzi/cli': patch
---

What `revision: 0` means to a server's own adapters is written down.

## Server

- **A domain that follows its environment reads that environment's latest revision.** `SpaceRevision` now says it:
  `revision: 0` in a published environment — a deployment row's `null` revision — is that environment's latest, the one
  its page is drawn from, and an adapter resolves it before reading anything. A self-hosted adapter that read 0 as
  `main` ran the draft's actions, connectors, functions and data on the published page.
