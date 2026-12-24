---
'@plitzi/cli': patch
---

## Agents

- **A read says everything a write can set** (`@plitzi/sdk-mcp`): an element's `anchor`, `motion` and `quiet`, and a
  page's `folder`, `layout`, `layoutSlot`, `flag` and own classes. Their `stateVersion` moves with them, so a change made
  by somebody else is seen.
- **Part of a data file is changed without sending the rest** (`patchDataFile`): `set`, `append` and `remove` at a
  place named by fields, positions or an item's own fields — `["posts", { "slug": "a" }, "title"]`.
- **A plan's refusal is no longer said as a conflict**: saving data the plan does not keep answered `changed-since`,
  "read it again". It answers `not-allowed` and to tell the person; storage that did not answer, `unanswered` and to send
  it again. The primer lists `dataFiles` among what the plan leaves out, and `plitzi://data/{env}` says `writable: false`.
- **A look says the status the page answers with** (`plitzi_look`, `status`): a 404 looks like any page in a picture.
- **A call made under maintenance is answered in words**: that nothing was read or saved, and when to send it again —
  a client showed "Service Unavailable", which says neither.
- **A data or function file that is not there is said to be missing**, rather than an address of no known shape.

## Authoring

- **A `notFound` that reads the answer in the wrong place is said** (`query-answer-path`, `path-not-in-data`): a `query`
  — a `/data/….json` file too — is under `source.data`, so `{{ source.title is empty }}` made every address a 404. The
  same for a `visible` or a binding whose template reads its `source`. The documentation shows both shapes.

## Pages

- **A page has one address for a search engine** (`canonical`, `og:url`): it also answers at `/<its id>`, and each of the
  two named itself. Both name the address its links and the sitemap give.
- **`== null` holds for a value nobody set**, as `is null` does: `{{ record.title == null }}` was false for a record that
  was not there. `!= null` is false for it.
