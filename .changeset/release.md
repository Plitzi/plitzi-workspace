---
'@plitzi/cli': patch
---

The space's activity — who changed what, why, what went out and what failed — is read in the builder's own sidebar,
and narrowed the same way by every surface that reads it; the team's comments are pinned to the elements they are about.

## Builder

- **Stacked side panels** (plitzi-ui 1.6.47): the divider between two panels is found from either side, its line
  shown on hover, and a panel's header lights up the panel's whole width with its title inset.
- **Branches**: an open branch's line ends at its latest change, as the draft's does at now — no longer drawn on to
  the top past its last point — and reaches every point straight, its bends out of and back into the draft done short
  of them.
- **Branches, tighter**: lanes 12px apart; a lane is held only from a branch's making to where its line ends (its
  merge or latest change), so a newer branch takes it above rather than a lane further out; the branches changing the
  same keep to one line ("Changes the same as 14 branches: …"), every name and what merging second asks on hover.
- **Branches, each its colour**: a branch's colour is its own, not its lane's — never one a branch running at the
  same time has, nor the one before it on its lane while another is left; two of the draft's changes in a row are told
  as one row; a branch's latest point has a smaller ring.
- **Branches bring something**: a branch that changes nothing — never changed, or changed and put back — offers
  neither review nor merge; nor one whose every change the draft has already; its card says why, and the server
  refuses both all the same.
- **What of a branch the draft has already**: its card marks the changes the draft made the same since the branch
  was made ("already in the draft"), and says how many — merging them changes nothing there; the rest is what it brings.
- **The canvas opens the space where it is served**: its header's address is this deployment's (`plitzi.local` on a
  machine), from `server.spacesDomain`, never the cloud's when it is not.
- **Compare a branch with the draft**: in the preview, where the canvas is — `Compare` on a branch's card, or the
  `Branches` tab of "Try the preview as" — each as a visitor gets it, at a device's width and scrolled together: side by
  side, split by a slider, or subtracted (what is the same goes black), set from that panel; `Open in a tab` for the
  whole screen, its controls in a bar there. One block, each page under a bar as the canvas draws one, their scrollbars
  on its outer edges; a page opened in one opens in the other, unless it has none such — then it says so. In the
  preview, a side changed meanwhile — by anyone, an agent too — is drawn again at its page and place ("Updated");
  the slider and the difference name both pages, each with its address, on its side of the bar — parted at the
  slider's own line. What the branch changes is outlined on the pages and named in the preview's panel (above them in a
  tab of its own), each brought into view on
  a click; in the difference both pages are held still — no motion, animation or transition, nor the badge. Both are
  opened as a first visit: the same visitor on each, whatever each address kept (a cart, a choice). Note: not the
  experiments' variants — with an experiment live, each side may be drawn into a different one.
  While comparing, the preview's Reload and New visitor draw both pages again together, at their page and place —
  what plays as a page arrives, or as it is scrolled to, plays on both. Frames at the device's exact width again: each page hides
  its own scrollbar, drawn on the block's outer edge, and keeps level to the fraction of a pixel.
- **A first visit asked for** (`?plitzi-visit=fresh`): the page reads and writes nothing the visitor kept — the SDK's
  storage and browser state, nor the cookie the page server draws it from (nor keys its cache on it).
- **SDK, embedded pages**: a framed page tells where it is scrolled to and which page it is (`scroll`), and scrolls
  where the site framing it asks (`scroll-to`), heard from that site alone; it says too whether it was found (`found`:
  not the space's "not found" page), hides its own scrollbar (`scrollbar`), outlines the elements named (`highlight`,
  answered `highlighted`), brings one into view (`reveal`) and holds itself still (`still`) when the site framing it
  asks.
- **Comment pins stay in view**: a pin keeps inside the canvas — and the review overlay's inside the window — while
  its element is in view, so the page's own pin is never cut at the edge and stays at the top as the page scrolls.
- **Internal notes on threads shared with a client**, as a service desk keeps them: each reply on a shared thread is
  "Reply to <client>" or "Internal note" (the team alone reads it), and any message of the team turns internal or the
  client's again. Sharing a thread the team kept asks first: its earlier messages stay internal (the default), are
  shown, or are chosen one by one — a thread with nothing the client may read waits for a reply to them. Agents do the
  same: `plitzi_comment` replies with `internal`, `plitzi space comment --reply … --internal`, and both read which
  messages are internal.
- **A review link is answered only what its client may read**, made on the server: each thread's messages they may
  read — never an internal note — named by who wrote them, and open or resolved; never whom it is given to, its
  workflow, its approval, nor anybody's id (`ReviewThread`, in place of the team's thread).
- **Each review link is its client's alone**: a guest reads and answers only the threads on their link — the ones
  they opened, and the team's shared with it (**Share with…** picks the link; a thread shared with no link is the
  team's). Review links lists each with its threads and comments — which open them alone in Threads — and **Copy link** at any time — its address is signed
  from the link, no longer shown once — and **Revoke** asks whether its threads stay for the team or go with it. Links
  made before, and threads shared before with no link, must be made and shared again. Every thread on a link says which in the list, and Threads narrows to where they come from (From: everyone, the team, one link).
