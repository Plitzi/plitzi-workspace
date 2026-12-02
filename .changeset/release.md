---
'@plitzi/cli': patch
---

`plitzi space lint` says where a space is written longer than it needs, and `--fix` writes it shorter — kept only where
the space authors to the same documents.

## CLI

- **Four new codes in `plitzi space lint`**, each fixable: `longhand-css` (the longhands one shorthand writes, spelled
  one by one in its order), `longer-style-shape` (`{ css: rules }` or `{ desktop: rules }` alone), `main-attribute-in-bind`
  (an element's `content`, `src` or `href` bound in `bind` where `from` and `as` say it) and `plain-bind-array` (the
  array where the map `{ attribute: source }` says it).
- **`repeated-elements`** says where the same element tree — eight lines or more — is written again with other words:
  one function that takes what differs writes the same elements. No fix: naming it is the author's.
- **`plitzi space lint --fix`** writes the fixes findings carry, pass after pass, formatted as the project formats. The
  documents the space authors to are read in a fresh process before and after, and must be identical: otherwise every
  file goes back and each is tried alone; a file whose fixes would change the space is named and left as it was. A
  report says which findings are `fixable`.
- **`plitzi plugin add` and the welcome template write comments that say why**, in a line: the declaration is data the
  build reads, the panel only the builder loads, `className` the runtime's — no line restating what the next one does.
  The authoring skill's review checklist asks the same of every comment a space carries.
- **A backend that already exists is reached through adapters, and a server project says how.** Its `AGENTS.md`,
  `.plitzi/README.md` and the CLI skill's functions reference name each case — a headless CMS (a connector), a
  customer's SSO and roles (`auth`, `access`), an API or a database (a `defineFunctions` in `src/adapters/`, handed over
  as `functions.native` in `src/config/serverOptions.ts`), tenants kept by the backend (`tenants`) — how the backend
  learns who is asking, and that adapters are the server's: self-hosted only, never pushed, written again as the
  space's runtime to go to Plitzi's cloud. The authoring skill routes there: a space names a connector or a task, never
  the backend.
- **`plitzi create` makes `src/adapters/` in a server project**, and `start:dev` restarts on a change there: the
  convention for the server's adapters, kept as `plitzi upgrade` keeps `src/functions/`.
- **`plitzi create --from` brings a space's tenants**: the environment's, as each is to its visitors — name, slug,
  brand without its personal fields, status, plan — in `.plitzi/tenants.json`, and says which came and what stayed on
  Plitzi (their people, secrets, domains and subscription). Before, a space serving many businesses came out with none
  and every tenant's page was a 404, unsaid. Needs the platform's export of this release (`tenants` in `SpaceExport`).

## Server

- **A project's `serverOptions` takes the deployment's adapters** (`ProjectServerOptions`): `functions.native`, its
  own tasks and routes — trusted code of the server's with any package, served beside `src/functions/` and the
  runtime's — and `tenants`, a directory, store and `access` of its own (`createFileTenants`'s shape) in place of
  `state/tenants.json`. A space read from Plitzi resolves its tenants there, and says so once if `tenants` is given.
  `docs/en/backends.md`: the seam for each question the server asks, and decision D16 — the server reaches data only
  through adapters.
- **A project's tenants start with those its space was taken out with**: `state/tenants.json`, while there is none, is
  `.plitzi/tenants.json` (`createFileTenants({ taken })`) — served at once, nobody holding a role in them until the
  server signs people in. A file that does not read is said, with what is wrong and where, and serves none; `tenants`
  in `serverOptions` keeps them instead, and says those are not served. `checkTakenTenants` and `TakenTenant`
  (`@plitzi/sdk-shared/tenants`), `TENANTS_FILE` and `TAKEN_TENANTS_FILE` (`@plitzi/sdk-shared/project`).

- **`createAuth` signs in accounts kept behind an API**: `sessions` — any key-value store — keeps the sessions
  (`createKvSessions`, `@plitzi/sdk-kernel/identity`: saved, renewed, signed out, listed and revoked, credentials kept
  as digests), and the account store says who people are and nothing else (`SessionlessAccounts`: `findById`,
  `loadAccess`, and `verifyCredentials` — the backend's own sign-in, in place of `findByUsername` and a hash checked
  here). Who a session is is read as it is made and renewed and kept with it: a page never waits on the backend.
- **`createAuth({ events })` hears the backend's webhooks**: `POST /auth/events`, signed with a secret both hold — an
  account blocked or deleted there has its sessions ended at once, one changed is told to every session it holds
  (`account.blocked`, `account.deleted`, `account.changed`); `read(body)` takes a backend's own payload, `signature` its
  own header. Each answers what it did. The signature check is the kernel's now (`verifySignature`,
  `@plitzi/sdk-kernel/http`), the one a webhook action's trigger uses.

## Authoring

- **`shorthandFolds(rules)`, `longerStyleShape(spec)` and `shorterBindings(element, bindings)`** say how a rule set, a
  style and an element's bindings are written shortest with the document the same — each proven against the expansion
  and the binding order authoring writes with. `MAIN_ATTRIBUTES` is exported: the attribute `from` binds per type.
- **The decompiler writes the shortest form** (`plitzi create --from`): an element's main attribute as `from`/`as`, and
  every shorthand `shorthandFolds` proves — the borders' sides, `inset`, `overflow` and a `calc()` among them.
- **The welcome template writes its plugin's host with plain `css`**, and its theme with shorthands.
