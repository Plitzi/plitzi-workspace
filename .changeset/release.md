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

## Server

- **`AuthoringAdapter` works on branches**: `schema`, `style`, `components` and `changes` take a `SpaceBranch`
  (`main`, a published environment or `branch:<name>`), and `branches(spaceId)` answers the open ones (`OpenBranch`).
  A deployment's own adapters typed with `Environment` widen their parameter; one without `branches` keeps agents on
  the draft and says so.
- **`prepareFunctions` says a runner that never read the code apart** (`{ ok: false, unavailable }`), and
  `FunctionsRefusal` has `{ status: 503, limit: 'runner' }` for it; `whyNotPrepared` says either in one text.