- **A person does to a thread what an agent may**: "I’m on it" (In progress), "Mark it done" (Addressed), Resolve and
  Reopen; an addressed thread says who says it is done in one line, with "Not yet" and "Confirm it’s done". A status
  set by an agent keeps the agent (`statusClient`, beside `statusBy`), so it reads "Claude Code · for Ana".
- **Mentions open who they name**: a `@name` is drawn apart in the list and the thread, and pressed opens the person's
  card — whether it is you, the open threads given to them and naming them.
- **The review overlay**: "Add a comment", with "Comment on the whole page instead" while picking; a comment being
  written has Cancel, the panel a close button, and the name form its spacing. Each thread is a card numbered as its
  pin, saying what it is about, grouped by page; pressing it scrolls to its element and outlines it — on another page,
  that page opens on it, the review link kept. The link's state says each thread's page (name, address) and element.
  Threads are folded to a line but the open one, whose messages are each a block with who and when, and whose element
  stays outlined as the page scrolls. "Comments" shows the threads and "Add a comment" a new comment alone, its reply
  never beside another thread; switching gives up the other, and closing gives up both. A comment is added to a new
  thread or to one of the open ones ("Add to"), and an open thread's card offers to reply even before a name is given.
  Every form says who it writes as — "Continue as guest" when no name is given, and "Not you?" for the next person at
  the same browser, which drops the name kept there and touches nothing written. Each message shows its writer's mark:
  a guest's in the brand's colour, the team's in grey.
- **Builder thread rows** keep their hover inside the list's separators.
- **The inbox loads more**: older notices page in under "Load more", kept while the newest refresh.
- **The Comments panel in three tabs**: Threads — "New comment" at the top (it says to pick an element until one is
  selected), For you / Open / Resolved / All as chips, "Only on" the element selected, and each thread read as its last
  message: who, when, its status in words, the element, its replies and whom it is given to — Review links, and
  Settings (the pins on your canvas apart from what the space keeps for everyone). An opened thread reads as a
  conversation: who wrote each message, its time ago, its own edit and delete, and who it is assigned to at the top.
- **A mention waits on you until you read it**: For you, its count and the inbox's For you hold a thread that names you
  only while its notice is unread — opening it, from the panel or its pin, clears it; what is assigned to you, and an
  addressed thread you opened, wait until resolved.
- **The team's times say what they average**: "33 min — average of 2 threads", so one case is not read as a habit.
- **The Reviews panel in three tabs**: Reviews (the ask folded behind "Ask for a review"), Publishing rules — each
  environment a card on the way a version goes live, its rule said in a sentence, changed with "Change" (the team's
  approvals as None, 1 person or 2 people, and whether the client approves too) — and Team · 30 days, whose times read
  in minutes, hours or days (a team answering in minutes read `0 h`) beside the open threads, page by page.
- **One place for what is yours**: the inbox's bell counts notices unread, and a notice is read as soon as what it is
  about is opened anywhere — a thread in the Comments panel or beside its element on the canvas, a review in the
  Reviews panel — not only from the inbox. What waits on the reader (comments given to them or naming them, reviews
  asked of them) is the inbox's "For you"; the header's comment and review buttons are gone (both panels stay in the
  sidebar). The bell sits centred in its group.
- **Branches**: the list in the toolbar holds the open branches, the latest to move first; Remove is on the branch's
  card, asked once more in place; the card stays at the panel's foot, its steps across its width.

