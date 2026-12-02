---
'@plitzi/cli': patch
---

An agent reading a provider keeps `defer: false`, and what `revision: 0` means to a server's own adapters is written down.

## Server

- **A domain that follows its environment reads that environment's latest revision.** `SpaceRevision` now says it:
  `revision: 0` in a published environment — a deployment row's `null` revision — is that environment's latest, the one
  its page is drawn from, and an adapter resolves it before reading anything. A self-hosted adapter that read 0 as
  `main` ran the draft's actions, connectors, functions and data on the published page.
- **`DEFAULT_DEFER_AFTER_MS`** (`@plitzi/sdk-shared/schema`) is the default of `rsc.deferAfterMs`, where the builder,
  the MCP and the CLI read the number they tell of.

## MCP

- **Reading an element says `defer: false`.** Only `true` was read back, so an agent that rewrote a provider the page
  always waits for dropped it — and the page went back to waiting at most 500 ms.

## Authoring

- **`defer: false` off the server is refused, as `defer: true` was** (`element-defer`): only a `runtime: 'server'`
  element is waited for by the page, so either way it says nothing there. The refusal names `false` too.
