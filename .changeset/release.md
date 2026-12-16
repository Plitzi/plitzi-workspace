---
'@plitzi/cli': patch
---

## CLI

- **A branch is named apart from the environment, everywhere**: `plitzi create --from <space> --branch <name>`,
  `plitzi space pull --branch <name>`, `plitzi space reviews --branch <name>` and `plitzi space review --branch <name>`
  (its environment now optional) — `--environment` takes environments alone, and one written `branch:<name>` is refused
  with the option to write. A review of a branch is listed as `the branch <name> at change #n`.
- **To redo**: a project that follows a branch keeps it in `.plitzi/space.json` as `"version": { "environment": "main",
  "branch": "<name>" }`. One written by an earlier CLI (`"environment": "branch:<name>"`) is refused, saying what to
  write; edit it and commit.
- `plitzi space pull` and `plitzi space push` are registered beside the other `space` commands.
- `plitzi space activity --branch <name>` follows an open branch's changes and comment threads instead of the draft's
  — an agent working on a branch heard only the draft's edits. The cursor follows that branch; what comes next is said
  with `--branch`.

## MCP

- **`plitzi_activity` takes `branch`**, as every tool that works on a branch does: that branch's changes (each saying
  `branch`) and threads instead of the draft's; one not open, or given as an environment, is refused. The guide says
  activity and comments among the calls that name the branch.
- **Converting a sketch page asks where it goes** when the space has open branches: the draft, or one of them — then
  `branch` on `plitzi_add_page` and `plitzi_apply`. A sketch is the space's, and its page was written on the draft
  with nobody asked.
- **A notice of a branch's thread says the branch, and opens there**: an inbox item's link (`NotificationLink.branch`),
  the mail, the webhook's and Slack's payload and text (`… on the branch menu`, `&branch=menu`) — one query for all,
  `notificationSearch` (`@plitzi/sdk-shared/notifications`). The builder's inbox moves to the branch in place before
  opening the thread; it was looked for on the draft, where it is not.
- **A review's version is said in one line everywhere** — `reviewVersionLine(reviewedVersionOf(review))`
  (`@plitzi/sdk-shared/reviews`): a branch's notice, mail, webhook and handover summary said `branch:menu r3`, and a
  webhook's payload carried `environment: "branch:menu"`; now `the branch menu at change 3`, and `environment` with
  `branch` apart.
- **`SPACE_ACTIVITY_ADDED` carries `documents`** (whose: `main` or `branch:<name>`), no longer named `environment`; the
  kernel's adapter types name every `DocumentsKey` parameter `documents`.
- **The activity's shapes (`@plitzi/sdk-shared/activity`)**: `SpaceActivityFilter.branch`; a `change` read on a branch
  carries `branch`; a review's version is `environment` and, apart, `branch` — never `environment: "branch:<name>"`.
- **A call that names a branch works on that branch.** The server worked on the draft whatever the call said: a
  write meant for a branch was saved to the draft while every answer said it was saved. `plitzi_apply`,
  `plitzi_search`, `plitzi_read`, `plitzi_look` and the intents (`plitzi_set_attributes`, `plitzi_set_classes`,
  `plitzi_bind_attribute`, `plitzi_place_component`, `plitzi_add_page`) take `environment` — `main`, the default —
  and, apart from it, `branch`: an open branch of it, by name (branches are made from `main`). They read, write and
  preview there. A branch that is not open, a published environment, or a branch given as an environment
  (`"branch:x"`) is refused (`bad-value`, saying what to write), never read as the draft; a write on a branch a review
  holds is refused, its dry run still answered. The primer lists the open branches (`branches`, by name) and where it
  was read (`environment`); a URI of a branch's documents says which `branch` to name. `plitzi_reviews` asks and
  answers a branch's review the same way (`branch`, apart from `environment`), and `plitzi_comments`/`plitzi_comment`
  read and answer a branch's own threads.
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

## Builder

