# Change history

Every save of a space's draft is recorded — its **schema**, its **style**, its **functions**, its **data** and the
**instructions** its agents read: who made it, from where, why when they said it, and exactly what it changed, entity by
entity, before and after. The builder shows it in **Activity**; an agent reads it over MCP. It exists for three jobs:
**reviewing** what changed (including everything an agent did), **debugging** what broke something, and **going back**.

What is recorded is never rewritten. Going back is a save like any other, with its own record ([§ 5](#5-going-back)), so
it is undone the same way.

---

## 1. What is recorded

One record per save that changed something, taken where every writer passes — the models of `plitzi-sdk-server` that save
each document — so nothing can write around it: the builder's mutations, an agent over MCP, a project's push, the
autofix, seeds and scripts.

A record holds:

| Field | Meaning |
|---|---|
| `seq` | Position in the space's timeline (per space and environment), and its address |
| `at` | When, in milliseconds |
| `document` | `schema`, `style`, `functions`, `data` or `instructions` (`ChangeDocument`) |
| `author` | The person it was made for (`userId`, and their name as it is now) — none for a seed or a script |
| `origin` | `builder`, `mcp` (an agent), `cli` (`plitzi space push`…), `autofix`, `api` (another client of the API) or `system` |
| `client` | The builder tab it came from, or the application an agent wrote through (`Claude`) |
| `batch` | Shared by everything one request saved: one builder request, one `plitzi_apply`, one autofix run |
| `reason` | Why, in one line of at most 200 characters, when its author said it (`plitzi … --reason`, an agent's `reason`) |
| `threadId` | The comment thread it was made to answer |
| `step` | `undo`, `redo` or `rollback`, when it is a step through the history and not a new edit |
| `entries` | Each entity changed: `{ kind, id, op, before?, after? }` |
| `summary` | What it did, one line per thing (`describeChange`), e.g. `Added text “hero” to page “test”` |

An entry is one whole **entity** — an element (pages and layouts are elements too, and so is everything inside a
component), a component's declaration (its props, slots and label), a page folder, a schema variable, a feature flag, one
of the space's tests, a setting (`settings.<key>`, `definition.<key>`, the page order `pages`), a class, a global style, an id style, a design
token (`<category>/<name>`), a font or a keyframes (by its name), and a file of the functions, the data or the
instructions (by its path). A selector is one entity across the display modes,
so "only on tablet" reads as one change to it. The field-level difference is derived when it is shown.

**Not recorded:** a document written for the first time (a new space has nothing behind it), a published revision
(it is a copy, never the draft), connectors and server actions. What was published and which action failed are in the
[activity](./activity.md), which reads other records beside this one. A save that changes nothing records nothing.
A change too large to store whole — a whole-schema replacement of a very large space — names what it touched and is
marked `truncated`.

## 2. Attribution

The save does not know who asked; the request does. Attribution travels in an `AsyncLocalStorage` context
(`services/history/context.ts`) that each writer opens around its work:

- **GraphQL** — `attributeChanges` (`services/history/attribution.ts`) around every request: the signed-in person as
  `builder`, a client with no person as `api`, the tab from `plitzi-instance-id`.
- **MCP** — `saveSchema`/`saveStyle` receive an `SSRWriteContext` (`userId`, `batch`, `client`) from `@plitzi/sdk-mcp`,
  one batch per tool call, recorded as `mcp` under the application the member connected (its agent grant's
  `client`, what it registered as).
- **Autofix** — `SpaceFixIssues` runs its fixes as `autofix`, for whoever asked.

A save with no context is recorded as `system` rather than dropped. Recording never fails a save: the save has already
happened, so a record that cannot be written is logged instead.

## 3. How long it is kept

Per plan: `historyRetentionDays` on the plan row — a week on Free, up to six months — and the longer of a space's own
plan and its workspace's. No plan keeps more than `ACTIVITY_RETENTION_MAX_DAYS` (180): a plan's `0` reads as it. Each
record is stamped with its own expiry from the plans the space has when it is recorded, and a TTL index drops it then: a
plan that changes moves what is recorded from then on and never rewrites what is stored.

Records live in Mongo, in `space_changes` (with `space_change_counters` handing out `seq`).

## 4. Reading it

**In the builder:** **Activity**, in the right rail, with what was published, what failed and who did what to a branch or
a review beside the changes. Newest first, with consecutive saves
by the same person from the same place folded into one row (one request, or saves less than a minute apart). A row says what it did one line per
thing, each with an icon for what was done (added, removed, moved, changed, reordered) — "Added text “hero” to page “test”", "Moved button “cta” from “header” to “footer”", "Changed content of heading
“title”", "Changed class “card” on tablet" — each said once, so ten keystrokes in one text are one line. A parent is not
listed as changed because a child was added to it, removed from it or moved: that is the add, the removal or the move.
Unfolded, a row lists each of its saves in a compact column — its number and time of day, its lines, and for an edit
each field before and after (an add, a removal or a move is already said by its line). A line about an element still in
the space is a link to it. Filters: who made
it, what kind of thing it was, **only the selected element** (that element's own history), and **since the
last version**. Every row carries its change number (`#50`, or `#48–50` for a row of several saves), and each
published version is drawn as a marker right above the last change it includes — "Version 4 · production · includes up to #50" —
so what sits below it shipped in that revision and what sits above did not. The marker is derived when the history is
read, from the revision's publish date (the last change recorded before it). A
version published before the history began says so.

**Over GraphQL:** `SpaceChanges(environment, before?, entityId?, origin?, userId?, since?, limit?)` answers a page
(`changes`, the `snapshots` to mark it with — each with `upToSeq`, the last change it includes — and `nextBefore` for
the next page). It needs `spaceView`.

**Over MCP:** `plitzi://changes/{env}` (the latest changes) and `plitzi://changes/{env}/{id}` (one entity's), so an
agent can review what it — or anyone — just did.

## 5. Going back

Three ways, each by what it takes back:

| | Takes back | Leaves |
|---|---|---|
| **Undo and redo**, in the builder | What this person did in this session, a gesture at a time | What everybody else did, on the same element too |
| **Restoring** an element, from the change that removed it | That element, as it was just before, with the ancestors that went with it if they are asked for | Everything else |
| **Rolling the draft back**, to right after a change or to a version | The schema and the style, everybody's changes since included, in one save | The functions and the data, and the answer says which of them changed since |

A rollback reads back at most 2,000 changes, and none past what the plan keeps: further back is a version's. Everybody
with the space open is told who did it (`SPACE_ROLLED_BACK`).

## 6. A change put on a document others go on changing

Two people edit one space, a branch falls behind its draft, an edit waits for the network: what is saved is never a whole
document over somebody else's work. The parts are in `@plitzi/sdk-shared/history` (the schema) and `@plitzi/sdk-style` (the
style), pure and shared by the builder and the server:

- **A step** does what a change did to the document as it is now, part by part: `stepSchema`, `stepStyle`. `schemaClashes`
  and `styleClashes` name the parts somebody else changed since; an undo that would take one is refused
  (`CHANGED_SINCE`), and a new edit of the very same part wins, being the last.
- **A join** makes one document of two that came from the same one — a branch and its draft: `joinSchema`, `joinStyle`,
  given the version both started from. What only one side changed stays; for what both did, `keep` says which. The tree
  it answers is always whole: no element without its parent, none inside itself.

**A GraphQL server of your own behind the builder** follows the same rules:

- `SpaceUpdateSchema` and `StyleUpdate` are sent `entries` in place of the whole document: read them with `readEntries`,
  which takes them whole or not at all, and save the step.
- `SpaceUpdateElement`, `SpaceUpdateElements` and `SpaceUpdatePage` are sent `before`, the element as its author had it:
  save only what differs from it.
- What somebody else came first to is refused with a code the builder answers by itself: `NAME_TAKEN` (it gives the new
  element another name), `GONE`, `NO_SUCH_PLACE` and `CHANGED_SINCE`.

## 7. Cost

The record is computed on every save, against the document as it was read: about 10 ms of diff and a few ms of copy on
a 5 000-element schema, a fraction of that on a typical space. Then one counter increment and one insert.

## 8. Deliberately left open

- **The grouping window.** One minute is a guess; the right value comes from watching real sessions.
- **Viewing the space as it was after a change.** Every entry carries its `before`, so the current document with the
  later changes undone is that state — which would let a preview or a screenshot step through changes as a visual
  bisect. Nothing is built for it; nothing recorded would have to change to build it.
