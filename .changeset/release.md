---
'@plitzi/cli': patch
---

## Builder

- **Tests**: a test says **Changed since** only once something it goes through changes — a page it went to, or what
  every page shares: the settings, the layouts, the components, the styles. A change on another page leaves it as it
  was, where any edit of the space had every test played again. How the tests went before the upgrade is forgotten once.

## Self-hosted server

- A space's `resolve` may answer a `version` (`{ environment, revision }`) beside its environment: the actions,
  connectors, functions and data of that version run in the environment the request is of, whose `kv`, tenants and jobs
  they write. It is how a version is tried before it is published; Plitzi plays a version's tests with it.