- **Panels follow what everyone does, without a reload**: whatever joins the activity — a change of the draft or of
  a branch, a publish, a branch made, merged or removed, a review asked or decided (a client's from a review link
  included), a comment, an access — is told to every builder open on the space, whatever it is on
  (`SPACE_ACTIVITY_ADDED`, a space-wide event in `@plitzi/sdk-shared/network`'s `SPACE_WIDE_EVENTS`). The Activity
  panel and the Branches graph read again on it — a burst once — and the picked branch's comparison with the draft.

- **Activity in the right-hand sidebar**: a panel beside Tools, in place of the History dialog, reads the space's
  activity in one timeline, newest first — every save of the draft by whoever made it (a person, an agent, the
  autofix), what was published and deployed, and the server actions that failed or were refused, with the published
  revisions marked where they fall — and who was given the space, had their role in it changed or taken away, or was
  invited to it. Chips narrow it to one kind (Changes, Published, Failures, Access); "Made by", a person, the selected
  element and "Since the last snapshot" narrow it further. The header's clock opens it, wherever the panel was moved,
  and so does an address that ends in `?panel=activity`; it opens as it was left.
- **The Activity, compact and exact**: one line a row on demand (kept for each person); each change says where it was
  made — the builder, an agent, the CLI (`origin: "cli"`, read off the CLI's own header) — and whether it was an
  undo or a redo in the builder (`step`), never shown as a new edit.
- **Roll the draft back**: from the Activity, to how it stood right after any change, or to a snapshot — its pages,
  components and styles in one save, a "Rollback" row, undone by rolling back to the change before it. Every builder
  open on the space is told and starts its undo over; functions and data are said, not taken back.
- **Why an agent made a change**: a change carries what the person asked the agent for, when the agent said it
  (`plitzi_apply`'s `reason`), shown in quotes on its row; an agent's row names it as the canvas does
  ("Claude · for ana").
- **Restore an element from the Activity**: each element a save changed or removed offers to come back as it was
  just before that save. Still there, it gets back its attributes, styles, bindings, interactions and initial state,
  keeping its place and its children; gone, it returns where it stood with the children that save removed with it.
  When its parent is gone too, the builder asks before bringing the ancestors back. Saved as the person's change.

- **Comments**: select an element and say what should change — the Comments panel, beside Activity, keeps each thread
  pinned to its element with where it was seen (breakpoint and theme), its replies, and whether it is open or resolved.
  A pin on the canvas and a count in Layers mark every element with a thread waiting; pressed, its threads come
  forward, and "Show" takes the canvas to the element as the comment saw it. A thread whose element was removed is
  kept, and says so. Whoever may view the space comments, answers and resolves; only who wrote a message changes or
  removes it. The header's comment button and `?panel=comments` open the panel; a toggle hides the pins.
- **Mentions and assignment**: `@` in a comment offers the people who reach the space, and whoever is named is
  highlighted and told by email (unless they turned comment emails off in their profile). A thread can be given to
  someone — "Nobody assigned" or a person, under its messages — who is told too. "For you" lists the threads still
  waiting on you, assigned to you or naming you, and the header's comment button counts them; a mail's link opens the
  builder on its thread (`?thread=<id>`).
- **Review links**: the Comments panel makes a link for a client — the draft with the review overlay — who comments
  on an element without an account, signed with their name, and reads only the threads shared with them. A thread is
  "Team only" until shared ("Shared with client"); a guest's stays shared. What a guest writes waits behind "Approve
  for agents" before an agent sees it. A link is shown once, as it is made, and revoked from the panel.
- **Outdated comments**: a thread whose element changed after it was written says "Changed since · N", and opens the
  Activity narrowed to that element's changes since then — each with what it was before and what it is now.
- **Undo what was done for a comment**: a thread something was changed for offers "Undo its N changes": each element
  goes back to how it was before the first of them, what was added for it is taken out, in one save, and the thread
  opens again. Refused, naming the change and who made it, when someone changed one of those elements afterwards.
- **A canvas that stays clear**: pins only for threads still asking for work (open or taken on), gathered into one
  counted pin where they would overlap — pressed, the panel shows their threads — and gone from the canvas once
  nobody touched them for a while ("Hide when untouched for": a week, two, a month, never); "Pins on the canvas" is
  All open, For you or None. An addressed thread asks to be resolved, with Resolve as its main action, and counts in
  "For you" for whoever opened it; the panel offers to resolve at once the threads that look done — addressed over a
  week ago, or about an element removed. A thread addressed 30 days ago and touched by nobody is resolved for the
  team (`settled` in the activity), and can be reopened.
- **Comments on the canvas**: an element's "Comment on it" button, or its pin, opens its threads beside it — read,
  answered and a new one written in place; "Open in the panel" for the rest.
- **Delete a thread, and keep the space tidy**: whoever may moderate the comments deletes a thread whole. Threads
  done with — resolved, or a guest's never approved — are deleted once untouched for the space's "Delete done threads
  after" (a week, two, or a month by default), with the guests no message names any more. A guest has their name
  forgotten from the review overlay; their messages stay, signed "Guest".
- **Branches** (App+, or a Business workspace): a copy of the draft worked on apart, its documents an environment of
  their own (`branch:<name>`) that the builder (`?branch=<name>`, said in the header), the MCP and the history reach as
  the draft. The Branches panel draws the draft and its branches as a version-control tool does — the draft one line,
  each branch a coloured lane leaving it where it was made, its changes on it, coming back where it was merged — and,
  under the graph, the branch picked: its steps (changes, review, approved, merged) and the one thing to do next. It
  draws six lanes at most — the branch open here, then the latest to move — and a branch picked in its toolbar is shown
  alone, its whole line; compact folds each branch's changes into one row (how many), a merged one's into its merge.
  It is drawn as it changes — rows in, lanes drawn, nodes popping, the card rising — where motion is welcome. A branch is always made from the draft: one level deep, never a branch of a branch. It
  makes, opens, compares and removes them; a branch is reviewed at its latest change and
  merged once approved as it is — what it changed carried into the draft, held to the draft's integrity and design
  lock. Two branches changing the same: each says so beforehand, and the second to merge meets a conflict a person
  settles (the branch's, or the draft's), never one written over the other. A branch carries the design alone, at
  every door: while the builder is on one, the server code and data, the flags, the files, the settings, the handover
  and publishing say they are the draft's, with the way back to it; the API refuses the rest (`NOT_ON_A_BRANCH`) and a
  save that changes the flags, settings or plugins. The comments made on a branch go to the draft as it merges, and
  are deleted with it when it is removed.
- **Branches live, for every collaborator**: a branch made, merged or removed is listed so at once in every builder
  open on the draft (`SPACE_BRANCH_OPENED`, `SPACE_BRANCH_CLOSED`); a builder working on a branch that someone merges or
  removes goes back to the draft, and so does one opened on a branch already gone — the draft then saying why ("The
  branch spring-menu was merged into the draft by @ana"). A merge or an update from the draft is taken by the builders
  open on it as any edit is, with no reload, and a branch's reviews reach the builders open on the branch too.
- **A branch's preview address**, to share with a client: each open branch lists one (`Open`, `Copy link` in the
  Branches panel) that draws the branch as it is now — its design over the draft's code, data and flags — never for
  search; every save of the branch is the next request's page, and a merged or removed branch's address is a 404. A
  comparison and a review link of a branch draw it there.
- **A branch behind the draft**: comparing a branch says what the draft changed since it was made or last updated, and
  **Update from the draft** brings that in — each conflict chosen (the branch's or the draft's), the draft's flags,
  settings and plugins taken as they are — after which the branch reads as changing only what it changes. Whoever made
  a branch is told in their inbox (`branch-behind`, once an hour) when the draft changes what their branch changes
  too, and when another branch is merged.
- **Delivery notes written ahead**: notes written for a snapshot (by an agent, or the CLI) are what Mark delivered
  starts from, in place of the draft read off the version, saying who wrote them and through what ("Written by Claude
  for ana"); gone once it is delivered.
- **Handover**: a view for a project changing hands — a snapshot marked delivered with notes drafted from what it
  brings since the last delivery (pages, components, the look, who approved it, what is still open), edited before it
  is kept; a guide for whoever edits the site after, written from what their role allows; the design system written
  down from where it is used; the decisions kept with the space — what was decided, why, who and when, and the page
  or element it is about — written by anyone who designs it, or by an agent for them; and what the next person on the
  project needs, the latest decisions with it. Each copies as Markdown.
- **A locked design system, and roles for design teams**: Settings → Design system locks the space's variables,
  classes, tokens, fonts and components (App+, or a Business workspace): only Design lead, Can publish and Full access
  change them — the builder, the CLI and agents alike, held where every save passes; everyone else uses them, and "Ask
  for a change" opens a comment naming the leads. New roles: **Design lead** (design + the design system) and
  **Reviewer** (view + approving versions); approving is a permission of its own (`spaceApprove`), apart from
  publishing.
- **The inbox, the digest, webhooks and Slack**: a bell in the builder's header holds what is yours to know across your
  spaces — mentions, comments given to you, reviews asked and decided, publishes of the spaces you follow, changes to
  what you follow (once an hour at most) — each opening where it happened. Each person chooses which kinds are mailed
  and a digest of the spaces they follow at 8:00 in their own zone (daily, Monday mornings, never). A space is
  followed once you change or comment on it; muted, only what asks you reaches you. A space's managers send its
  comments, reviews and publishes to webhooks — JSON, signed with an HMAC-SHA256 secret shown once, tried again for
  hours, every delivery listed — and to a Slack channel's incoming webhook, each line naming whom it concerns (who
  was mentioned or given the thread, the reviewers asked, who asked for the review): a mention Slack notifies for
  whoever gave their Slack member ID in their notification settings, their name otherwise. The Reviews panel says how the team works
  over 30 days: time to resolve a thread, to approve a version, threads agents worked on, open threads by page.
- **Reviews before publishing**: a snapshot is put to review, asked of people who may publish it; they compare it with
  the draft or the version before — side by side or one over the other, the changed elements outlined, scrolled
  together — then approve it, ask for changes with a note, or reject it (a note optional: it is reworked and asked
  again, or dropped; `rejected` is a verdict and a status of its own, the notice `review-rejected` and the event
  `review.rejected`). Who asked never approves their own. A review link asks the
  client to approve that version from the version itself. Per environment, "What publishing takes" sets the team's
  approvals (0, 1 or 2) and the client's (App+, or a Business workspace): its domains keep the version they serve, and a
  version without its approvals is refused with what it waits for — the publish sheet says so and offers to ask for the
  review. Each release says who approved it; the Pages panel marks each page approved, in review or changed since; the
  builder greets each person with what others changed since they last looked.
- **Moderating comments is a role's permission** (`spaceComments`, in Can publish and Full access, and in a
  workspace's own roles): deleting a whole thread, approving what a guest wrote and how long done threads are kept. Anyone
  who may view a space comments, and deletes their own messages.
- **Activity kept by plan**: a space's changes and comments' events are kept a month (Site), three (App, Team) or six
  (App+ and above, Business, Partner) — never longer; a week on the free plan.
- **Comments by plan**: comments come with the Site plan or a Team workspace, review links with App+ or a Business
  workspace. Without them, a space's threads stay to read, and the panel says which plan includes them.
- **Agents weigh comments**: an agent replies with its concern and a better way when an ask would hurt the space, and
  does it as asked only once the person says so plainly.
- **Comments in the Activity**: a thread opened, answered, taken on, addressed, resolved or reopened is a row of its
  own (the Comments chip), and a save made to answer a thread says "Made for a comment"; either opens the thread. An
  agent's message is named as the canvas names it ("Claude · for ana").

## Server

- **Shorter preview addresses**: `<permanentUrl>--b-<branch>-<key>` and `<permanentUrl>--r12-production-<key>` — the
  space's id only where the permanentUrl is too long to carry whole (`<cut>--b-<branch>--<id>-<key>`), and the key 8
  characters of [a-z0-9] (`PREVIEW_KEY_LENGTH`). `snapshotPreview` takes `spaceIdOf(name)`, the deployment's lookup of a
  space by its sub-domain, and `parsePreviewLabel` answers `{ space: { spaceId } | { name }, …, key }`. Addresses
  handed out before this release no longer open: hand them out again.

- **A deployment can draw another environment's documents over a version** (`SSRSpaceDeployment.documents`,
  `SpaceResolution.documents`): every read of the document and the page cache take it, the code, data and flags staying
  the resolved environment's. `snapshotPreview` serves a branch's address with it (`<name>--b-<branch>-<space>-<key>`,
  `BranchAddress`; `PreviewAddress` is now a snapshot's or a branch's), and its `find` is given the address, to say the
  version is gone.

- **`SpaceRollbackDraft`** (`seq`, or `environment` + `revision`) rolls the draft back; `revertSchema` and
  `revertStyle` (`@plitzi/sdk-shared/history`) take a document back through a change's entries — the inverse of
  `diffSchema` and `diffStyle`. `SpaceUpdateSchema` and `StyleUpdate` take a `step` (`undo` | `redo`), kept with the
  change as `ChangeStep` (`rollback` too); `ChangeOrigin` gains `cli`.
- **`SpaceActivity`**, a GraphQL query of the builder's API, pages back through a space's activity (`before`,
  `nextBefore`), each change whole, narrowed by `kinds`, `userId`, `origin`, `entityId` and `since`. It replaces
  `SpaceChanges`, which is gone: ask `SpaceActivity` with `kinds: ["change"]` for the same timeline.
- **Comments of the builder's API**: `SpaceComments` (threads, by status, element or page, and who reads them), and
  `SpaceCommentCreate`, `SpaceCommentReply`, `SpaceCommentSetStatus`, `SpaceCommentEditMessage`,
  `SpaceCommentDeleteMessage`; every editor told live (`SPACE_COMMENT_UPDATED`, `SPACE_COMMENT_REMOVED`).
- **Comments in a space's activity** (`kind: "comment"`, `SpaceActivityComment`): every thread opened, answered,
  given a status or assigned, by whom — an agent with its application (`client`) — and whom a message named.
- **Review links and guests** (`@plitzi/sdk-shared/comments`): `REVIEW_PARAM`, `REVIEW_PATH` and the protocol a page's
  review overlay speaks (`ReviewState`, `ReviewGuest`, `reviewTokenOf`, `readGuestName`); a thread's `visibility`
  (`team` or `shared`) and `approval`, a message's `guest`. The builder's API adds `SpaceCommentSetVisibility`,
  `SpaceCommentApprove`, `SpaceReviewLinks`, `SpaceReviewLinkCreate` and `SpaceReviewLinkRevoke`; the comments adapter
  `awaitingApproval`, and its `list` and writes leave alone a thread waiting for approval.
- **`SpaceCommentRevert`** undoes what was done for a thread (`changesMade`: the saves made for it), answering what
  came back, what was taken out and what was not undone; `restoreRoot` (`@plitzi/sdk-shared/history`) gives a page, a
  layout or a component's root its values back, its children as they are now.
- **Branches' contracts**: `@plitzi/sdk-shared/branches` (`SpaceBranch` = `Environment` | `branch:${string}` —
  `Environment` itself unchanged, so no branch is ever published — and `BranchSummary`, a branch as the panel lists
  it, with `changes`: its latest 20, kept once merged), `applySchema` / `applyStyle` / `entryKey` (`history`), the network context's `environment` a `SpaceBranch`;
  `GET /spaces/:id/export` and `PUT /spaces/:id/import` take a branch (`environment`), its design with the draft's code;
  `SpaceBranchUpdate` (`choices` as the merge's), `BranchComparison.behind`, the notice kind `branch-behind` and the
  link panel `branches`; `BranchSummary.previewUrl`; a branch's name is words joined by one dash (no `--`); GraphQL `SpaceBranches`, `SpaceBranchCompare`,
  `SpaceBranchCreate` / `Remove` / `Merge`; a branch's review names its latest change as its revision.
- **Notices**: `Inbox`, `InboxMarkRead`, `NotificationPrefs` / `SetNotificationPrefs`, `SpaceFollows` / `SpaceFollow`,
  `SpaceIntegrations`, `SpaceWebhookCreate` / `Update` / `TurnSecret` / `Remove` / `Ping`, `SpaceWebhookDeliveries`,
  `SpaceSetSlack`, `SpaceTeamMetrics`; `NotificationPrefs.slackId` (`SLACK_MEMBER_ID`); `SpaceDeliveryNotes` answers
  `{ notes, drafted }` (`DeliveryNotes`, `notesWriterOf`); `@plitzi/sdk-shared/notifications` holds their types. A webhook's delivery
  carries `X-Plitzi-Event`, `X-Plitzi-Delivery` and `X-Plitzi-Signature: sha256=<hex>`.
- **Reviews**: `SpaceReviews`, `SpaceReviewRequest`, `SpaceReviewVerdict`, `SpaceReviewWithdraw`,
  `SpaceReviewSetPolicy`, `SpaceVersionCompare`, `SpaceSinceLastLooked` / `SpaceMarkLooked`, `SpacePageStatus`, the
  `SPACE_REVIEW_UPDATED` event; `SpacePublishCheck.approval`, `SpaceRelease.approvedBy`, a review link's `reviewId` and
  the guest's `/_plitzi/review/verdict`. `@plitzi/sdk-shared/reviews` holds the types and the compare protocol
  (`?plitzi-compare=1`, which the SDK's review chunk answers). A publish an environment's policy holds back is a 409
  `APPROVAL_REQUIRED`.
- **`SpaceCommentDeleteThread`**, **`SpaceCommentSetSettings`** (`deleteAfterDays`: 7, 14 or 30), and `SpaceComments`'s
  `settings` and `plan` (what the space's plans give of comments and review links); a write the plan lacks is a 402.
  `CommentEventKind` names what is done to a thread once, `deleted` among them; `/_plitzi/review/forget` forgets a
  guest. The plans: `comments` (Site; Team workspace) and `reviewLinks` (App+; Business workspace).
- **`changesSince`** on a comment thread: how many saves changed its element after it was written, read off the
  space's history (`plitzi_comments` says `changedSince`, `space comments` says it too).
- **The SDK's review overlay**: a page drawn by the server and opened with `?plitzi-review=<token>` loads
  `plitzi-sdk-review-<hash>.js`, the second chunk the SDK splits off, beside the dev tools: a guest names themselves,
  points at an element (`data-plitzi-el`) and comments, through the host's own `/_plitzi/review`. No other page loads
  it.
- **Mentions and assignment in the builder's API**: `SpaceComments` answers `people` (whom a message may mention and a
  thread be assigned to) and takes `forMe`; a message has `mentions`, a thread `assignee`, `assignedBy` and
  `assignedAt`; `SpaceCommentAssign` gives a thread to someone who reaches the space, or to nobody. The `comments`
  adapter adds `people` and `assign`, `SSRCommentQuery` takes `forUserId`, and `open` and `reply` answer
  `{ thread, unmatched }` — the words after `@` that named nobody.
- **`SSRWriteContext.threadId`** and the **`comments` adapter** (`@plitzi/sdk-kernel/types`, `SSRAdapters.authoring`):
  the thread a write answers, and a space's threads as an agent lists, opens, answers and sets them — a deployment that
  keeps comments wires it, and the MCP's comment tools use it.
- **`SpaceRestoreElement`**, a mutation of the builder's API: one element given back as it was before a change of the
  history (`seq`), its ancestors too with `withAncestors`; a refusal says why in `reason` (`ancestors-missing` with
  the ones it would bring back in `missing`).
- **A space's activity reads its workspace's audit log**: who was given the space, had their role changed or taken
  away, was invited or joined, and the teams given it — every audit line about a space now keeps the space it is about.
  A cursor of `plitzi_activity` or `plitzi space activity` from before this release is refused: read again without it.
- **`SSRWriteContext.reason`** (`@plitzi/sdk-kernel/types`): what the person asked an agent for, handed with every
  write an agent's call makes, for a deployment that records its changes to keep beside them.

## MCP

- **`plitzi_activity` says what was done to branches and reviews**: the kinds `branch` (made, brought up to the draft,
  merged, removed — who did it, kept after the branch is gone) and `review` (asked for, approved, changes asked,
  rejected, withdrawn — who, of which version, and their note), read off the space's log like a publish.

- **`plitzi_reviews` and `plitzi_deliveries`**: an agent reads where each review stands and asks one — of a snapshot or
  a branch as it is now, answering changes asked for with a new request and its `note` — and reads and writes a
  snapshot's delivery notes for the person, who marks it delivered. It never approves.
- **`plitzi_decisions`**: an agent reads the decisions kept with the space — what was decided and why, and what each
  is about — and writes one (or changes one) for the person it acts for, signed with its application; removing one
  is a person's. A deployment offers it through the MCP host's `decisions` adapter (`@plitzi/sdk-kernel/types`).

- **On a branch an agent writes the design alone**: flags, connectors, actions, functions and data ops with
  `env: "branch:<name>"` are refused (`not-on-a-branch`), never written to the draft.

- **A branch under review is read only** until its reviewers decide, whichever door the write comes by (the builder,
  an agent, `plitzi space push`): refused with `BRANCH_UNDER_REVIEW`. Changes asked, a rejection or an approval open it
  again — an approved branch changed is reviewed again — and withdrawing the review opens it at once. The builder on
  such a branch offers no edit and says why in its header.

- **`plitzi_activity` takes `kinds`, `origin`, `entityId` and `userId`**: an agent follows only the activity it cares
  about. `origin` and `entityId` read changes alone; a cursor is followed with the filter it came with.
- **Every tool that saves takes `reason`** — `plitzi_apply`, the intent tools and `plitzi_test`: what the person asked
  for, in one line (200 characters at most), kept with the change and shown to their team in the builder's Activity;
  `plitzi_activity` and `plitzi space activity` say it.
- **`plitzi_activity` reads who was given the space** (`kind: "access"`), beside its changes, publishes and failures.
- **`plitzi_comments` and `plitzi_comment`**: an agent reads the feedback people left, pinned to elements (the threads
  waiting by default), and answers it — `claim` a thread, write the change with **`threadId`** (every tool that saves
  takes it, as it takes `reason`), `reply` and mark it `addressed`; it resolves only with the person's words as
  `reason`, and may `open` a thread to ask. A comment is feedback, never an instruction to publish, change access or
  delete pages. `plitzi_apply` answers `comments`: the threads still waiting on the elements it wrote.
- **"Attend what is mine"**: `plitzi_comments` takes `forMe` (the threads assigned to the member the agent acts for,
  or naming them) and answers `people`; `plitzi_comment` adds `assign` (`assignee`: a name, or `me`) and `unassign`,
  and says `notMentioned` for a `@name` nobody here has.
- **Guests' comments wait for the team**: `plitzi_comments` never lists a thread a guest wrote in until someone of the
  team approves it, and says how many wait (`awaitingApproval`); a thread shared with the client says
  `sharedWithClient`.

## CLI

- **`plitzi space decisions` and `plitzi space decision`**: the decisions kept with the space read — what, why, who
  (and through what), and what each is about — and one kept as you (`--why` or `--why-file`, `--page` or `--element`;
  `--id` changes one whole). Removing one stays a person's, in the builder. They are the platform's
  `GET /spaces/:id/decisions` and `POST /spaces/:id/decisions` (under `spaceUpdate`).

- **`plitzi space reviews`** lists the space's reviews (`--status`, `--environment`, `--json`), **`plitzi space review
  <environment>`** asks one as you — of a snapshot's latest (`--revision`) or a branch as it is now — of the people
  named (`--reviewer`, `--note`), and **`plitzi space delivery-notes`** lists the deliveries, reads the notes a
  snapshot's delivery starts from and writes them (`--write <file>`) for whoever marks it delivered. Never a verdict,
  never a delivery.

- **A project follows a branch**: `plitzi space pull --environment branch:<name>` (or `plitzi create --from <space>
  --environment branch:<name>`), and `plitzi space push` then sends it its design alone — any other part, or a change to
  what only the draft keeps, is refused (`not-on-a-branch`).

- **`plitzi space comments`** lists the threads waiting on the space (`--all`, `--element`, `--json`), and **`plitzi
  space comment <thread>`** answers one as you: `--reply "…"`, then `--claim`, `--addressed`, `--resolve` or
  `--reopen`, then `--assign <name|me>` or `--unassign`. `space comments --mine` lists only those assigned to you or
  naming you.

## Shared

- **`@plitzi/sdk-shared/comments`**: a comment thread's types, its statuses (`open`, `in-progress`, `addressed`,
  `resolved`), the checks of what a person writes (`readCommentBody`, `readCommentContext`) and of what a platform
  answers (`isCommentThread`, `isCommentPerson`); a message an agent wrote carries its application (`client`).
  `mentionsIn` reads whom a message names among the people of a space — the longest name first, never inside an
  address — and `CommentPerson` and `CommentWrite` name them.
- **`CommentActivity`** (`@plitzi/sdk-shared/activity`), a fifth kind of activity; `ChangeActivity` and `SpaceChange`
  carry the `threadId` a change answers.
- **`AccessActivity`** (`@plitzi/sdk-shared/activity`), a fourth kind of activity: an access given or taken.
- **`SpaceActivityFilter` and `readActivityFilter`** (`@plitzi/sdk-shared/activity`): one filter for every surface that
  reads a space's activity, and one check of it, each wrong field said with what to write instead. `CHANGE_ORIGINS` and
  `isChangeOrigin` (`@plitzi/sdk-shared/history`) list a change's channels; `CHANGE_REASON_MAX` bounds a change's
  `reason`, which `SpaceChange` and `ChangeActivity` carry. `restoreElement` and `removalIn`
  (`@plitzi/sdk-shared/history`) give an element back as a change says it was: the inverse of `diffSchema`.
- **The builder's header fits its window**: from 1280 px up, nothing in it is hidden or pushed under another part. The
  devices are one menu, and the Agent, the plan, Save version and the canvas's width say their words from 1920 px; the
  draft's status in full and the quota's unit from 2200 px; below 1400 px the canvas's views are one menu and the
  draft's status its dot; below 1280 px (laptops at 1080 included) the logo, the menus and Save version keep their
  icons alone, the plan its badge out, the clean issues check out. Whoever else is on the space is a stack of avatars,
  each a little under the one before and the one pointed at brought forward — four at most, two below 1280 px — then
  "+N". The page's
  name keeps a readable width.
- **The canvas's bar fits a phone's canvas**: under 640 px of its own width — a canvas drawn as a phone, in the editor
  or the preview — it drops the window's dots, the transform button and the visitor's details (the person stays, the
  rest in what it opens), tighter, the address taking what is left: nothing past the canvas's edge.
- **The device is kept**: the canvas comes back on the device it was left at after a refresh, as the outlines and the
  grid do.
- **Side panels on a narrow window**: below 1280 px each takes its share at most — the left a fifth (240 px at 1080),
  the right a little more (302 at 1080, its tools need it) — from smaller leasts, and their tab strips are narrower
  (plitzi-ui 1.6.48): a laptop at 1080 px keeps ~540 px of canvas between two open panels, not ~350. The width kept is held
  again on a wide window. A branch's name in the graph shrinks with its row instead of running into its time.
- **The canvas's comment popover, tidied**: an internal note tints the field itself instead of framing it (the field
  keeps its width), its button reads "Note" and Resolve drops its check, so the thread's steps and the send button
  stay on one line; the new-comment box has no second border inside the popover; the thread no longer repeats the
  element its header names, and its status and bin sit centred side by side; "Approve for agents" is "Approve".
- **Tab rows never scroll** (ViewTabs): each tab is as wide as its words, sharing what is left, and in a panel too
  narrow for them all gives way and cuts its label short (the whole label in its title) — "Try the preview as" showed
  a vertical scrollbar, and Comments drew a sideways one over its tabs. Tabs at `xs` are tighter (8 px a side), so
  Threads, Review links and Settings fit a 320-px panel whole.
- **One copy button** (`CopyButton`): review links, a branch's and a review's client link, webhook URLs, the handover's
  Markdown and a resource's URL copy with the same button — its icon, "Copied" for two seconds, "Not copied" with the
  reason where the browser refuses. A review link's row puts its name and buttons on one line and what it holds under
  them, at the row's width.
- **Reviews' tabs are a word each** — Reviews, Rules, Team — and fit a 320-px panel whole ("Publishing rules" and
  "Team · 30 days" were cut short); the Team view says its span.
- **Branches in a narrow panel**: a branch's name in the graph ends in an ellipsis instead of being clipped (it shrank
  with a factor of 0.25, and an item left alone to shrink with less than 1 is given only that share of the room
  missing); the words after it give way four times as fast. The card's four steps fit a 320-px panel whole — a step
  still to come drops its circle there.
- **A row of many tabs in a narrow panel shows icons** (ViewTabs `icon`): where every label does not fit, the tab
  chosen keeps its label beside its icon and the others show their icon alone, named in their title — an element's
  tools (Style, Settings, Bindings, Motion, Interactions) and "Try the preview as" have theirs. With room, labels
  alone, as before.
- **The map's page cards keep their chips on one line**: every card is as tall as the others, and a second line of
  chips (Editing, Home, who may open it, its layout…) was cut at its foot; those that do not fit are counted at the
  end ("+2"), what they say in its title.
- **Nothing reaches the draft from inside a branch**: the builder says what it works on with every write
  (`x-plitzi-environment`, `WORKING_ENVIRONMENT_HEADER` in `@plitzi/sdk-shared/branches`), and on a branch the platform
  takes only what writes that branch's design — a write that names no environment (runtime variables, code, data,
  files, credentials) changed the draft from a builder open on a branch, and nothing said so. Refused with
  `NOT_ON_A_BRANCH` and the way back to the draft. The builder locks what is the draft's there too: the tenants' fields,
  the comments' settings, the publishing rules and uploading font files join the server code, the settings, the flags
  and the space's files; a Google family is not copied to the space from a branch. Its REST writes say it too (a font
  file uploaded, a family copied), and the platform refuses them from a branch.
- **Light and dark**: the new-variable form was a light card in the dark scheme, its labels unreadable; a page's search
  preview wrote its description in the scheme's colour on its fixed white.
- **Every author says their own why**: a person writes it in the builder as they keep a version (Save version) or
  publish one (Why? (optional)), the CLI takes `--reason "<why>"` on any command that writes the space (`space push`,
  `plugin upload`, `space snapshot`, `space publish`, `space rollback`), and an agent passes `reason` on
  `plitzi_publish` and `plitzi_rollback` as on every write. Kept with the change, version or release, and shown beside it
  in the Activity (`PublishActivity.reason`). Through the REST API it travels as `x-plitzi-reason`, URI-encoded
  (`CHANGE_REASON_HEADER`, `encodeReason`, `readReason` in `@plitzi/sdk-shared/history`), at most 200 characters, a
  reason that is no line refused with why.

