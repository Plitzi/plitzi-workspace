---
'@plitzi/cli': patch
---

## Builder

- **Stop** ends a test at once, also while a check is still looking for what it expects: it waited up to 3 s more, and
  the test then read "Fails". What it had not found yet is said as not run, and the test as stopped.

## Authoring

- `runE2eTest`'s `signal` stops an expectation still looking, not only the step after it.
