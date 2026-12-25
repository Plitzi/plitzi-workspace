---
'@plitzi/cli': patch
---

## Redirects

- **A link to an address that moved is no longer said to be broken**: `page-path-unknown` had it land on the 404 page
  while the space's redirect opened the page. Links still written to an old address are one suggestion,
  `link-to-moved-address`, naming each address, where it goes now and the links to change.

## MCP

- **`plitzi_apply` with `dryRun` refuses what the plan keeps none of** — data files and functions on a plan without
  storage —, naming the plan, as saving does. It answered that the file would be written.
- **`plitzi://data/{env}` answers `available: false`** where the plan keeps no data and the space has none left to read.
