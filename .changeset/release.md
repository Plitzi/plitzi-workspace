---
'@plitzi/cli': patch
---

A project's server says which `@plitzi/sdk-server` it is when it starts.

## Server

- **A project's server starts with a banner that names its build.** `yarn start` said `pages on …` and nothing of
  which `@plitzi/sdk-server` was running — the first thing asked of a self-hosted server that misbehaves. It now prints
  the version, the space, where it is read from (`local` — the project's `src/space` — or `cloud`, with the environment,
  a pinned revision and another server when `.env` names them), the mode (development or production, and the
  environment a space in the project is served as), the local address and the network's — or how to open it to one — and how long it took to answer, coloured on a
  terminal that takes colour (`NO_COLOR` turns it off). `tmp/dev-server.json` is unchanged: it is what a tool reads.
