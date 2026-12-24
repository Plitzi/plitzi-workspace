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
- **An agent knows the plan does not hide tools from it** (`@plitzi/sdk-mcp`): every tool is there on every plan, and
  what the plan leaves out is refused in words that name it. The guide says so, and that Plitzi keeps a space's data and
  code itself: there is no bucket, CDN or credential to set up first.
- **JSON data written on one line is laid out** (`upsertDataFile`), so the next person can read it. A file already laid
  out is kept as it came.
- **A folder's own page is the one with an empty address in it** (`folder-index`, `@plitzi/sdk-authoring`): a page named
  as its folder answers at `/blog/blog`; the guide says how to write it and a suggestion names the page that is not.
- **A class or token named right after a line break is no longer called unused** (`@plitzi/sdk-authoring`): in custom
  CSS written over several lines, the name was read with the break's own letter stuck to it.

## Pages

- **A page's server data arrives when the visitor goes to it from another page, too** (`@plitzi/sdk-shared`,
  `@plitzi/sdk`): in a space that said nothing of `rsc` — any an agent or the builder made — a link from a page with no
  server data to one that has it asked for none, and an article opened from its list said it was not found until it was
  reloaded. Server data is on unless the space turns it off, in the browser as on the server.
- **A folder can have a page at its own address from the builder**: leave the address empty in New page once a folder is
  chosen, and `/insights` is that page. It was refused before.
- **A page whose address has a parameter says so in the Pages panel**, in its own icon: one page for every address
  like it, and pointing at it says what it reads from the address.

## Builder

- **Everything the server keeps of a space is live** (`@plitzi/plitzi-builder`, `SPACE_AREA_UPDATED` in
  `@plitzi/sdk-shared`): data, functions, actions, connectors, credentials, skills, runtime, files, storage and domains
  written by somebody else — a person, an agent, the CLI — show at once. They waited for the tab to be looked at again.
  What you have not saved stays yours, and it says who else saved.
- **Following somebody takes you where they write**: an agent that adds a data file opens it in Data, and its next
  change to a page brings you back to the canvas.
- **An agent is said to read while it reads and to edit once it writes.** Any call it made was announced as editing.
- **Data files have a Format button**, long file names are read whole, and the Server panel gives its lists more room.

## For servers of your own

- `connectors.save`, `connectors.delete`, `actions.save` and `actions.delete` of an `AuthoringAdapter` are handed who
  writes (`SSRWriteContext`) as their last argument, like data and functions (`@plitzi/sdk-kernel`).
