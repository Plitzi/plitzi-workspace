---
'@plitzi/cli': patch
---

## MCP

- **A call that names a branch works on that branch.** The server worked on the draft whatever `environment` said:
  a write meant for `branch:<name>` was saved to the draft while every answer said it was saved. `plitzi_apply`,
  `plitzi_search`, `plitzi_read`, `plitzi_look` and the intents (`plitzi_set_attributes`, `plitzi_set_classes`,
  `plitzi_bind_attribute`, `plitzi_place_component`, `plitzi_add_page`) now take `environment` — `main` (the default)
  or `branch:<name>` — and read, write and preview there. A branch that is not open, or a published environment, is
  refused (`bad-value`, the open branches in `validValues`), never read as the draft; a write on a branch a review
  holds is refused, its dry run still answered. The primer lists the open branches (`branches`) and where it was read
  (`environment`); a URI of another environment says which one to name.
- **The primer says which server answers**: `server: { name, version }`, the same version the handshake carries.
- **A functions runner the platform could not reach is the platform's failure**: saving functions answers
  `unanswered` with "send the same batch again", never a problem of the code with an internal address in it.

- **`plitzi_look` opens the maintenance page**, and an unavailable page kept for a server away, where the page
  server keeps their copies (`/_plitzi/maintenance`, `/_plitzi/unavailable`): it drew the home, since neither has an
  address of its own. An unavailable page drawn only for a failed provider is refused, saying how to see it.
- **A page made in one op and given its slug in another of the same batch** is no longer told it has none.
- **A page taken out of its layout keeps no slot of it**: `upsertPage { layout: null }` (or another layout without a
  slot) clears `layoutContainer`, which named a container of a shell the page no longer renders in. A page detached
  before this keeps its stale `layoutSlot`: `upsertPage { ref, layoutContainer: null }` clears it.
- **The guide says the sketch `look`'s shapes**: `border` is `{ width, color }`, `radius` px, `shadow` as CSS writes it.

- **Converting a sketch page asks first**: `plitzi_sketches { convert }` answers `ask` — the page's slug, the layout
  that frames it and the sketch's top layers it may already draw (a header twice), where its unlinked links go — and
  `notLinked` names each link's page and the space's page of that title (`maybe`).

## Authoring

- **A converted field has its label**: the words drawn just above a sketch's input become its `formControl` `label`,
  not a text beside it no screen reader tied to it; written back the same way.
- **A sketch's font token converts as the space's variable**: `font: 'font-display'` was written
  `font-family: font-display`, which names no font; a token is `var(--font-display)`, a family its name.

## Server

- **`AuthoringAdapter` works on branches**: `schema`, `style`, `components` and `changes` take a `SpaceBranch`
  (`main`, a published environment or `branch:<name>`), and `branches(spaceId)` answers the open ones (`OpenBranch`).
  A deployment's own adapters typed with `Environment` widen their parameter; one without `branches` keeps agents on
  the draft and says so.
- **`prepareFunctions` says a runner that never read the code apart** (`{ ok: false, unavailable }`), and
  `FunctionsRefusal` has `{ status: 503, limit: 'runner' }` for it; `whyNotPrepared` says either in one text.
