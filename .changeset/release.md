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
- **A folder of records with no page at its own address is said** (`folder-index`): with `/insights/:slug` and nothing at
  `/insights`, a visitor who shortens the address of an article meets a 404.
- **"Not found" and "the data did not arrive" are told apart** (`failure-unsaid`): a page that says a server provider has
  nothing and never that it failed is suggested the missing words. The guide, the skill and the detail-page recipe say
  how, that server data is on by default, and to check a detail page by its link as well as by its address.
- **A field read in the wrong place of a data file is said** (`query-answer-path`): `apiContainer_article.title`, where the
  file's own fields are under `.data`. The page drew nothing there, and nothing said why.
- **Pages are held to the space's data where it is edited**: the builder's check and an agent's save read its files as
  `plitzi space` reads `src/data/`. A file that is not there (`data-file-missing`), a path it does not have
  (`path-not-in-data`) or a file asked for from the browser (`server-data-in-browser`) was said in a project alone.
- **A space whose server data is turned off can be fixed automatically** (`server-data-without-rsc`), from the builder's
  space check too.
- **An agent is no longer told its data file has no connector** (`@plitzi/sdk-mcp`): a server provider with a `query` or
  an `action` was warned that it resolves to no data.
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

- **The dev tools say which section was left without its data, and why.**

## Builder

- **An element that will not work says so when it is selected**, in plain words, with what to do about it: a provider set
  to run in the wrong place, one with nothing to ask, a field the data does not have. It was said in the space check alone.
- **The space check follows what is written outside the canvas**: by an agent, by somebody else, or in the Server panel.
  A data file created to answer a warning takes the warning away.
- **A provider's settings show a data file or an address read on the server** (`@plitzi/sdk-elements`), and let you
  choose one. It was shown as a connector still to be selected.
- **Changing where a provider asks leaves nothing of the old place behind**: a connector, an action or a "not found"
  rule kept on one the browser asks is a section that never fills.
- **The problems of data have plain words**, nineteen of them, where the check showed what it tells a developer.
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
