---
'@plitzi/cli': patch
'@plitzi/plitzi-builder': patch
'@plitzi/sdk-shared': patch
---

## Commands named as they are

- **The builder's Runtime and Functions tabs named commands that had moved**: they say `plitzi space push runtime` and
  `plitzi space pull functions` now, and so does the comment in the runtime `plitzi runtime add` writes.
- **Two messages sent people to something that does not exist.** A server too old for the platform is told to build with
  `plitzi-server build`, and work a branch cannot carry is told how to follow the draft:
  `plitzi space pull --environment main`.
- What the builder, the servers and the packages tell anyone to run is checked against the commands the CLI has.
