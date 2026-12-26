# A space's own tests

What a space must do, written in the space beside its pages and held wherever it ships. Element checks (unit tests)
and journeys (e2e tests) are records of its document (`schema.tests`). The builder, the CLI, the MCP and the server all
read them with the same functions of `@plitzi/sdk-authoring`. A snapshot and a publish wait for them.

## Two kinds, apart

| | Element checks — `tests.unit` | Journeys — `tests.e2e` |
| --- | --- | --- |
| What | One element of a page resolved for a state and its sources: whether it shows, an attribute, a style, a class's variant, a key of its state | What a visitor does on a page, from start to end — clicks, typing, keys, pages — and what must show as they go |
| Played | In node, no browser: `runUnitTests`, `resolveElement` | In a browser page: `runE2eTest(page, test, { origin })` — the builder's canvas and the server's test page with Plitzi's own player, the CLI with Playwright |
| When | On every save (the builder's view, `plitzi test --unit`), and with every version, publish and merge | On asking: the builder's canvas, `plitzi test`, `plitzi_test run`; and by the server on what is about to go out: § What they hold back |

A journey is not an interaction's flow (`flows: [[onClick(), …]]`): a flow is what an element does, and a journey is what
a visitor does across the page. An interaction's flow is tested end to end by a journey that clicks what runs it.

**Both at once.** A journey holds an element check where it gets to — `e2e.expectCheck('badge-counts')`: the check's
element resolved for the page's state and sources then, not the check's own `given.state` (the sources the check names
itself, a list's row, are laid over them). A rule written once is held at every point a whole flow reaches it. A
journey may also start with a state — `given: { state: { items: 3 } }`, set as the page opens — to reach a case
without the steps that lead to it. Both read and write the page's state bridge, `window.__plitzi`.

**Tags.** A journey may carry `tags: ['sign-in', 'phone']` — lower case words, each once (`e2eTestProblems` says one
that is not) — to tell a long list apart: the builder shows them as chips on each row, filters the list by one and
plays only those shown; `plitzi test --tag sign-in,phone` and `plitzi_test run` with `tags` run only the journeys that
carry one of them (no element check: they have no tags).

**Signed in, as a test account.** A journey plays as a guest, or `as` one of the space's test accounts —
`tests.accounts: [{ id, email?, roles? }]`, declared in the tests alone: no account of the platform's, no password,
the same document in every tier. Its roles are the space's visitor roles (`settings.visitorRoles`), chosen from them in
the builder, and what it may is what they give, as for a visitor (`rolesGrant`, worked out as it signs in); a role the
space removed since is warned (`test-account-role-gone`, `testAccountWarnings`) and gives nothing. Played as one, the
page shows that visitor: the auth source holds its details and a token no server takes (`test:<id>`), `can()` answers
by what its roles give, a page for signed-in visitors
opens, and signing out drops it. The API does not know it — what the page asks the API it asks as a guest — so a
journey with an account reads and moves, and never writes as anybody. Each runner signs the page in the same way,
through the bridge (`signInAs(account, path)`: signed in and moved to the journey's page in one render — a guarded
page opened first sent a guest to a sign-in, which is never drawn signed in), and again after every load (`goto`,
`reload`, `back`); the page the server plays them in asks for each page as that account, so what it is withheld or sent
is what that visitor would get; the SDK's `AuthContextProvider` lays the account over the session (`runtime.testAccount`,
`testAccountAuth` in `@plitzi/sdk-auth`), and says it is one (`testAccount`): a redirect off the site is not followed
for it, as that site would judge by a session the server holds. A journey whose page goes elsewhere as it is set up
fails, saying why, and the run goes on. `e2eTestProblems` says an `as`
no account answers and an id declared twice. A journey that starts where its visitor may not be is warned
(`journey-start-access`, `journeyStartWarnings`): a guest on a page for signed-in visitors is sent to sign in, and an
account whose roles lack a permission the page asks is kept out — kept when the door is what it checks. The builder's
canvas shows the visitor of the journey chosen before anything is played, its account signed in from the first frame.

```ts
import { e2e, unit } from '@plitzi/sdk-authoring';

tests: {
  unit: [unit.test({ id: 'badge-hidden', title: 'The badge waits for an item', element: 'basket-count', given: { state: {} }, expect: [unit.visible(false)] })],
  e2e: [e2e.test({ id: 'orders', title: 'A visitor orders a loaf', page: '/', width: 390, steps: [e2e.click('add-sourdough'), e2e.click('nav-basket'), e2e.type('order-name', 'Ana'), e2e.click('place-order'), e2e.expectText('order-thanks', 'Thanks, Ana!')] })]
}
```

The seed `corner-bakery` (in `plitzi-sdk-server`) carries seven element checks and eight journeys across five pages.

## One engine

- **Records**: `sdk-shared` `types/TestTypes.ts`; `SpaceSpec.tests` is authored and decompiled with the rest of the
  spec.
- **Read as written**: `unitTestProblems` / `e2eTestProblems`. They check ids, pages, elements, relations, widths and
  clocks. A page answered by the space's own 404 page (`type: 'notFound'`) counts as answered. `lintSpace` raises each
  problem as the warning `test-unreadable`, so a test the space no longer answers is said wherever the space was
  changed.
- **Played**: `runE2eTest` takes the page structurally (`E2ePage`): Playwright's page in the CLI, or a page in a frame,
  played by Plitzi itself (`createFramePage`, `testing/frame/` — below). What it runs in the page reads the page's window as it is handed (`view`), never a global: the canvas is
  called from the editor around it, and nothing is run from its text — the page Plitzi serves the builder on refuses
  `eval`, and the dev server and the e2e serve it with the same policy. Each step is played by `playE2eStep` (`testing/e2e/play.ts`), the one player of a journey's step
  wherever it comes from, which holds the CLI's lessons:
  - a press waits for hydration, then up to 3 s for what it presses to be shown (`awaitShown`), and is made once
    (`pressOnce`); a click that takes the page elsewhere did its work;
  - its failure is said from Playwright's log (`pressFailure`);
  - the page settles between actions;
  - an expectation is retried for its time, and says what it read;
  - a press acts on the copy a visitor sees (`shownCopy`): the first shown, or the one named (`id:2`, `id:last`), and
    says when the name matched several; one on the page and shown nowhere at this width is said so (`hiddenAtWidth`),
    apart from one not on the page;
  - a click or a hover lands on the element's centre, or on `point` — percent of its box, a marker a canvas draws;
  - `type` replaces what the field inside the element held (`fieldsOf`); a select is chosen from, and a date, a time,
    a colour or a range set whole (`giveValue`); a file field picks the file its text names — a small real file of that
    kind, built in the page (`sampleFile`, `pickFile`), so a server reading its first bytes answers as for a visitor's;
  - `scroll` brings the element into view, or with `dx`/`dy` scrolls its own content (and says when it did not move);
    `waitFor` waits 10 s unless it says (up to 60 s);
  - a drag presses a range at its thumb (`dragElement`); a click waits for what it asked the server (`answered`);
  - `beforeStep` and `signal` let a player pause, step and stop;
  - `space` is the document the journey's element checks are read from — each player passes its own: the builder's as
    edited, the server's draft, the project's space as authored.
- **Plitzi's own player** (`testing/frame/`), with no browser driver: it acts on a page in a frame of the same origin, by
  the events a visitor's hand makes, and does what a browser does by itself only for its own — an event a script makes
  tells the page and nothing more.
  - `createFramePage(driver)` is the page to act on; what differs between places is the driver: the builder's canvas
    (`Tests/studio/canvasPage.ts`), and `createFrameVisit`, a frame that goes from page to page.
  - The pointer (`pointer.ts`, `dragged.ts`, `capture.ts`): over, out, enter and leave as it moves, the focus a press
    gives, a range's thumb, HTML drag and drop, a pointer captured. CSS `:hover` (`hoverStyles.ts`): each rule that reads
    it is written again reading a mark, put on what the pointer is over.
  - Keys (`keys.ts`): Tab and Shift+Tab move the focus, Enter and Space press, characters are written, Escape closes a
    dialog.
  - A visit also holds the clock (`clock.ts`: `Date`, timers and frames of every page it opens), answers in the
    server's place (`network.ts`), loads again and goes back. Each page says its window before any script of its own
    runs (`testFrame.js`, inlined by the server for a tests' session alone).
  - Its limit is the platform's: what asks for a trusted gesture (the clipboard, full screen, a file dialog) is refused
    to it, and a page of another origin is not entered. `e2e/tests/server/preview/testPage.spec.ts` plays it in a real
    browser.
- **What a journey may expect** is `E2eExpectation` (`sdk-shared` `types/TestTypes.ts`), read in the page by
  `readElement` and judged by `expect.ts`: shown, hidden, words, how many, a field's value, whether it may be used,
  whether it is on, the page's address, its state, an attribute, a style, a position, an element check.
- **What a space lacks** (`suggestedTests`, `testing/e2e/suggest.ts`) is read off its document: pages no journey opens,
  forms none fills, pages for signed-in visitors no guest tries — asked of the router, never supposed. Each is a whole
  journey, valid as it is, and never a verdict: it sends no form, since what must happen then is the author's to say.
- **In words, the same for every surface.** `E2E_STEP_USAGE`, `parseE2eStep(s)` and `e2eStepText`
  (`testing/e2e/stepText.ts`) write a journey's steps as text — `click map 30%,60%; expect-text cart-count = 1` — and
  read them back as the same records. `plitzi test` and the builder's failures say a step in those words; the MCP and
  the builder write the records themselves.
- **The CLI's `--steps` are a journey's steps and its own.** `page play`, `shot`, `check`, `measure` and `outline` read
  a journey's words with `parseE2eStep` and play them with `playE2eStep`, naming an element their own way (`locate`: a
  name, a selector, a row, `ours => theirs`); a page command's own steps — `as`, `at`, `action`, `render`, `shot`,
  `frames`, `store`, `attribute`, `clock`, `wait`, `drag … hold`, `release` — are the CLI's alone. A script's
  `expect-*` step fails the command with what it read, as a journey's does.

## Who reads them

- **The builder — the Tests area** (`apps/builder/src/modules/Tests`). It calls a journey a **test**: three tabs,
  **Tests**, **Element checks** and **Test accounts**.
  - The list (`TestList`): how the tests stand in a line, a row each with its last verdict — the canvas's or the
    server's — and why, when it fails. One primary action, **Record a test**; **Play all** plays those shown, in turn,
    on the page (`PlayingAll`). A test pressed while they play, or its arrow in the list, shows its steps under it
    (`TestSteps`): each with the page as it was, and what failed. The one being played opens by itself and closes as it
    ends, and the list goes down with it until the person opens one to read. A row's ▶ plays its test where it is
    (`playListed`), after those pressed before it and with no pause: the row's steps and picture follow it
    (`LivePicture`), the page played on out of sight behind (`OffstageCanvas`). Under the list, **Suggested**
    (`suggestedTests`): each opens written, to be played and kept.
  - A test open (`TestView`): the page it plays on, and beside it its steps down a column, as sentences — each action,
    and under it the checks after it. **Play**, step by step, **Record**, **Check**; where it starts, its device, who it
    plays as, its state and tags are folded in **Settings**. A step's ▶ plays up to it and holds there. A step that
    failed says what was expected, what was found, and the page as it was when the server took its picture.
  - Recording (`studio/recorder.ts`). A press is written on the control that takes it — the button or the link, or the
    element whose flow listens — never on the words or the icon inside it (`stepOfEvent.ts`). The page is read before and
    after each step (`whatChanged.ts`), and what changed is offered as checks: the page it went to, what appeared or went,
    how many there are, words, a field, a button that woke up. It is read again as the page changes — a mutation, the end
    of a transition — never on a timer. Recording goes on from a test's end by playing its steps first.
  - **Check** picks an element without pressing it, and offers what may be checked of it.
  - An element is called by what a person sees of it (`elementNameIn`, `sdk-shared` `schema`): its label, its words, or
    its id when it has neither.
  - The pause between steps (250 ms) is set beside the page (`StepPause`), for one test and for all of them, mid-play
    too, and kept per person; 0 plays them at once.
  - A step's picture (`pagePicture.ts`) is the page itself, copied: its rules — those given from code too — and what is
    down to the end of its window, scrolled to the element the step is about. A small one is drawn in a frame once and
    made an image (`thumbnails.ts`) when the browser is idle, never while a test plays; one with a file its site does
    not let be read stays in its frame. The next one of a play takes the place of the one shown once it is drawn
    (`LivePicture`), never blank.
  - How each test went, step by step, and its pictures are kept in the browser (IndexedDB, `keptPlays.ts`), by space and
    by draft or branch: there after a reload, small pictures as images and whole ones packed, read as they are opened.
    Those of a test changed since — anything but its name and tags — or over a week old are deleted, as are those past
    the 300 tests seen last.
  - How a test went is of the space it was played on (`spaceFingerprint`): the pages it went through — those it was sent
    on from too (`pagesVisited.ts`) — and what every page shares: the settings, the layouts, the components, how each
    page is reached, the styles. Once any of it changes, whoever changed it, the test no longer says it passes or fails:
    it says **Changed since**, how it went before, and to play it again. A change to what is on a page it never went
    through, or to a class worn only there, leaves it as it was. One played on the server is of the whole space: the
    server does not say its pages. What the space does not hold — an API's data, a server action's code — is not seen:
    the week is for that. The gate of a publish is stricter on purpose: it plays every test on exactly what goes out.
  - Each play starts as a new visitor: the canvas is drawn again and the state emptied; the author's state comes back
    when the area closes.
  - And with none of the editor's session, as the server plays it — from the moment the journey is chosen, not only
    while it plays (`journeyOnCanvas`, `JourneyVisitor`): the page
    reads a guest (`guestAuth`: the auth source empty, `can` false), or the journey's own account, and its pages' access
    holds — the canvas otherwise leaves every page open for editing, and a journey that met a guarded page passed on
    the server and failed here. A session the journey signs in to is its own, and is read; the account is dropped when
    it ends.
  - **Test accounts** (a tab): who a journey plays as — added, edited (never its id: the journeys name it)
    and removed, saved with the tests; one a journey plays as is kept, naming it. Its roles are chosen from the space's
    (**Add a role…**), never typed; one the space removed since shows amber, said on its row. Each test says who it plays as
    in its settings.
  - Problems:
    - Read in the builder (`useTestProblems`), against the document as edited.
    - Said calmly where they are fixed: the tab, the row, the field (where it starts, its device), the step.
  - The canvas is the page as it is edited, never loaded again: a held clock, answered actions and a reload
    go to **Run on the server**, shown live as it plays: each row's verdict, and a card with the step and the page after
    it.
  - Each step keeps the page as it was (`studio/pagePicture.ts`): a copy of the canvas' document with nothing in it that
    runs, drawn small beside the step with its element ringed, and whole in the canvas' place once pressed
    (`PageAtStep`). One that presses something is seen before it does, any other once it is done. The server's plays
    bring theirs as images, shown the same way. In memory the oldest are let go first (`pictures.ts`).
- **The CLI.**
  - `plitzi test [id…] [--unit|--e2e] [--tag <tags>] [--url] [--json]`.
  - `plitzi test --suggest` writes the journeys the space lacks as source (`e2eTestSource`), and runs none.
  - `plitzi verify` runs them as its check `space tests`; with `--no-pages`, the element checks only.
  - Both go through `playSpaceTests` (`apps/cli/src/commands/project/spaceTests.ts`).
  - `plitzi page play --journey <id>` plays a journey first, its checks held, and reads or plays on from where it
    leaves the page (`commands/page/playJourney.ts`).
- **The MCP.**
  - `plitzi_test`: `list`, `suggest` (`suggestedTests`), `save` (those given laid over the list by id, the rest left),
    `remove` (`ids`), `set` (the whole list) — each refused as `SpaceSetTests` refuses —, and `run` (journeys on the
    draft through the server's runner). A journey's `steps` may be words, read by `parseE2eSteps`.
  - A batch that leaves a test unreadable says so in its warnings (`tools/shared/lintDraft.ts`).
  - The primer names the space's element checks and journeys by id and title, and the plan's counts.
- **The server** (`plitzi-sdk-server`):
  - `SpaceTests`, `SpaceSetTests` and `SpaceRunE2eTests`.
  - `SpaceTestsStanding`: how they stand on what is about to go out (§ What they hold back).
  - Played with no browser installed where the server runs (`createJourneyPlayer`, `@plitzi/sdk-mcp`): it mints a preview session for tests (`mode: 'tests'`,
    `DraftEntry.inspected`) of the draft, or of documents handed over (`JourneysAsked.token`), and the browser service — the one that takes the pictures — opens the page server's **test
    page** for it (`/_plitzi/tests`, `apps/server` `modules/ssr/testPage`; `404` without such a session) and passes on
    what it says of each step (`POST /play`). The test page holds the player and the space's document, and plays the
    draft's pages in a frame, which its own server alone may frame. A journey that could not be played, or did not end,
    is not run, with why — never passed.
  - On the pages of that session the SDK puts the state bridge on it with no panel or badge (`DevToolsContainer`'s `inspector`), so a starting state,
    `setState` and `expectCheck` play there as in the builder. A person's preview session never carries it.
  - A play asked for — **Run on the server**, `plitzi_test run` — is told step by step on the space's channel
    (`SPACE_TESTS_PLAYING`: the run, the journey, how far, the page after the step): every builder open on the space
    shows it as it plays; the run's answer is still the report.

## What they hold back

A space's tests are held to **exactly what goes out**, as a project's checks are held to a merge — never to the saving
of work (`plitzi-sdk-server`, `services/testGate`):

| Act | Its tests are played on | While they do not pass |
| --- | --- | --- |
| Saving a version | The version, once it is kept | It is kept, with how they came out noted on it |
| Saving one where a domain follows the environment's latest | The draft, before it is kept | Held: saving it there publishes it |
| Publishing on a domain, now or set for later | The version — or the draft, on a domain that shows every save | Held. One set for later waits for a play still going, and is not published if it ends failing |
| Merging a branch | The branch **joined with the draft**, what the merge leaves | Held. They begin as its review is asked, so whoever reviews it reads how they stand |
| Rolling back | — | Never held: it puts back what was live |

- **A content is known by its print**, a hash of its schema and style: the same content is played once, wherever it is
  asked about — a version of a draft that passed has passed. How it stands (`TestsStanding`,
  `@plitzi/sdk-shared/spaceTests`: `none`, `unplayed`, `playing`, `passed`, `failed`, `notRun`, what fails and what it
  said) is kept 90 days, and said live to every builder on the space (`SPACE_TESTS_STANDING`).
- **Element checks come first**: one that fails settles it, and no page is opened.
- **Held is refused with a code**: `SPACE_TESTS_PLAYING`, `SPACE_TESTS_FAILED` or `SPACE_TESTS_NOT_RUN`, the standing
  beside it. Journeys that could not be played are never taken as passed.
- **Whoever may publish or merge goes on by writing why** (`despiteTests`): it stays in the space's activity, in their
  words. A reason given over tests that pass is not kept.
- **Not counted** against the plan's plays of the month: only those asked for are.
- Where each says it: the builder's Publish, Save version, branch and review cards (`TestsGate`,
  `apps/builder/src/modules/Tests/gate`); `plitzi space snapshot` and `publish`, which wait for the play and take
  `--despite-tests`; `plitzi_publish` and `plitzi_branches`, which take `despiteTests`.

**What a version is played with.** Its own pages and styles, and the server half it froze: its actions, connectors,
functions and data. What they write goes where the draft's does — the draft's `kv`, tenants, jobs and topics — so
playing a version never touches what its visitors have. A request says so with its deployment's `version`
(`SSRSpaceDeployment.version`, `versionServed` in `@plitzi/sdk-kernel/deployment`): what is read, at the version; where
it runs, at the `environment`. A branch joined to the draft is played with the draft's: a branch carries none.

## Who writes them

Reading the tests and playing them in the builder is anyone's who opens the space. Writing them — and playing them on
the server, which counts against the plan — is the permission `spaceTests`: every role from **Can edit content** up,
and **Can test** (`spaceTester`), a QA's role that writes the tests and changes nothing of the space. Its agent saves
the tests alone over the MCP (`SSRGrant.canTest`); the builder shows the rest of the space read-only, and the Tests
area says, calmly, why a role that may only view cannot write them (`plitzi-sdk-server` `docs/workspaces-and-teams.md`
§ Space roles).

## What a plan allows

Element checks have no limit, and journeys play in the builder's canvas as often as anyone likes, on every plan. A
plan counts two things (`plitzi-sdk-server`, `services/entitlements/catalog.ts`; `validation/spaceTestsLimits.ts`):

- **Journeys kept per space** (`JOURNEYS_PER_SPACE`): Free keeps one, to try what a journey is; each plan up keeps more.
  A save that adds past it — the builder, `plitzi space push`, an agent's write — is refused, naming the plan that keeps
  more; one that keeps as many, or fewer, is always taken, so a space over its plan keeps and edits what it has. The
  builder offers no new test at the limit and says so calmly.
- **Journeys played on the server a month** (`SERVER_RUNS_PER_MONTH`, the UTC month), counted per journey played on
  asking. A play for a version, a publish or a merge is not counted. One play at a time per space: a second while one plays is told to wait.

Both are in the space's entitlements (`journeysPerSpace`, `serverRunsPerMonth`, and `moreJourneys` /
`moreServerRuns`: the plan that gives more) and on the pricing page. What is used of the month comes with the tests'
answers (`serverPlays`: used, of how many, the day it starts again), and the builder shows both in a line
under its tests, with the way to more.

## Left out

- **Flows unit-tested without a browser.** Their steps run in the SDK's components, across elements: emulating that
  runtime in node is a second SDK to keep in step. A journey tests a flow end to end; its server half (an action, a
  function) is tested as code.
- **Visual regression** (pictures compared against a baseline): `comparePictures` exists; a journey may add a
  picture expectation later.
- **Load and performance tests.**
- Open: whether a journey may play as an account the space does not own (the CLI's `as` works against a project's
  server; on the platform it would need the workspace's test accounts), and how long a run's frames are kept.
