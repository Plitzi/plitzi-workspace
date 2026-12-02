---
'@plitzi/cli': patch
---

A large space is linted as fast as before 0.39.26.

## Authoring

- **Linting a large space is fast again.** 0.39.26 walked every element of the document once for each element linted
  (the server providers each reads, for `deferred-awaited`): the platform's website, thousands of elements, took five
  seconds where it had taken 155 ms — in the builder's Space Issues, the MCP and the publish gate alike. Walked once
  per lint again.