- **Where the builder works is a place, carried whole** — an environment and, apart, a branch of it
  (`NetworkContext.place`, `useWorkingPlace`): every request names both (`variablesAt`, unless it names its own), every
  write says them in two headers (`x-plitzi-environment`, `x-plitzi-branch` — `x-plitzi-documents` is gone), the live
  stream subscribes with both, and the inbox, the branch chip, the review hold and the canvas's render read them. The
  canvas rendered a branch with `branch:<name>` as its environment.
- **A branch's card reads like a merge box**: it showed nine controls at once, three of them to look at the same
  branch. Now its name carries Open and a ⋯ menu (preview in a new tab, Share with a client…, remove); the line under it
  says how much it changes, with See changes beside the draft; its status is a short list, a line each — the draft moved
  on (with Update on that line, solid against it), a conflict to choose, branches changing the same — and under it one
  whole-width next step: open and change it, ask for review, wait on it, or Merge & close, a split button whose arrow
  offers Merge, keep the branch open. The ⋯ menus open above their button when there is no room below, and close on a
  press in the canvas too.
- **The Reviews panel reads like a pull request list**: grouped as a reviewer reads it — Needs your review, Waiting,
  and Done (folded) — each review a row saying what it is (a branch, or a snapshot of an environment), where it stands,
  and who asked whom. Opened, its reviewers each say where they stand, as a pull request's do; a verdict is offered only
  while the review still decides and it is yours to give — once given, it is said, and changed only on purpose — so an
  approved review no longer looks as if it waited on you. An approved branch says it can be merged, with the way to it.
  The one before, a client link and withdrawing are in its menu.
- **Every comparison is drawn where the canvas is, in the preview**: a snapshot against the draft, against the one
  before, or what a domain serves against the version about to be published is set side by side, by a slider or
  subtracted, exactly as a branch is — the preview's Compare tab (it was Branches) looks at it and lists what changed —
  never in a view of its own over the builder. A review's `Compare with the draft`, its menu's one before and the
  publish sheet's `Compare with what is live` each open it there.
  The page mode that drew a version for the old view is gone with it: `@plitzi/sdk-shared/reviews` no longer exports
  `COMPARE_PARAM`, `isCompareMode`, `isCompareCommand`, `isCompareReport`, `CompareCommand` or `CompareReport`, and a
  page opened with `?plitzi-compare=1` is drawn as any other.
- **The Pages panel's review marks say which review, and open it**: in review, approved, or changed since — for the
  environment whose publishing asks approval — and pressed, the Reviews panel opens on that review.
- **Where the canvas is, said as a breadcrumb on its bar**: a branch was a chip in the header, and a layout or a
  component opened from a page a lone Back. Now the canvas bar says both the same way — `← Draft / ⑂ branch` (in
  review, said there) and `← ◫ Main layout` (never as the page's it was opened from: a layout is many pages' shell) —
  each level a way back and the arrow one level up; on a branch the address is its preview's.
- **Moving between the draft and a branch no longer blanks the builder**: the whole screen went dark while the next
  place was read, and read as the tab reloading. The move is a transition now, the read suspends, and what is shown
  stays until the next place is ready.
- **Every client link is made in one place, as a share dialog**: Comments → Review links, a New link for a client
  apart from the links made — what it opens (Link to: the draft or any open branch), for whom, and what anyone with it
  may do (see and comment, no account); once made, it says so with Copy link at hand. Each link shows what it opens and
  Copy link, its threads and Revoke… in its ⋯. A branch's Share with a client… opens it there, the branch chosen.
- **Only your own agent is followed as it joins**: "Follow it when it joins" followed any agent that joined, whoever it
  worked for — with several people and their agents on a space, each builder's canvas went after every agent in turn.
  Now it follows an agent working for you alone ("Follow yours when it joins"); another member's is followed only when
  you choose to.
- **A branch's review is the branch's again in the builder**: the builder's review fields left out `branch`, so a
  branch's review was titled and compared as the draft's, and the branch's card never found it approved — no merge
  was offered. A test now holds each review and branch field the builder reads to what its queries ask for.
