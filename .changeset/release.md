---
'@plitzi/cli': patch
---

## Server

- **`start:dev` says how the space authors in one place** (`@plitzi/sdk-server`): each save takes the place of the one
  before at the foot of the terminal, with its time and how many there have been, instead of printing every warning and
  suggestion again below. Warnings and refusals are said whole, suggestions by name; what your own code prints stays,
  above it. Out of a terminal — a file, a pipe, a container's log — nothing changes.

## Agents

- **An agent's call costs the server far less** (`@plitzi/sdk-mcp`, `@plitzi/sdk-authoring`): on a space of 1,900
  elements a write takes a quarter less work, and a search that lists matches less than a third of what it did. The
  answers are the same.
- **A save nobody else wrote beside is taken as it is** (`@plitzi/sdk-shared`, `joinSchema`): with nothing to join it
  to, the space is no longer walked again element by element.
- **A class or token named right after a line break is no longer called unused** (`@plitzi/sdk-authoring`): in custom
  CSS written over several lines, the name was read with the break's own letter stuck to it.
