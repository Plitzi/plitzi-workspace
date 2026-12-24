---
'@plitzi/cli': patch
---

## Server

- **`start:dev` says how the space authors in one place** (`@plitzi/sdk-server`): each save takes the place of the one
  before at the foot of the terminal, with its time and how many there have been, instead of printing every warning and
  suggestion again below. Warnings and refusals are said whole, suggestions by name; what your own code prints stays,
  above it. Out of a terminal — a file, a pipe, a container's log — nothing changes.