- **A branch can be merged and kept open, as in git**: the merge offers "Close the branch" (checked by default); left
  open, the branch goes on from what was merged — its comparison, its next review and its next merge read only what it
  changes after, and the graph curves it into the draft at each merge while its line runs on. `SpaceBranchMerge` takes
  `close` (true when omitted) and a branch lists its `merges`. What "Update from the draft" carries into a branch is never
  inherited by its merge as the branch's own work.
- **A merge keeps who made what on the branch**: the draft's history and activity said a merge as one change of whoever
  merged, and the branch's own history went with it. The merge's change now carries what the branch brought, each
  change by its author, through what (builder, agent, CLI) and why; the History panel unfolds it under the merge, and
  `plitzi_activity`/`plitzi space activity` say "brings N changes of the branch x, by …". A branch never merged adds
  nothing to the draft's activity.
- **A setting changed by another collaborator reaches every builder**: `SPACE_UPDATE_SETTINGS` carried a word, a
  number or a switch alone, and a receiving builder refused a list, a record (the visitors' roles, the tenants'
  contract) or a removal — the change waited for a reload. Its `value` is whatever a setting holds.
- **The Reviews panel lists every review again** — it asked with no place, and the builder's own (the draft's, which
  has no snapshot) narrowed it to none. A branch's review is titled, picked and compared as the branch
  (`versionTitle`, `snapshotKey` take the version whole; `SpaceVersionCompare` takes `fromBranch`/`toBranch`), and is
  never compared with a "previous" it does not keep.

- **A builder says where it works as it joins the space's realtime room** — `environment` and, apart, `branch` on the
  socket's address: the platform keeps who works on a branch apart from who works on the draft — the collaborators
  shown, their cursors and selections — and a sketch, which is the space's, in every room. `WorkingPlace`
  (`@plitzi/sdk-shared/branches`) says a place as an environment and a branch; `workingPlaceOf`/`documentsOf` turn it
  to and from where its documents are kept (`branch:<name>`), which is never said as an environment.

- **The header's "+N" says who**: pressed, it lists the collaborators the stack does not draw, each by name, followed
  from there.

- **A branch has review links, as the draft does**: on a branch, Comments → Review links makes links to it, and its
  card's client link is one — for whom it is, the client sees the branch as it is now and comments on it, the threads
  the branch's. A branch's review asks its client the same way. The links list says which branch each opens
  (`ReviewLink.branch`); a review of a branch says its `branch` apart from its `environment`.

- **Following someone between a sketch and the space**: a builder in a sketch that follows a collaborator who goes to
  work on a page of the space — an agent turning a sketch page into one — leaves the sketch and opens that page with
  them; one on the canvas whose collaborator goes to a sketch — a person drawing in it, an agent writing on it — opens
  that sketch, or goes to it from another.

- **Moving to a branch, and back to the draft, loads no page**: the builder is drawn again in place for the branch —
  its documents, subscriptions and realtime room — the address pushed (`?branch=<name>`), back and forward moving
  between them; a branch merged or removed under it, and an update from the draft, the same (`WorkingPlaceContext`).
- **Following someone anywhere in the space**: a collaborator that goes to a branch, back to the draft or to another
  environment says where (`movedTo` on `COLLABORATOR_DISCONNECTED`, `SubscriptionCollaboratorGone`) — an agent's
  presence as it writes there, a person's builder with `RTEvent.MOVE` as it leaves — and is followed there, in place,
  and followed on. The builder's address names a place whole: `?environment=` beside `?branch=` (`placeUrl`).
  `ENVIRONMENTS_OF_A_SPACE`/`isEnvironmentOfASpace` (`@plitzi/sdk-shared/branches`) say what a place's environment is.

- **Watching an agent build is for whom the person follows**: its change is played element by element (and its sketch
  writes thing by thing), at the person's pace; anyone else's lands at once — many at work never slow the canvas, and no
  play is drawn over another's. A newer write arriving mid-play lands whole from what the canvas shows, never through
  the older document first; and finishing a play over someone's edit never writes the agent's element over theirs
  (`finishOnto` keeps what they changed, their list given the agent's new member where it put it). Every other change
  of the document — another person's arriving, one made here — ends a play at once: what it had yet to show lands
  whole, and the change on top (`useReplayedDispatch`).

## Authoring

- **A converted field has its label**: the words drawn just above a sketch's input become its `formControl` `label`,
  not a text beside it no screen reader tied to it; written back the same way.
- **A sketch's font token converts as the space's variable**: `font: 'font-display'` was written
  `font-family: font-display`, which names no font; a token is `var(--font-display)`, a family its name.

- **Resource URIs say a branch under its environment**: `plitzi://schema/main/branches/<name>/…`, never
  `branch:<name>` where an environment goes.

## Server

- **A place travels as an environment and a branch, never as one key**, through every layer a self-hoster or the
  platform implements: the kernel's adapters (`authoring.schema/style/components/changes/comments` take
  `place: WorkingPlace`; `space.document/editableDocument/version/held` take the place; `reviews.list/request` take
  `place`), a branch's preview resolution (`SSRSpaceDeployment.branch`, no longer `documents`), and the page server's
  reads (`placeServed`, `@plitzi/sdk-kernel/deployment`) — a server element's write and a call's settings on a branch's
  preview read the branch's design, where they read its environment's. Files and the cloud adapters keep no branch and
  answer none. **To redo** for a deployment's own adapters: rename the second parameter and read `place.environment`
  (and `place.branch`, when it keeps branches). `@plitzi/sdk-shared/branches` gains `readWorkingPlace` (one reading
  and its refusals), `samePlace`, `placeKey` (a cache's key; an environment alone keys as before), `variablesAt`,
  `workingPlaceHeaders`/`workingPlaceFromHeaders`, `placeOfDocuments` and `BRANCHES_FROM`; `OpenBranch` and
  `BranchSummary` say the environment the branch was made from; `VersionReview` carries `branch` apart (`ReviewRead`
  and `reviewRead` are gone: the review is said so already).

- **A page served on one of the deployment's own hosts is framed by itself alone**: the space adapter's
  `frameAncestors.floor` let every platform host frame the builder and the console; a page on a floor host now answers
  `frame-ancestors 'self'` — an author's preview there still the builder's to frame.
- **`security.permissionsPolicy`** sends a `Permissions-Policy` (none by default: a space may need a camera or a
  location), and **`securityHeadersOf`** (`@plitzi/sdk-kernel/http`) gives the headers every response carries —
  `nosniff`, `Referrer-Policy`, framing, COOP, the permissions policy — to a server of the deployment's own that is not
  built on the pipeline, so the two never drift.

- **The key a branch's documents are kept by is called so**: `SpaceBranch` is `DocumentsKey`, `BranchEnvironment`
  `BranchDocumentsKey`, `branchEnvironment()`/`isBranchEnvironment()` `branchDocumentsKey()`/`isBranchDocumentsKey()`
  (`@plitzi/sdk-shared/branches`), and the builder's header `x-plitzi-environment` is `x-plitzi-documents`
  (`WORKING_DOCUMENTS_HEADER`) — `branch:<name>` is where a branch's documents are kept, never an environment.
  Code that imported the old names imports the new ones.

- **Export and import name a branch apart**: `GET /spaces/:id/export?branch=<name>` (and `SpaceExport.version`
  answers `{ environment: "main", branch }`), `SpaceImport.branch` for a push to one; the reviews' REST takes and answers
  `branch` apart too (`ReviewRead`, `reviewRead` in `@plitzi/sdk-shared/reviews`). A branch said as an environment is
  refused with the form to write.

- **`AuthoringAdapter` works on branches**: `schema`, `style`, `components` and `changes` take a `SpaceBranch`
  (`main`, a published environment or `branch:<name>`), and `branches(spaceId)` answers the open ones (`OpenBranch`).
  A deployment's own adapters typed with `Environment` widen their parameter; one without `branches` keeps agents on
  the draft and says so.
- **`prepareFunctions` says a runner that never read the code apart** (`{ ok: false, unavailable }`), and
  `FunctionsRefusal` has `{ status: 503, limit: 'runner' }` for it; `whyNotPrepared` says either in one text.
