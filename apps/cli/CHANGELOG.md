# @plitzi/cli

## 0.40.31

### Patch Changes

- 62041f0: ## Projects and self-hosting

  - **A project's scripts carry no flags of Node's.** `plitzi create` wrote Node's preload and a `--watch-path` for each
    folder into every `package.json`: unreadable, and left behind when Plitzi's changed. The scripts name a command now,
    and what Node has to be told is Plitzi's to know: `plitzi-server start`, `plitzi-server dev`, with `--inspect` for a
    debugger, `plitzi-server start --production` and `plitzi-server author`. The command is `@plitzi/sdk-server`'s, so a
    deployment installed without its development packages has it, and nothing in it needs a POSIX shell. `plitzi doctor` says
    a script that still carries them, and `plitzi upgrade --write` takes them out — a folder you added to the watch is
    kept, and a script with anything else of yours is left as it is.
  - **A folder of your own can restart the server while you develop**: `plitzi-server dev --watch src/panels`, as many as
    you need. The folders Plitzi has are watched when they are there, so `plitzi runtime add` no longer touches
    `package.json`.
  - **`build` is `plitzi-server build`**, and `.plitzi/build.ts` is gone. A package it has to leave to `node_modules` is named
    with `--external <package>`. `plitzi upgrade --write` changes the script and removes the file; one you changed stays,
    with the script that runs it, until you `--take .plitzi/build.ts`.
  - **`typecheck` is `tsc --noEmit`.** How it prints and where it keeps what it read are compiler options now, in
    `.plitzi/tsconfig.base.json`, which `plitzi upgrade` keeps current.
  - **A save in `src/adapters/` no longer authors the space again** besides restarting the server.
  - `plitzi-server` refuses a flag it does not know rather than passing it on: `start --prod`, mistyped, would have served a
    development server. The project's own arguments go after `--`.

- @plitzi/sdk-authoring@0.40.31

## 0.40.30

### Patch Changes

- 41c39a6: ## Server and functions

  - **A run waits for a store that pauses, instead of failing at once.** When the store behind `kv` stopped answering for a
    moment — a Redis whose disk stalled two seconds — every step that read it in that moment failed. It is asked again
    now, after a tenth of a second and then further apart, for some five seconds in all; past them the step fails as
    before, and an outage costs one wait, not one per command. A counter's `increment` and a `swap` are asked again only
    when they never reached the store. A deployment that knows when its store is back says it (`redis.back`, or the
    adapter's `back`) and what waits goes on at once.
  - **An attempt that is tried again is no longer counted as a failure.** A scheduled run that failed and went well a
    minute later counted as failed for good. Its record says `retried` now, its log line is a warning that says it is tried
    again, and the stats keep it apart: `retries` in `/_stats`, `plitzi_process_run_retries` in the metrics. Work whose
    last attempt fails counts once.
  - **The worker counts the jobs of the space's functions it runs**, as it counts its actions and routes. Only the runner
    did, so a total over both counted every other function twice: a total of what failed leaves the runners out.

- @plitzi/sdk-authoring@0.40.30

## 0.40.29

### Patch Changes

- d622b14: ## Server and functions

  - **A functions runner no longer keeps for good an invocation whose code could not be read.** When the platform could not
    read a space's functions — its storage not answering — it hung up, and the runner went on waiting for the code: each one
    held an isolate and its memory until the runner restarted, and a runner with enough of them turned every run away. Now
    the invocation ends as the platform goes away, or as its run is aborted, and its room is free at once. Upgrade the
    runners (and the spaces' runtimes); nothing else changes.
  - **One request's network error no longer ends the server.** A guarded request to a name with IPv6 addresses alone, from
    a network without IPv6, failed before anything was listening to it: the error was nobody's and took the whole worker
    down, every space's runs with it. The request now fails by itself, in the run that made it. And a server that closes
    with `closeOnSignals` goes on past a connection's error nobody caught, saying it in the log; any other uncaught error
    still ends it. A deployment with its own `uncaughtException` handler asks `isStraySocketError` there
    (`@plitzi/sdk-kernel/http`).

  ## Pages
  - **A page kept from guests as if it did not exist (`whenRefused: 'notFound'`) opens for a visitor whose session had
    expired.** The server found nobody and answered "not found"; the page renewed the session as it started, and stayed at
    "not found" until somebody reloaded it. Now the server is asked again, once, as soon as the session is renewed.
  - **What a visitor types while the page is still arriving is kept.** It was listened for once the whole document had been
    read: on a slow line, a name typed in the first field was gone when the page answered, and the form sent said "This
    field is required" over it. It is listened for from before the first field now, and so are taps and sends. A file
    picked that early is kept too: it was dropped.
  - **Signing out goes home without loading the page again.** The home's address often has a page for members too, and the
    page signed out of asked for both: the members' was refused, and home was loaded whole from the server.

- Updated dependencies [d622b14]
  - @plitzi/sdk-authoring@0.40.29

## 0.40.28

### Patch Changes

- cf1e8ea: ## SDK and builder

  - **`@plitzi/nexus` 1.5.2**, the store both run on:
    - What a listener writes while another write is being made is no longer lost, and a listener that fails no longer
      keeps the change from the others.
    - The state a site keeps in the browser is not deleted when something fails while it is restored.
    - A page with many elements does less when one of them changes: replacing one item of a map with a thousand paths
      watched takes 60% less, and mounting and unmounting them about half.
    - A plugin that uses the store needs no change. Everything the version fixes is in its
      [changelog](https://github.com/plitzi/nexus/blob/main/CHANGELOG.md).

- Updated dependencies [cf1e8ea]
  - @plitzi/sdk-authoring@0.40.28

## 0.40.27

### Patch Changes

- e3e155e: ## Builder

  - **Tests**: a test says **Changed since** only once something it goes through changes — a page it went to, or what
    every page shares: the settings, the layouts, the components, the styles. A change on another page leaves it as it
    was, where any edit of the space had every test played again. How the tests went before the upgrade is forgotten once.

  ## Self-hosted server
  - A space's `resolve` may answer a `version` (`{ environment, revision }`) beside its environment: the actions,
    connectors, functions and data of that version run in the environment the request is of, whose `kv`, tenants and jobs
    they write. It is how a version is tried before it is published; Plitzi plays a version's tests with it.

- Updated dependencies [e3e155e]
  - @plitzi/sdk-authoring@0.40.27

## 0.40.26

### Patch Changes

- d926f4f: ## Builder

  - **Stop** ends a test at once, also while a check is still looking for what it expects: it waited up to 3 s more, and
    the test then read "Fails". What it had not found yet is said as not run, and the test as stopped.

  ## Authoring
  - `runE2eTest`'s `signal` stops an expectation still looking, not only the step after it.

- Updated dependencies [d926f4f]
  - @plitzi/sdk-authoring@0.40.26

## 0.40.25

### Patch Changes

- a553506: ## Builder

  - A dialog taller than the window scrolls inside, with its title and its buttons always on screen.
  - A button whose label mixes words and a value (`Revoke and delete 3`) draws the whole label, with plitzi-ui 1.6.57.

- Updated dependencies [a553506]
  - @plitzi/sdk-authoring@0.40.25

## 0.40.24

### Patch Changes

- 2fcece6: ## Builder

  - **A space's own tests hold back what visitors get, not what the team saves.** Saving a version no longer fails because
    a test does: the version is kept, and the list of versions says whether its tests pass. **Publish** and merging a
    branch wait for them, played on exactly what goes out — the version, or the branch joined with the draft.
  - The publish sheet, **Save version**, a branch's card and its review show how the tests go as they are played, name the
    one that fails and what it found, and play them again.
  - **Publish anyway…** and **Merge anyway…** go on without them, once the person writes why: the space's activity keeps
    their words.
  - Where a domain always shows an environment's latest version, saving one there publishes it, so it waits for the tests
    as a publish does.

  ## CLI
  - `plitzi space snapshot` keeps the version whatever its tests come to, and says how they stand.
  - `plitzi space publish`, and a snapshot a domain would show at once, wait while the tests are played.
    `--despite-tests "<why>"` goes on without them.

  ## MCP
  - `plitzi_publish` and `plitzi_branches` (`merge`) answer `SPACE_TESTS_PLAYING`, `SPACE_TESTS_FAILED` or
    `SPACE_TESTS_NOT_RUN` when the tests hold them back, and take `despiteTests`: why the person goes on without them.
    `compare` says how the tests stand on the branch joined with the draft (`tests`).

  ## Shared
  - `@plitzi/sdk-shared/spaceTests`: how a space's tests stand on one content of it (`TestsStanding`), read and said the
    same way everywhere; `failuresOfProblems` says the tests written wrong, each once and by its title.
    `SPACE_TESTS_STANDING` says it live on the space's channel.

- Updated dependencies [2fcece6]
  - @plitzi/sdk-authoring@0.40.24

## 0.40.23

### Patch Changes

- 4e1a476: ## Server

  - **A space's own tests are no longer sent to whoever visits it.** They travelled in the document every page reads, with
    the names of its test accounts: a few kilobytes no visitor has a use for. The builder, the CLI and a test's own
    session read them as before.

- @plitzi/sdk-authoring@0.40.23

## 0.40.22

### Patch Changes

- 60defa0: ## Builder

  - **The panels on the left are in two places, by where they open.** Above, what opens beside the page: Elements, Layers
    and Pages; Assets, Variables and CSS; State and Usages. At the foot, what takes the canvas's place: Map, Sketches and
    Tests; Server, Handover and Settings. Both stay in sight on a small laptop's window.
  - A role that may not use a group of panels no longer sees the ones around it run together, with no line between them.
  - **A credential of your own values can be saved again** (API, CMS or secret): the empty row that adds a value was
    required by the browser, which refused the whole form. Each value is now kept as it is typed, unseen until you show it,
    and two of one name, or one with no name, are refused saying which.
  - A connector whose save is refused, and a variable whose name is taken, keep their form with all that was typed.
  - **A class takes a variable of its own again**: the inspector's Variables had lost the button that adds one.
  - Credentials that could not be read say so, instead of "No credentials yet".
  - **A sketch goes on being saved after the network drops for a moment**: one write cut stopped every one after it until
    the builder was loaded again. What could not be read is read again as the browser is back online.
  - Following someone who uploads files opens Assets at its files; it opened nothing.
  - The canvas is sized with its room in one step as a panel opens or the window changes, and no longer reports a
    `ResizeObserver loop` error each time.
  - **Fonts**: the weights of a Google font, and the button that adds it, say what they are — they were drawn blank. A
    family without a 400 is no longer asked for one, which loaded none of it; a file uploaded twice for the same weight
    takes the place of the first; and a font counts every
    rule that uses it, through a variable too: one that every heading took that way was said not to be used.
  - **Trying a task takes a list again**: a new line, or a comma between elements, vanished as it was typed. A `number`
    param has its field, and a choice with none made says so. A new task cannot take the name of one there is.
  - **A deploy hook's address stays on screen until you leave the domain**; protecting the domain took it away. Two
    response headers of one name, or a value with no name, are refused instead of dropped.
  - A notice about a branch's thread opens it on its branch.
  - What could not be read or done says so, instead of looking empty or done: the inbox's marks, following, webhooks and
    their deliveries, review links, a domain's DNS, and a copy the browser refused.

  - **Tests is new: record a test by using your page.** Press _Record a test_ and do what a visitor would. Each step is
    written with the name of what you pressed, and the builder offers what it changed as checks — the page that opened, what
    appeared, a number that moved — a press away. _Check_ picks anything else on the page and offers what may be true of it:
    its words, how many there are, what a field holds, whether a button can be used.
  - The list says how each test stands and, when it fails, what was found — a run on the server's verdicts too, which used to
    leave every row as if nothing had been played. A test opens beside its page, its steps in a column, and a step that fails
    says what was expected and what was found.
  - **A test reads as pictures.** Each step shows the page as it was, with what was pressed or checked ringed; press it and
    that page stands in the canvas' place, one step at a time. The list shows where each test ends — or broke — and a mark
    for each step, as far as it went. A run on the server brings its pictures too, in the same place.
  - **A test starts as someone who was never there**: a form kept what the test before it had typed.
  - **Suggested tests**, written from your pages: those no test opens, forms none fills, pages for signed-in visitors that no
    test tries as a guest.
  - **A press is recorded on the button or the link**, not on the icon or the words inside it: changing the icon broke the
    test.
  - **Tests play in the builder again.** Every one failed at its first step, and Tests opened on _Failed_, wherever
    the builder is served with a content policy that refuses `eval` — Plitzi's own among them. They run no script from its
    text any more.
  - **A test does more on the canvas.** Tab moves the focus, Enter and Space press, a menu that opens on hover in CSS alone
    opens, a press lands where a visitor's would, and what is dragged and dropped is.
  - **The canvas answers as the page does.** A link that also runs a flow goes where it leads, a page's keyboard shortcuts are
    heard, a ticked box hands its flow `true` or `false`, and a menu closes with Escape and stays open while it is used.
  - **A test that plays as a guest stays one** when an API refuses it: the page went on as you, signed in.
  - **See the steps of any test without opening it**: press one while they all play, or its arrow in the list — each step, the
    page as it was, and what failed. The one being played opens by itself, closes as it ends, and the list goes down
    with it. **Pause between steps** is set beside the page, for one test or all, while they play too; 0 plays at once.
  - **Play a test from its row**: its ▶ plays it in the list, its steps and its picture followed there. Press more and they
    wait their turn; open it for the page and every step.
  - **The pictures of the tests are there at once**: each is made a small image the first time it is drawn, instead of the
    whole page drawn again each time the list or a test is opened. They show the element of their step wherever it is on the
    page, with its ring where it was.
    How each test went, step by step, and its pictures are kept in the browser and there again after a reload — for a
    week, or until the test changes. Once the space changes, a test no longer says it passes: it says to play it again.
  - The picture of a test being played no longer blinks: the next one takes its place once it is drawn.
  - A test played on the canvas no longer changes how the page looks: the rules written for its pointer said again what the
    elements are at rest, over what overrides it — a violet button turned grey, and text broke its lines elsewhere.
  - Tests opens on your tests at once after a reload, instead of an empty list first.
  - **You are no longer signed out while you work**, with one tab open or several (see Server).
  - **Choose which fields of a CMS reach your pages.** A connector has _Fields sent to pages_: all of them, as until now,
    or only the ones you tick. The form reads a few records and lists their fields, each with a value, so none is typed by
    hand; when the API does not answer, it says what to look at.

  ## SDK
  - **A form sent while its page is still loading keeps what was typed.** Typed before the page was ready and sent as it
    became so, a sign-in answered "This field is required" over two filled fields, or did nothing at all.
  - `@plitzi/sdk-shared` is where the generic helpers live (`pick`, `isEmpty`, `debounce`, `throttle`, `snakeCase`,
    `upperFirst` and `cloneDeep` join `@plitzi/sdk-shared/helpers`), and what is read of a Markdown document
    (`@plitzi/sdk-shared/markdown`). `sdk-auth`, `sdk-interactions`, `sdk-navigation`, `sdk-plugins` and `sdk-schema` no
    longer install `@plitzi/plitzi-ui`.

  ## CLI, authoring and MCP
  - **An agent saves one test without sending back the rest** (`plitzi_test`): `save` adds tests or replaces those of the
    same id, `remove` deletes some, and a journey's steps may be written in words, as the CLI's.
  - **A journey can expect more**: how many (`expectCount`), what a field holds (`expectValue`), whether a control may be
    used (`expectEnabled`, `expectDisabled`) or is on (`expectChecked`, `expectUnchecked`), and where the page is
    (`expectPage`) — in the spec, in `--steps` and `plitzi test`'s words (`expect-count row 3`), over the MCP and in the
    builder.
  - **A step waits for what it presses to be shown**, up to 3 s: a button that comes with an answer of the API was refused at
    once as hidden.
  - **The tests a space lacks, written**: `plitzi test --suggest`, `plitzi_test { action: 'suggest' }` and `suggestedTests`.
  - An address with a page for guests and another for members no longer warns that a guest's journey starts where a guest
    may not be (`journey-start-access`).

  ## Dev tools
  - Choosing a component in the render tracing's lists no longer closes the panel with an error in the newest browsers.

  ## Server
  - **One session, renewed once.** Two tabs, two sites of a domain, or the builder and its page each renewed the session with
    the credential they held; the second carried one just replaced, was refused, and signed the person out everywhere. A
    renewal is now one per page, one tab at a time, and `/auth/refresh` falls back to the session the browser holds.
  - **A space's journeys play on the server with no browser installed beside it.** The page server draws the draft and the
    page that plays it, and the browser service — the one that takes the pictures — opens it: `createJourneyPlayer`
    (`@plitzi/sdk-mcp`), given the preview client and the service's address. The service needs its `POST /play`.
  - A journey that plays as a test account is drawn as that account from the first page: a page for signed-in visitors, or
    one that asks a permission the account's roles give, comes with what it holds — it was sent empty, as to a guest. The
    account still holds no session: what a page reads, it reads as a guest.
  - What fades in as it is scrolled to is pressed where it is, and a page with animations that go with the scroll no
    longer costs three seconds a step. Nor does one with a decoration that moves for ever: it is no longer waited for.

  ## Security
  - **A connector's `fields` decides which fields of a record leave the server.** A list read its records whole, so a
    field no page showed — an author's email, an internal note — was still in the page's data. With `fields`, only the ones
    it names are sent, whatever reads them; without it, every one is, as before. **If a connector of yours already has
    `fields`, look at it**: it only gave each its type, and now a field it leaves out no longer reaches the page. The Space
    check names the bindings that would be empty, and `plitzi upgrade migrations` the connectors of a project. The answer
    of a write to the browser follows it too; a server action goes on reading the records whole.

  - **A binding can no longer write into what every object inherits.** Its target, or an `arrayMap`'s, named `__proto__`
    was written there: in a server that draws several spaces, into the objects of them all. Such a path is now no path.
    Upgrade a server that serves spaces of people you do not know.
  - `sameSecret` (`@plitzi/sdk-kernel/secrets`) is the one way a secret, a signature or a code a request brings is compared
    with the one kept: in constant time, whatever their lengths. Each reader had written its own.

- Updated dependencies [60defa0]
  - @plitzi/sdk-authoring@0.40.22

## 0.40.21

### Patch Changes

- 2f9d3fc: ## Redirects

  - **A link to an address that moved is no longer said to be broken**: `page-path-unknown` had it land on the 404 page
    while the space's redirect opened the page. Links still written to an old address are one suggestion,
    `link-to-moved-address`, naming each address, where it goes now and the links to change.

  ## MCP
  - **`plitzi_apply` with `dryRun` refuses what the plan keeps none of** — data files and functions on a plan without
    storage —, naming the plan, as saving does. It answered that the file would be written.
  - **`plitzi://data/{env}` answers `available: false`** where the plan keeps no data and the space has none left to read.

- Updated dependencies [2f9d3fc]
  - @plitzi/sdk-authoring@0.40.21

## 0.40.20

### Patch Changes

- b7b1dbc: ## Redirects

  - **A space sends its old addresses to where their pages are** (`settings.redirects`): `{ from, to, status? }`, `to` a
    page's id — which it follows when the page moves again —, an address or another site's. 302 unless `status: 301`;
    `/blog/{{slug}}` and `/old/*` take many at once, and the visitor's `?query` goes along. A page always wins over a
    redirect from its address. The server answers before drawing anything, and a link inside the site goes straight there.
  - **Moving a page adds its redirect by itself**: its address, its folder, its folder's address or the home, in the
    builder and over the MCP, which say it as they do it, with the way to have none. A branch's are
    added as it is merged.
  - **Builder**: Settings → Redirects lists them, adds, edits and removes them, and says what keeps one from working. The
    Pages panel marks each page that receives any. A page's address is saved with Enter or on leaving the field, no longer
    at each letter.
  - **MCP**: `upsertRedirect` and `deleteRedirect`, and `redirect: 301 | 302 | false` on `upsertPage` and `upsertFolder`.
  - **Authoring**: `redirects` on the space, kept by `push` and `pull`, and warned of when one goes nowhere, comes round,
    is written twice or is covered by a page. `plitzi space push` says which addresses it left with nothing leading on.

  ## Self-hosted server
  - **A project's terminal says what to improve once, with its fix** (`@plitzi/sdk-server`): a list at its foot — what it is,
    where, how often, what to change — in place of lines said again and again. Outside a terminal each is one line. Log
    lines carry the time; `--verbose` adds the trace.
  - **The banner says the rest**: what `served as production` changes and the address to register with OAuth providers were
    loose lines under it. Each network address is on its own line.
  - **WebAssembly is allowed with one word**: `security.contentSecurity: { 'script-src': ["'wasm-unsafe-eval'"] }` adds it to
    what the page's scripts may do. It used to turn them into a list, which stopped other scripts.
  - **Fixed**: `UnsupportedWarning: The provided connection header is not valid` on every live stream over HTTPS; the
    addresses of a virtual machine or a container are neither offered to open nor missed in the certificate; `NODE_ENV is
unset` told whoever was developing with `devMode: false` to start in production.
  - `serverLog.advise` (`@plitzi/sdk-kernel/log`) for a deployment's own.

  ## CLI
  - **`plitzi doctor` reads the running server**: what it says to improve is under `server`, with its fix. Every error and
    warning of the doctor now has a `fix`.
  - **A new project starts with nothing to improve**: the welcome space has its maintenance and unavailable pages, and every
    template a picture for its shared links (`public/assets/share.png`), to replace with your own.
  - **`plitzi create --template catalog` starts again**: since 0.39.44 its copy left out `pages/standalone.ts`, which its
    space imports. A project made since then needs that file: create another and copy it.
  - **A file the space names and the site does not have is said** (`site-file-missing`): `favicon`, `shareImage`, `seoImage`,
    an image, a video or a `.json` query naming what `public/` lacks — its capitals too, which macOS forgives and Linux does
    not. The project's author, its terminal and `plitzi verify` say it; `publicFiles` (`@plitzi/sdk-authoring/node`) reads
    the folder for a script of your own.
  - **`plitzi doctor` follows the space's imports in a project with no server too**: a file one names and the project does
    not have is `import-unresolved`, as it was with a server.
  - **`plitzi page check` and `verify` say how to fix what they found**, each code once under the pages (`fixes` with
    `--json`), and `plitzi explain <code>` the same.

  ## Builder
  - **Sketches name each shortcut as the keyboard has it** (`@plitzi/plitzi-builder`): on Windows and Linux its menu,
    ⌘K, tooltips and confirmations say `Ctrl+Shift+G`, `Del` and `Ctrl+Z`, where they showed a Mac's `⇧⌘G`, `⌫` and `⌘Z`.
    Saving in the Data and Functions panels says `Ctrl+S` too. The keys themselves are the same.

- Updated dependencies [d9ea689]
  - @plitzi/sdk-authoring@0.40.20

## 0.40.19

### Patch Changes

- 806b053: ## Agents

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

- @plitzi/sdk-authoring@0.40.19

## 0.40.18

### Patch Changes

- a7e8290: ## Server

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

- @plitzi/sdk-authoring@0.40.18

## 0.40.17

### Patch Changes

- 446b41a: ## Builder

  - **The keyboard shortcuts name the key a Mac has**: Measure distances says Hold Option there, Hold Alt elsewhere.

  ## Server
  - **The README says how a failure is answered** (`failureOf`), what `metering.meter` may decide of a request
    (`unavailable`: a 503 for the page and for a refresh of its data), and that a template of your own marks what it writes
    in the head from the page (`data-plitzi-head`).

  ## Agents (MCP guide, skills)
  - **The README gives `schema.save` and `style.save` as they are**, with the document as the agent read it (`read`): an
    adapter that saves the whole document takes back what people saved while the agent worked.
  - **The feature flags' reference names the builder's State panel**, which it still called the State Manager.

- Updated dependencies [446b41a]
  - @plitzi/sdk-authoring@0.40.17

## 0.40.16

### Patch Changes

- cec5388: ## Shared

  - **A page never sends a visitor round in a circle**: two pages for members that named each other as where a guest goes, or one that named itself, were followed until the browser gave up. `matchRoutePath` answers `accessDenied` there.
  - **A folder can go inside one made after it**: `validateSchema` looked for its parent among the folders before it and refused the move. Folders inside each other in a circle are a problem of their own (`FOLDER_CYCLE`).
  - **A space's settings are held to what reads each** (`settingProblems`): a text saved as the settings themselves, or a
    list where a text goes, is found wherever a space is checked.
  - **`SpaceBranchMerge` takes no `choices`**, nor does the `merge` of `authoring.branches`: an update settles a branch's
    conflicts, and `BranchComparison.approved` is false while it has any.
  - **An action keeps its own name when its trigger is titled with its id**, as an agent writes one: runs and lists said
    "start".
  - **Plitzi's icon is named by its drawing**: the tab of a space that names no icon points at
    `/_plitzi/favicon.svg?v=<fingerprint>` (`DEFAULT_FAVICON`), the fingerprint of the mark's own drawing
    (`PLITZI_MARK_VERSION`). A new mark is a new address: after the mark was drawn again, a CDN's edge and the browsers
    kept showing the old one for a day under the address it always had. `DEFAULT_FAVICON_PATH` is the address alone.

  - **A change made to a document as it is now**: `stepSchema`, `schemaClashes`, `readEntries` and `mergeValue`
    (`@plitzi/sdk-shared/history`), `stepStyle` and `styleClashes` (`@plitzi/sdk-style`). They do what a change did, part
    by part, to a document others went on changing, and tell which parts somebody else changed since. `SpaceUpdateSchema`
    and `StyleUpdate` take those `entries` in place of the whole document: a GraphQL server of your own reads them with
    `readEntries`.
  - **Two versions of a document made from one are joined**: `joinSchema` (`@plitzi/sdk-shared/history`) and `joinStyle`
    (`@plitzi/sdk-style`) take the version both started from and the two, keep what each did, and ask which stays of what
    both changed. The tree they give is always whole. `BranchConflict` says what each side left (`inDraft`, `parts`,
    `draftBy`), and `BranchComparison` what would need fixing once joined (`breaks`).
  - **A GraphQL server of your own has to follow**: `SpaceUpdateElement`, `SpaceUpdateElements` and `SpaceUpdatePage` take
    `before`, the element as it was, so that only what was changed is saved. `SPACE_BRANCH_CLOSED` carries `createdAt`,
    `STYLE_UPDATED` the fonts, and `SPACE_ROLLED_BACK` is new. An added element whose name is taken is refused with the code
    `NAME_TAKEN`, which the builder answers by giving it another.
  - **A single CSS value somebody else sets arrives live**: the event was held to a whole class and dropped.
  - **An element moves from where it is now**, not from where whoever moves it last saw it: moved by two people, it was left
    in two places.
  - **A cookie that does not decode is skipped**: one another site of the same domain wrote (`100%`) answered every page
    and sign-in with an error. `cookieFromHeader` reads one, the first of two with a name.
  - **A page whose address has accents, spaces or an emoji opens**: the browser asks for it encoded, and it matched no page.
  - **What a change did is said in words**: “Changed sub type of heading”, not the property's name in code.
  - **`AssetPickerContext`** (`@plitzi/sdk-shared/builder/contexts`): what an element's settings ask the space's files
    through. A plugin's settings may use it for any address of an image or a video.
  - **An export says which files it could not read** (`filesUnread`) instead of leaving them out in silence, and `plitzi
create --from` repeats it.

  - **A style is written only by names that are its own**: `StyleMap` refuses a width, a category, a class or a variable
    called what every object already has (`__proto__`, `constructor`) and a value that is no variable's. One such name,
    written through, stayed in the server's memory and broke every request after it until a restart: **if you run your own
    server, update**. `isStyleVariableValue` tells a value.
  - **An element sent without its definition or its attributes is refused**, and `validateSchema` says it instead of
    failing on it.
  - **A page address too long to be one matches nothing**: at some thousands of letters it failed for every page of the
    space.

  ## SDK
  - **An image nobody gave a picture draws nothing to a visitor**: it keeps its room, without the builder's grey box. One
    whose picture failed still shows it.
  - **What a tenant has not set is empty on its pages**: `{{ tenant.brand.logo }}` in an image drew an address with the
    braces in it. In the builder, with no tenant tried, a template still says what it will read.
  - **A link to a section of the page on screen lands at once**, however it says to scroll (smooth, centred): with view
    transitions on it waited a second for a transition nothing ended, with server data it asked for the page again, and
    under maintenance or in a widget it went nowhere.
  - **A page left open for days stays live**: its realtime channel closed for good on a server that answered 5xx — every
    release of it — and never noticed a connection lost while the computer slept or the network changed. It asks again in
    each, and opens a stream anew that has gone silent. `refreshSeconds` asks at once when a page is shown again behind its
    time, instead of a whole interval later.
  - **A date told as an age by a binding (`dateConverter` with `asAge`) reads the page's clock**, as `|ago` does: the
    server and the browser say the same, and it moves on each minute while the page is open. It read each machine's own
    time, so a page drawn as the minute turned was thrown away and drawn again in the browser.
  - **A field that takes the focus as it is shown takes it every time**: in a panel that hides with a transition, opened
    again as that transition ended, the browser refused it without a word and what was typed went to the page behind. A
    modal and a dialog ask for it the same way.
  - **A notification's styles come with the SDK's stylesheet** instead of being written into the page as the first one is
    shown.

  - **An open dropdown keeps the page's text**: its menu is drawn at the root of the space, above everything, and took the
    browser's font there — a menu in Times on a page in another. It has the font, size and colour of where it is written.

  - **Removed, as nothing used them**: from `@plitzi/sdk-shared` `hexToRGB`, `isRefusalCode`, `isStyleCondition`,
    `isConsentCategory`, `SKETCH_EVENTS`, `getCacheStats` and the `SpaceCloneElement` operation with its event (a clone is
    an added element); from `@plitzi/sdk-schema` `assertSchemaValid` and `isSchemaValid` (`validateSchema` answers both);
    from `@plitzi/sdk-style` `selectorToString` and `cssToSelectors`; from `@plitzi/sdk-authoring` `getTransformer` and
    `suggestTransformer`; `emitWithResponse` of the event bridge.
  - **The notice of a site past its plan names no period**: it said “monthly”, and Free's allowance is a day's.
  - **A notification's words stay clear of its close button**: a long one ran under it on a phone. A space's own
    `notifications.padding` still holds, so leave some 30px on its right.
  - **A form says it was sent only when the server says so**: a page put in between (a hotel's Wi-Fi, a proxy) answers 200
    to everything, and the visitor read "sent" with nothing kept. The call is now kept for later, as with no server.
  - **What is typed in a form a flow sends never goes in the address**: sent by the browser before the page's code was
    there, an email ended in the history and in the servers' logs.
  - **A tab named with what does not decode** (`#100%`) no longer breaks its page.
  - **Your classes always win over Plitzi's own styles for its elements**: a rule of the SDK's could beat a class of the
    space's by being more specific.
  - **An element with nothing in it is drawn at a size one can see and press** while editing, and takes none on the page.

  ## Server
  - **A refresh of server data is held back when the page would be**: where `metering` answers `unavailable`, `/_rsc` answers
    503 with its words, uncached, and resolves nothing. A page left open went on spending what its site had no more of.
  - **Without Redis, what needs it is answered 503**, as passing, instead of a 500 (`redisClientOf`).
  - **A MySQL that hangs is answered 503 too**: Prisma's MariaDB adapter keeps why under an error with no code of its own,
    and `failureOf` reads it there.
  - **What fails is answered on purpose** — `failureOf` (`@plitzi/sdk-kernel/http`), the one reading of whatever was
    thrown: a refusal in its own words, a store out of reach as a 503 that says to try again (`Retry-After`), a value no
    column takes as a 400, and a defect as a 500 that carries only a `reference`, the same one its log line has. The
    dispatcher, `/auth`, single sign-on, OAuth, `/_rsc`, `/_plitzi/space.json` and webhooks answer through it.
  - **An account's id that is none answers 404** in the accounts' administration, and a negative page of them the first.
  - An adapter's own refusal keeps its words when its error carries a `status` under 500 or an `extensions.code`; the words
    of any other error go to your log alone.
  - **A page with no title of its own is called by its name and the site's** — `Menu — Café Lumen`, the home by the
    site's alone (`settings.siteName`) — in the tab, in a search result and in a shared link, on the server and after
    every move in the browser. It said “Plitzi App”, which is left for a space that names neither. A deployment's
    `templateProps.title` still goes first.
  - **Each tag of a page's head is there once**: the browser added its own beside the ones the server had written — the
    title and picture of a shared link, the description, the icon — and the first page's stayed as the visitor moved on. It
    writes over them now, those marked `data-plitzi-head`, and a page with its SEO off keeps the site's name, icon and
    picture too. A template of your own marks the tags it writes from `head` and `structuredData` the same way, or they
    are repeated as before.
  - **A header a response cannot carry is refused as it is saved**, naming the character (`“`, `❤`): kept, it answered
    500 to every request of that domain. A Content-Security-Policy source with a `;` or a `,` is refused too — it would
    write a directive of its own.
  - **`https` turned off on a domain sends no HSTS**: the server's own header went out all the same. A stage takes a
    header back with `res.removeHeader(name)`, new on `SSRResponseHelpers` and `RawResponse` — a response of your own
    needs it, and so does what is handed to the OAuth routes (Express has it).
  - **Listing `style-src`, or `default-src` alone, keeps the page's own styles** — its fonts, a tenant's colours, an
    element's `style`, a plugin's stylesheet: enforced, the page was drawn without them. `'none'` is refused for
    `style-src`, as it is for `script-src`.
  - **`createOidcProvider` and `discoverOidc` take `outbound`**, for an issuer a customer writes: its requests keep to
    the public network, but for the origins named.
  - **A malformed address (`//[`) is answered 400 by a functions runner and a space's runtime**, instead of stopping the
    process.

  - **The icon under its fingerprint is kept for good** (`Cache-Control: public, max-age=31536000, immutable`); asked
    without it, or by an older one — a page cached from before — it is today's drawing, kept for a day as before.

  - **`plitzi page` keeps serving after an address that does not decode** (`100%.png`): it answers 400 instead of ending
    the command.
  - **A step's param written as an object has its templates resolved**, each value of its own type, as the browser's flows
    do: `flow.output` with `values: { total: '{{ step.total }}' }` answered the template itself. `resolveStepParam`
    takes any value.
  - **A trigger's `input` kept as an object is refused**: it read as no fields at all, and what a visitor sent was dropped
    without a word. It is JSON text.
  - **A visitor's malformed cookie is not an error**: the page is answered without it.
  - **A function that waits for what never comes is ended** by the clock of its own code, saying so, instead of holding its
    runner's place until the request's limit.
  - **`/_action` with an `actionId` that is no text is refused (422)**, where it answered 500.
  - **A picture of a space's 404 page is not read as a page that failed**: looked at by name, it answers 200. Its visitors
    still get a 404.

  - **`/revoke` answers a token that is no text as it does any other**: it was a 500. Every field the OAuth routes read is
    text or was not sent.

  ## Authoring
  - **`redirect-loop`** refuses pages that send a visitor they are not for to each other, or to themselves.
  - **`setting-value`** refuses a setting written as another thing than what reads it takes, and **`setting-unknown`** warns
    of one nothing reads.
  - **A field a connector does not have is said** (`connector-field-unknown`): a read of `item.values.prices` is held to the
    `fields` its manifest declares, with the nearest one — in the builder's Space check, for an agent and with
    `connectorFields` in code. A connector that declares none is held to nothing.
  - **An attribute written beside `attributes` is told where it goes**: `subType` on a heading was answered with "did you
    mean `type`?".
  - **A sketch's page converts as a page of the space should be**: its largest heading is its `h1`, a row or a grid that
    does not fit a phone stacks there, the empty board under it is no padding, and no id is one the space already has.
  - **A page fed by a connector says when it reads what its provider does not publish** (`connector-answer-path`): a
    connector gives `records` — each `{ id, values }` — or `record`, never the service's own shape. Bound to that, the page
    was drawn empty and nothing said why.
  - **An element's own field written among its `attributes` is told where it goes**: `runtime: 'server'` beside them.
  - **An action made in the builder or by an agent comes out as code**: `defineAction`'s steps and ways in take a `title`,
    and the answer is read whatever its step is called. Each such action used to stay JSON in a project.
  - **An element written by its type alone is called as the builder calls it** — "Heading", not "heading" — so a space
    taken out as a project no longer names every element an agent wrote.
  - **A step reading an earlier one without its name is refused** (`template-step-unnamed`): `{{ values.email }}` after a
    submit is empty, so the form posted blanks. The refusal says the name to write: `{{ sent.values.email }}`.
  - **A flow that says it worked without asking is warned of** (`action-outcome-unread`): a flow goes on after a step that
    failed, so a notice or a redirect after `runServerAction` told visitors "Booked" over a refused booking.
  - **A link's `href: '#plans'` is held to a section of its page**, as `hash` already was (`anchor-missing`,
    `anchor-invalid`): such a link went nowhere and nothing said so. A space with one says it in its problems and is not
    published until the section has that `anchor`; what a page draws out of sight (a plugin, raw markup, data) is never
    refused.
  - **Every problem somebody can meet without writing code is said in plain words too** (`plain: { title, text }` on what
    `spaceIssues` answers): what a visitor meets and what to do, before the code and what to write instead.
  - **An empty page is not asked for its `main`** (`page-without-main`): there is nothing in it yet.
  - **A style variable's name may start with a digit** (`2xl`, `3xl`): every place that takes one now reads the same rule
    and suggests a name it accepts. The MCP deletes a token kept under a name it would refuse.
  - **`tw()` in Tailwind v3 draws the reset's border colour per breakpoint**: a colour at one width left the others the
    text's, and a wider border on hover went grey over the element's own colour.
  - **`@keyframes` inside a CSS comment are no animation**, and a comment between frames no longer keeps one from the
    motion editor.

  - **An action's answer can be written as the object it is**: `output: { total: '{{ rate.total }}', note: 'For
{{ input.name }}' }`, each value that is one token with its type and none able to break the JSON. An action read back
    into code (`plitzi create --from`) comes out that way when it means exactly the same, and as its template when not.

  - **`authorSnippet` for a space already there**: `readInPlace` leaves what the snippet names to the reading of the space
    it goes into, and `declaredSources` are that space's elements its bindings may name.
  - **An anchor that is no text is an `anchor-invalid` error**, where the check of the whole space ended there.
  - **An issue says it can be fixed only when `fixSpace` settles it**: some were offered a fix that changed nothing.

  ## Agents (MCP guide, skills)
  - **What a space holds is never read as empty because it could not be read**: with the database away an agent was told there were no connectors, actions or functions, and could write them again over the ones there. A token nobody could look up is a failure too, not a connection without a space.
  - **A tool that fails says so in words an agent can act on**: a store away as passing, a defect by a reference to give the
    person — never the words of the code. `plitzi_render` names the field an operation lacks.
  - **A name no element has is said to be missing, whatever it is**: reading an element called `constructor` or
    `__proto__` failed the whole read with JavaScript's own error.
  - **`addSpec` writes what leans on the space**: its tree was read apart from it, so a `channel` of a topic the space
    declares, an element behind one of its flags, a binding to data it is put inside of and a step run against an element
    already there were all refused as unknown. They are held to the space with the tree in it, and refused only when it
    has none.
  - **The guide and the skill say who a channel counts**: only pages that announce themselves (`presence`) are `members`.
  - **An operation given a field by another name is told which one it has**: `name` on a page is its `label`.
  - **`addSpec` keeps each element's own `css`**: only the classes it declared were saved, and every rule written on an
    element was dropped with nothing said. A page an agent wrote that way was drawn unstyled; written again with
    `replaces`, it is styled.
  - **`plitzi_sketch` answers the id of the sketch it makes**, and a new layer may say only how it places what it holds
    (`arrangement: { mode: 'row', gap: 24 }`). The guide gives its shape.
  - **The guide shows a tenant's roles and sign-up as they are written**, and a wrong role is answered with an example of
    that setting, not of `visitorRoles`.
  - **`plitzi_search` finds an element by its name**, and a page by its own: the one of exactly that name first. It looked
    in labels, types and attributes only, so the name an element is written by found nothing.
  - **An agent reads the server tasks it needs** — `plitzi://actions/{env}/tasks/kv` a namespace's, `/kv.set` one — rather
    than all of them (30 KB), and `flows` of the wrong shape are refused with the right one, where the answer was
    `steps is not iterable` (`flow-shape`).
  - **A warning an agent's batch brings is no longer called pre-existing**, nor said twice: every warning about a space's
    structure — a form the browser would submit itself — read as somebody else's.
  - **A step written by hand need not name its module**: `{ type: 'globalCallback', action: 'addNotification' }` runs on
    the one that registers it, as the step builders write it.
  - **`plitzi_apply`'s `look` shows the page the batch changes** (the first of several, a new one included) when no
    `pageRef` says which. It showed the home, whatever the batch wrote.
  - **An agent reads what its task needs, not everything at once.** The first read (`plitzi://primer/{env}`) names the
    element types, flow steps and transformers there are instead of carrying their catalogues, and each is read alone:
    - `plitzi://guide/<topic>` is one topic of the guide (`styling`, `bindings`, `connectors`…); `plitzi://guide`, which
      was the whole 118 KB, is its start and the list of topics;
    - `plitzi://types/<type>` is one element type;
    - `plitzi_read` opens `plitzi://explain/<name>` too, beside the resource it already was.
  - **The MCP server hands its guide as skills** (the MCP Skills extension): `edit-space`, `style-space`, `connect-data`,
    `automate-space`, `work-with-people` and `render-widget`, loaded by a client that supports them when the task comes up,
    with nothing to install. They are the guide's own topics, which stay for every other client.
  - **It speaks MCP `2026-07-28`** beside the 2025 revisions, on the MCP SDK's second version (`@modelcontextprotocol/server`
    in place of `@modelcontextprotocol/sdk`). `serveMcp` takes a function that makes the server, called once the request is
    known to need one, instead of a server already made. `tools/list` names shared shapes under `$defs`, not `definitions`.
  - **Nothing an agent is told on connecting is cut off**: Claude Code keeps 4,096 characters of the instructions and of
    each tool's description, and ours ran past — how to patch a widget, and to list the tools again after an update,
    reached nobody.
  - **`plitzi_search` with `include: "detail"` says each class's CSS once**, under `resolvedStyles` (and `globalStyles`)
    beside the hits, instead of inside each hit's `detail`. An element read keeps its own `resolvedStyle`.
  - **A page's summary says `default` and `enabled` only when they say something** (`default: true`, `enabled: false`).
  - **A space tells its agents how its people work**: notes every agent reads as it starts, and skills, each one task done
    their way, read when that task comes up. An agent gets them in the primer (`spaceInstructions`), as skills named
    `space-<name>`, and at `plitzi://instructions`. They grant nothing, and an agent never writes them over the MCP. The
    format is `@plitzi/sdk-shared/instructions`; a deployment hands them over with `authoring.instructions`.
  - **An agent writes what a page says to search engines and in a shared link**: `upsertPage` takes `seoTitle`,
    `seoDescription`, `robots`, `seoImage`, `seoImageAlt`, `seoType` and `structuredData`, as a project's page does, and a
    page read says them back. The guide said they were `upsertPage`'s, and it had none of them.
  - **A tool refuses a field it does not have**, naming the ones it takes, as an operation already did:
    `plitzi_look { page: "menu" }` showed the home as if that were the answer.
  - **A layout or a component is read at the address its list suggests** (`plitzi://schema/{env}/layouts/<ref>`), and a
    space's skill goes by one name, `space-<name>`, wherever an agent finds it.
  - **What agents are taught caught up with the last releases**:
    - a link to a section of the page shown is `aria-current="location"` while that section is read;
    - a batch is refused for what it breaks anywhere, and every element it writes is checked, a tree's children however
      deep;
    - `styleSelector` and `styleVariant` bindings land only at their own targets;
    - standard CSS the style inspector does not edit goes in `customCss`, under the class;
    - a schema variable holds what its type does (`5`, never `"5"`, for `number`);
    - a picture no class gives a width is drawn 140px wide (`image-default-width`);
    - a Markdown picture names what it shows (`![…]`);
    - suggestions are the agent's call: take one that tidies, ask before one that reshapes.
  - **A grant may write the design and not the code**: `SSRGrant.codeRefusal` says why, and a batch with a function, an
    action or a connector in it is refused whole, before anything is saved (`CODE_NOT_ALLOWED`).
  - **Authoring codes**: `first-image-not-prioritized` and `images-not-lazy` say they look in the block a page opens
    with; `repeated-shape` says the same sections on mostly the same pages come as one suggestion.
  - **What a server action's trigger takes is said where an agent looks** — the operation's own description and the guide:
    `access`, `input` with its fields, `cron`, `signatureCredential`. `input` may be sent as the object it is.
  - **An action is refused problem by problem**, each with where it is and what it takes instead; they came as one sentence
    with neither.
  - **A batch refused twice is run again when it is sent again**: it was held for ten minutes after the person had put right
    what refused it, on the very plan it had asked for. Refused a third time it says `repeated` with its reasons, and what
    the platform itself did not answer is not counted.
  - **An agent's write keeps what people saved while it worked**: an adapter's `schema.save` and `style.save` are given the
    document as the agent read it (`read`), to bring only what the agent did to the document as it is now. The whole
    document it wrote was saved over theirs.
  - **`plitzi_branches` says what each side of a conflict left**, who did on the draft, and what would need fixing once the
    branch is joined. A conflict's key goes with what it is about: it is asked again when either side changes.
  - **Less is read before the first change**: the tasks an action may use are a list of names, each one's params a read
    away (30 KB before), without those the plan leaves out; an issue says how it is fixed once, not on every element.
  - **The guide says who sees what is written** (a space's own address shows the draft at once) and that a form has to
    send what it takes somewhere that lasts.
  - **`plitzi_test` says when nothing ran, and why**: an empty run read as a pass.
  - **`patchElement` takes a class's variants away** with `null`.

  ## CLI
  - **A project carries what its space tells agents**: `create --from` and `space pull` write `SPACE.md` and the space's
    skills (`.claude/skills/space-<name>/`), and `space push` sends them, alone with `space push instructions`. Somebody's
    change in the builder is never replaced unseen. `NOTES.md` stays the project's own. In a project made before,
    `plitzi upgrade` brings the `CLAUDE.md` and `AGENTS.md` that read them.
  - **`plitzi plugin upload` takes any bucket of the space's CDNs**: they are all public now, so there is no private one to
    refuse. An older CLI finds none on Plitzi: upgrade it.
  - **A new browser-rendered project (`plitzi create --mode client`) passes its own `plitzi verify`**: its `src/main.ts` did
    not typecheck, the dev tools' two stylesheets and the first page's mark answered 404, and its page for an address
    nothing answers was asked a 404 no Vite server sends. In a project made before: type the plugin modules with
    `PluginComponent` (now exported by `@plitzi/plitzi-sdk`), and hand `render` `sdkDevToolsStylePath` and
    `sdkIconsStylePath`, each a `?url` import of the SDK's sheet — `plitzi upgrade` shows the entry point as it is now.
  - **`space pull` that meets the same file changed on both sides says how to go on**: commit yours, take the space’s copy
    with `--force`, and put back what you want of yours from git. It said to pull first, which is what was refused.
  - **`space push` sends nothing unless its space can be sent**: the space, its actions and its connectors are read before
    anything goes up. Its functions had already been pushed when it said that nothing was.
  - **An error in a project's file is said at its line**, `src/actions/` included, and one of the CLI's own no longer
    prints the source around it.

  ## Builder
  - **Escape keeps the words typed on the canvas**: it threw them away with nothing asked. The first press ends the
    editing, the second lets go of the element.
  - **The words inside an instance of a component are not typed over on the page**: they were shown changed and never saved.
    They are edited in the component, or by the props it declares.
  - **A folder is not offered the folders inside it as its parent**: choosing one made a circle, refused on saving.
  - **A site whose page views are used up says it is paused**, until when, and that nobody is charged for it.
  - **The zoom list is eight steps, from 25%**, where it was twenty-six from 50%.
  - **A variable's token is copied with a button**, reached by keyboard. `plitzi-ui` 1.6.56.
  - **The top bar fits every width**: between 1,280 and 1,600 px the View menu was cut in half.
  - **Losing access to a space closes it, saying so**: whoever was removed went on editing what no longer saved.
  - **An edit waits while Plitzi cannot answer** — its database restarting, an update going out — for as long as it takes:
    after a few tries it was taken off the canvas.
  - **A branch in conflict with the draft is neither reviewed, approved nor merged**, as in git: its card offers
    `Update the branch` alone, once you choose what to keep. Settling a conflict withdraws the review it had, approved or
    not: nobody approved what was chosen.
  - **Tools says you are in a sketch** instead of "Nothing selected" beside the sketch's own inspector.
  - **Adding a sketch's page to the space asks one thing first**: what it becomes — a new page, a component, or the page it
    came from, updated — with one button, always in sight. What to include is folded under how it is set.
  - **A sketch opens with its page clear of the tools**: it was centred under the toolbar and the rail, which covered its
    first words. The inspector's tabs are no longer squashed when what it shows is taller than it.
  - **A tenant is added with the roles your space has**: its owner was always invited as `owner`, and refused where the
    space calls that role something else. The address is written from the name, and the filters come with the first tenant.
  - **A list with no rows on the canvas still shows the one they are all drawn from**, each text named by the field that
    fills it (`{title}`): a list the page server fills was an empty box in the builder, with nothing in it to pick or style.
  - **A new page starts as a copy of one you have**: _New page_ asks what to start from — a blank page, or a copy of any
    of the space's, with its sections, look and data. Its title and description for search are left to be written, and
    everybody with the space open sees it at once.
  - **Tests somebody else saves are read at once**: the list is stored whole, so one saved from an old list dropped theirs.
  - **The header says _Save version_** at every width it has room for, and is the icon with that name below.
  - **A list's items are written in its settings**: a menu's dishes, a team's people — each one opened, changed, added,
    copied, put in order or removed there, with the fields its row shows. They were in the space and nowhere in the
    builder. An element whose words come from data says which, and one inside a row leads to the items.
  - **The repeated rows of a list look as they do on the page**: from the second on they were faded, bold and labelled
    “List Item - 2” over their own words.
  - **The words of a button or a link are edited on the canvas**, with a double click, as a text's are. Words that come from
    data no longer open to be typed over: what was typed there was never shown.
  - **_Publish_ says a site is live already** at its Plitzi address while it has no domain of its own.
  - **_Page settings_ opens the page's settings**, whichever tab was open last, and **Variables** opens on the colours and
    sizes of a site that has no variables of its own instead of on an empty list. A space with no storage for its images
    says what to connect, and that an image takes any picture's address until then.
  - **The Style tab reads as one list, at any width of its panel**: every property is a row, its name on the left and its
    control on the right, all starting where the search box and the titles do and all as tall. A narrow panel puts the two
    sizes of a row one under the other; a wider one shows more properties and not longer fields: rows of one value go in
    two columns first, rows of two later, and only what uses the whole line takes it — the four _Offsets_, the four corners,
    lists and long texts. _Row gap_ and _Column gap_ are one row, _Gap_. No number is hidden and nothing runs past the margin. Choices are
    one bar of buttons a keyboard and a screen reader can use, with the chosen one filled, and reversing a direction or a
    wrap is a button beside it. _Others_ is read in parts: interaction, outline, scroll, form controls, table and SVG. What
    adds a shadow, a transition or a layer opens the same rows.
  - **The Style tab rests the eye on what you set**: a default is drawn back, and what somebody set stands out by its name
    and its value. A field is a quiet fill whose edge shows under the pointer, the accent's colour is kept for a choice
    somebody made, and a small dot after a name says where its value comes from: this selector, a token, data or another
    selector. A name that has a value of its own is a button a keyboard reaches, and pressing it takes the value away.
  - **One corner for everything in a panel**: the tabs, the class box, the search, every field, list row and card of the
    Style tab share the fields' radius.
  - **_Find a property_ stays at hand**: it no longer scrolls away with the categories, marks the rows it found in
    each one it opens, and a button clears it.
  - **The Style tab shows and keeps what it should**: _Align baseline_ and _Bottom right_ were never drawn as chosen,
    setting a border on the four sides gave the top one the right one's style, width or colour, and a grid's areas could
    not be typed. Letter spacing, word spacing, indent and offsets take values under zero, a size takes `fit-content` and
    its like, a line height a bare number, an opacity a percentage, and _Origin_, _Perspective_, _Clip path_ and _Will
    change_ show what they are when nothing is set.
  - **Every side panel keeps the same margins**: what it holds starts where its title does, as far from one side as from
    the other, with the same room between its controls, and its lines and rows run from edge to edge. Each panel had an
    inset of its own, which showed as soon as several were open one on the next.
  - **Dragging the line between two open panels resizes those two**, and no third one. A panel opened beside others gets
    room to be read, and closing the last one leaves no gap under the rest.
  - **A colour or a size is never lost by passing through its field**: leaving a colour untouched wrote white over a
    `light-dark()`, `currentColor` or `auto`, and a size made with `calc()` or `clamp()` showed empty.
  - **A page's _Search & sharing_ shows the title it will have while none is written**, in the field, the section's header
    and the previews. A new page came with “Title” and “Description” written in, and published them the moment SEO was
    turned on.
  - **Server → Skills teaches agents how you work**: skills, each how one task is done, and general instructions, which
    agents read whatever they are asked. A skill is written in plain words — when to use it, the goal, the steps, the
    rules, an example and what to check at the end, which is what an agent follows best. Start from scratch, with every
    part shaped and what to say in brackets, from one of eight templates, or import a `SKILL.md`: one of another shape is
    kept as it is. The list says which parts each skill has, and stays beside the one open. The Agent panel leads to it.
  - **A field of a skill with something still in brackets is marked where it is written**, and says which words to change.
    The templates say what each thing is on the page and what to write when nobody said it.
  - **A file the space's own functions serve (`/fn/…`) shows on the canvas**: pictures, videos, avatars and backgrounds were
    asked of the builder's host, which has none of them.
  - **Plitzi keeps a space's server code**: its functions, runtime, data, sources and kept deploys no longer need a private
    bucket of yours. **Server → Storage** says how much of the plan they take and on what, warns before it is full, and
    removes one thing, several or all that may go — old versions, what nothing loads any more, the draft's own functions,
    data and runtime —, saying first what that frees and what stops working. What is in use says what uses it, and leads
    there.
  - **Pressing the open entry of Server or Settings again goes back to its list** from a form, as Back does.
  - **The Agent panel numbers its steps right**: the Claude app is another way of connecting, not a third step; what is done
    inside a step goes by letter, and the space's name stands out wherever it is said.
  - **A CDN's buckets have no visibility to choose**: they serve the space's images, videos, files and plugins.
  - **An edit is saved on the element it was made on**: typed and followed at once by a click on another element, it was
    written over that one. Only what was changed is saved, so what somebody else changed of the element stays.
  - **A page or a folder somebody else adds is put in place, never added again**: two builders open on one space added
    folders to each other without end.
  - **A change the server refuses is taken out alone**, and every later one stays: the whole canvas went back to before it.
    Writes go one at a time, in order, and leaving the page warns while one is on its way.
  - **What others changed while the connection was down is read once it is back**, before an undo or a save writes over it.
  - **Undo works with other people on the space**: it was emptied, without a word, as soon as anybody else changed
    something. Undo and redo now take back and forth only what you did, on the space as it is now, and what the others did
    stays. Where someone changed the very same thing after you, that step is left alone and says so; the next undo goes on
    with the change before it.
  - **What you have just done stays on the canvas while somebody else's change arrives**: an agent's edit could take the
    last words you typed off your screen, though they were saved.
  - **Save version offers the environment of the last version**, rather than Development whatever the space had.
  - **What you may not change is not typed over**: on a branch under review, or with a role that only reads, a text opened
    for typing and each word came back refused. It is only read there. A change the server refuses leaves the undo history
    too, and the notice is the reason alone, not the name of the call that failed.
  - **A review goes on without opening the builder again**: Merge is offered the moment the approval arrives, and a branch
    asked again is asked of the same people.
  - **People & roles speaks to people**: a role and its permission are written from your own words (`Socio VIP` is
    `Socio-VIP`), and it says so when nobody can sign in to the site yet, which leaves a role with nothing to do.
  - **What changed since a version is all said**: the space's settings, its variables and its data count as changes of the
    draft — a new way to sign in read “Nothing changes”.
  - **A page's access is said in plain words**: who can open it — anyone, only people who are signed in, or only people who
    are not, which read “Public” — and what everyone else sees. A permission no role gives is warned of as it is written, and taking a page's permissions away no longer stops the space from being published.
  - **A name in any language makes a whole address**: `Menú del día` is `menu-del-dia`, where it was `men-del-da`; a page or
    a folder is named with up to 80 characters, not 20; and renaming a page keeps its address, so links to it go on working.
  - **A feature flag is named in any words** (`Rebajas de enero` is written `rebajasDeEnero`, and said so as it is typed) and
    its form asks in plain ones: on for everyone, on for everyone else once it has rules, different for a percentage of
    visitors. A search that finds no flag says so, where it said there were none yet.
  - **An element put under a feature flag that is off leaves the canvas at once**, and is back as it is taken out: it stayed
    drawn until the builder was opened again.
  - **The top bar fits at 1440 px while an agent is followed**: the canvas's view menu was cut.
  - **The inbox closes as every menu of the header does**: with Escape, or a press anywhere else, the canvas included.
  - **A branch is named in your own words**: `Spring menu` is written `spring-menu` for you, where it was refused.
  - **A list of the Style panel shows the value the property holds** when it is none of its own: a font given by a token read
    “Arial”, the first of the list, on every page of a template. It names the token and the family it gives, and Weight
    offers that family's.
  - **The branch and the environment stay in the address** from page to page: a reload or Back opened the draft, and
    edits meant for a branch were made there. Back between two pages no longer reads the space again.
  - **A second space opened without a reload shows its own documents**, not the first's.
  - **Following an agent goes on across pages**; it stopped at the first one the agent changed.
  - **The custom CSS editor shows what changes under it** (an undo, somebody else, the Keyframes panel) and keeps what is
    being written.
  - **A binding turned off stays off when it is edited**, and opening another shows that one's values.
  - **Style variables take any name the space does** (`2xl`, `ink`), and one already kept opens and saves whatever its name.
    Its category is no longer offered to change: it saved nothing.
  - **A snippet dropped can be undone whole**: its elements, then its classes.
  - **A panel whose read fails says so** instead of loading for ever; a branch that could not be removed says why. Enter
    makes the branch its form names.
  - The motion summary names the header's motion button as what holds the motion still, not a pause glyph.
  - **Adding an element is a click**: one in the Elements panel goes into what is selected, or after it — Enter and Space
    too, where only dragging did it — and an empty page offers its first ones on the canvas. ⌘/Ctrl+D duplicates.
  - **The rails say their panels' names**, every one in sight and in groups: what the space is built from, how it looks, the
    space seen whole, what proves and runs it. **Settings** stays at the foot however short the window is, and a mark says
    which panel needs a look. The right rail starts with **Tools**, the selected element's.
    Under 1440 px both rails are their icons alone, the names in their tooltips, and the canvas takes the room.
  - The button for the mobile layout beside the canvas is drawn at the size of the others, and the dev tools' badge no
    longer covers the left rail's last button.
  - A binding's kinds are named by what they change (**Visibility and variants**, where it said "InitialState"), Motion's names
    are whole, and a list's order sits beside its count.
  - What a collaborator points at stays on its element as this canvas is resized or scrolled; it was left where the page
    had been.
  - **What cannot be done is not offered**: an element says where it may go and what it holds before it is dropped, and one
    that cannot be moved, duplicated or deleted shows no button for it.
  - **An issue reads as a sentence**: what a visitor would notice, and what to do. The code's name and the terms a developer
    looks for are under "For developers" (`plain`, on `spaceIssues`).
  - **What removes something asks first and says what goes with it**, and every message was reread: grammar, one name for
    each thing, no jargon where a word does.
  - **Help is in Plitzi's menu**, opening the docs the builder is given (`docsUrl`).
  - **Desktop draws the page as a desktop**: at a real screen's width, scaled to fit, not at whatever the panels leave.
  - **A new Link says "Link"** instead of being nothing to see or press.
  - **The header's buttons are 28 px squares**, not 16 px icons: easier to press, lit under the pointer, reached by a
    keyboard (the element outlines and the page's name were not). The motion's is a film strip — the agent's wand was
    drawn twice — and Activity is opened from the right rail alone, where it already was.
  - **The page bar's controls are buttons too** — the space's theme, every page at once, the page's settings — which a
    keyboard did not reach. Its cog says "Page settings", what it opens, not "Domain settings"; the house is drawn on the
    home page alone, where it stood on every page.
  - **A toast follows the theme and covers no control**: under the header and beside the right rail, where it hid Publish.
  - **The element's tabs show their whole names** (Style, Settings, Bindings, Motion, Interactions): half a pixel short,
    every one was cut.
  - **Unchecked boxes are seen**: the map's legend, Publish, a branch's comparison and sharing a comment drew none.
  - **The Pages panel opens on one row** — find a page, new folder, new layout, new page — and the State Manager gives its
    room to the names of the keys; what its signs mean is on each column's heading.
  - **What you keep is a version, everywhere**: reviews, deliveries, tests, flags and the history called a "snapshot" what
    the header's button calls "Save version". The CLI's command and the API's names stay.
  - Labels are in sentence case throughout ("Set as home page", "Line height"), and no words are smaller than 11 px.
  - **Whoever edits only the content is offered only that**: no _Upgrade_, no keys that change the design, and the empty
    tools say what a selection is for. Opening the builder no longer asks the server what their role may not read.
  - **A space deleted or taken offline says so** when its builder is opened. It said the session had ended, and signing in
    again ended in the same place.
  - **An edit made with no connection is kept and sent once it is back**: one request that got no answer took the edit off
    the canvas. The header says _Not saved yet_ or _Offline_ meanwhile. A server in trouble is asked a few times, and an
    edit that is lost in the end says so.
  - **Two people on one element keep both their changes**, each part by its own, and the canvas is checked against what was
    saved whenever two saves cross.
  - **Two copies of one element made at the same moment both stay**: the second one was refused for its name and lost.
  - **The page you are on renamed or removed by somebody else is said**: the first is followed to its new address, and the
    second leaves you on the home page saying so, instead of on the “not found” page, open to be edited. Whoever rolls the
    draft back is named to everybody on it.
  - **A conflict of a branch shows both sides**: what the branch and the draft each left, and who changed the draft. The
    card also says what would need fixing once they are joined, before the merge.
  - **A branch can take the name of one that was removed** without being hidden as closed.
  - **What is refused because somebody else came first says so**: “somebody removed or renamed it”, where it said that the
    element was already added.
  - **What is not saved is kept**: a function, data, or a skill half written stays through another section, somebody else's
    save and a refused one, and leaving the builder asks first — text still being typed on the canvas too. A file somebody
    else saved meanwhile is marked, with _Use theirs_ beside it.
  - **A list that could not be read says so, with _Try again_**: Functions and Data offered their example instead, and
    saving it took the place of everything the space had.
  - **A version holds what you just did**: saving or publishing one waits for the edits on their way, and says when they are
    not saved yet.
  - **A save nobody answers is asked again** after 30 seconds, instead of holding every edit after it for good.
  - **Live edits come back after the server closes the connection**, whatever its reason; the canvas went on alone.
  - **A space that takes long to open says so and offers a reload**, where the window stayed blank; and a server's or a
    Wi-Fi's own error page no longer reads as "Your session has ended".
  - **Undo takes back a gesture whole, and what you select, open and undo is where you expect it**: a class made as you
    style is part of the same step, a new element is scrolled to and selected, right-click selects what it opens the menu
    of, and leaving the preview gives back what was selected.
  - **One question before something is lost, always the same**: what it is, what goes with it, and a button that says what
    it does. What disappears is _deleted_ and what is only detached is _removed_, with one icon. Putting an environment
    under maintenance asks first.
  - **A dialog starts on its first field, with what it holds ready to be written over**: a new page's name can be typed at
    once. Tab stays inside, and closing it goes back to the button that opened it.
  - **What can be pressed can be reached with the keyboard, and shows it**: rows, folders, steps of a flow, menus, choices
    and the tools of a page were only a mouse's.
  - **A picture is chosen from the space's assets** where an image, a video, its cover or an avatar asks for its address.
  - **The color picker follows the theme and starts with your space's colors**: choosing one keeps the variable, so the
    color moves when it does. `transparent` opens on a color one can see.
  - **A flow reads as a sentence, _When this happens_ and _Do this_**: steps are added from one searchable menu, each says
    what it is missing, and a new flow is on and takes its name from what starts it.
  - **Bindings say what they fill, from where, through what and only when**, each a row that opens to be changed.
  - **The Style tab says which value an element inherits and from which width**, and which width what you write is for.
  - **An element's settings speak plainly and in one size**: _Goes to_, _Opens in_, _Block the page behind while open_.
  - **A click in the rail opens a panel in place of the one on its side; Shift-click opens it beside.** Five could pile up
    until none was usable.
  - **Elements are found by what people call them**: _section_, _row_ or _box_ is a Container, _accordion_ a Disclosure.
  - **The address over the canvas shows which page it is**: the host gives way first. The controls of the canvas are only
    there while there is a canvas.
  - **Element outlines are one switch, in a grey seen on a dark page and on a light one.**
  - **The style manager opens beside the panel it is opened from**, and a selection has one color everywhere.
  - **Panels say what they are**: _Advanced style_ is _Custom CSS_, _State Manager_ is _State_, and the lock in Settings
    is _Design lock_. Google Fonts says where else a font comes from when a server has no key for them.
  - **Words in a state's color read on light and on dark**, and nothing moves for whoever asked for less motion.

- Updated dependencies [cec5388]
  - @plitzi/sdk-authoring@0.40.16

## 0.40.15

### Patch Changes

- 59c8e7d: ## Shared

  - **Plitzi's mark, drawn again**: a P built from three pieces — the stem, and its bowl in two — for the three ways into
    one live document (the code, the builder, the agents), on the brand's violet. It replaces Font Awesome's stacked
    layers wherever the mark is drawn: the favicon of a space that names none, the builder's bar, a static deploy. Its
    geometry is exported (`PLITZI_MARK_PIECES`, `PLITZI_MARK_TONES`) with `plitziMarkSvg({ tile })` — the tile in any
    colour, `currentColor` to follow a page's scheme — and `plitziGlyphSvg({ ink })`, the P alone in one ink.
    `PLITZI_MARK_SVG` and `PLITZI_MARK_DATA_URL` keep their names.

  ## Elements
  - **A link to a section of the page shown follows the reader**: an "On this page" or a one-page menu (`hash`) is
    current while its section is the one being read — the last whose top has passed a quarter of the window, or its
    `scroll-margin-top`, among two or more sections; the last on screen at a page's foot — announced as the reader's
    place (`aria-current="location"`), dressed by the same `current` state. It was never current, or only while the
    address named its section. One reader a document, measured once a frame on scroll; a section holding the others (the
    main content a skip link lands on) is never one of them, and until the browser has measured the page the address
    says it, as before.

- Updated dependencies [59c8e7d]
  - @plitzi/sdk-authoring@0.40.15

## 0.40.14

### Patch Changes

- e64c75c: ## Server

  - **A trusted space's provider asking the deployment's own API as nobody goes `via` too**: only one asking as the
    visitor (`credentials: 'include'`) was reached where `rsc.visitorCredentials.via` says, so one without cookies went
    to the API's public address — which a server may not reach (a laptop's names itself, resolving to its own loopback:
    the guard refused it, and a page that held it essential answered 503). It goes there without cookies, and its page is
    kept as any other; a space not trusted (`spaces`) still asks the public address.

- Updated dependencies [e64c75c]
  - @plitzi/sdk-authoring@0.40.14

## 0.40.13

### Patch Changes

- 13a1eed: ## Builder

  - **plitzi-ui 1.6.54: one even scale of sizes**: controls side by side are 26, 32 and 38px at `xs`, `sm` and `md`, the
    same in every one (a badge, a select, a colour picker stood 2 to 8px taller than the button or input beside them, and
    `md` fields spoke in 16px words); a list's rows, tabs and an accordion's headers step 24, 28, 32px; an alert has a
    field's room at its sides.
  - **The header's controls are one height, 32px**: the search, the zoom and the issues button stood 28, 26 and 28px
    among 32px groups, with corners of their own.
  - **`fontsFromCss`, `fallbackForFamily` and `FontCatalogLookup` are gone from `@plitzi/sdk-shared/style`**: they read
    the font families another tool's CSS names, for the retired importer — nothing else used them.
  - **Transform And Import is retired**: the canvas header's button and its panel (`modules/Transformers`), and the
    server's `POST /utils/import` behind it, are gone. A page from elsewhere comes in through an agent: `page import` (an
    `.html` and the rules its classes draw), `tw()`, the `markdown` element, the Webflow MCP — the skill's
    `from-elsewhere.md`. Sketches draws its preview itself.
  - **Following stops when the person moves on their own**: scrolling the canvas (a wheel, a finger, a key that moves the
    page), pressing in it, or opening another page took the canvas from under the follow, which pulled it back the moment
    whom it followed moved. Each of these now stops the following, as Escape and the bar's Stop do.

  - **A plan's notice keeps its distance from the panel's edges**: in Connectors and Functions it sat flush against
    them, and in Connectors it took the section's height, pushing the list down. It is now inset as the panels' other
    notices are, and Connectors holds it above its page.
  - **No catalog of Google fonts is no error**: the Fonts panel asked `/fonts/catalog` on every open and keystroke, and a
    deployment with no Google key answered 503 — a red line in the console each time. The server now answers that it has
    no catalog, and why (`no-api-key`, or `upstream-failed` for a key Google refuses); the panel says which, and asks no
    more while it is open.

  - **A disclosure on the canvas opens for the work done in it**: every disclosure was drawn open while the space was
    edited, so a menu floating over the header hid the page under it the whole time — an agent at work anywhere else
    left it there. It is now drawn as saved, and open while what is selected is in it, or while the agent the person
    follows works in it. Pressed in the preview, a disclosure no longer closes as it opens.
  - **One height in a row**: the header's plan pill and its Upgrade button, and a font's source beside its buttons (a
    neutral pill now, not a green check), stand as tall as each other.

  - **Usages narrows and orders instead of scrolling**: its kinds are tabs with how many there are, what nothing uses a
    chip with its count (the note on what "unused" can know behind an info mark), and a list ordered by name or by how
    much each is used. Classes take the width they have rules at — desktop, tablet, mobile.

  ## Elements
  - **A link to a section is current only while the page is at it**: a one-page menu's links all lead to the page shown,
    each to a section of its own (`hash`), and every one of them was `aria-current` and lit as `current`. A section the
    link names now has to be the one shown, as a query it names already had to.
  - **A `text` is a `<span>`, with a `subType` for what its words are**: it was a `<div>` styled inline, so a sentence
    written the natural way — a `p` of a text, a link and a text — was closed out of its paragraph by the browser, and
    the page failed to hydrate. It is now a `span`, or the phrase tag its `subType` names: `strong`, `em`, `b`, `i`,
    `small`, `mark`, `code`, `kbd`, `samp`, `abbr`, `cite`, `q`, `dfn`, `del`, `ins`, `s`, `u`, `sub`, `sup` — offered in
    its settings as **Tag**. It looks the same; a stylesheet that targets `div.plitzi-component__text` no longer matches.

  ## Authoring
  - **`image-without-alt` reads a `markdown`'s pictures**: one written `![](src)` says no words to a screen reader, and no
    check read the pictures a Markdown document draws. Said with the words it needs between the brackets
    (`markdownImages`, `@plitzi/sdk-shared/schema`, reads them as the renderer does, outside code).
  - **`page-path-unknown` reads `internal` links**: a path written as one (`/signup`) is authored `mode: 'internal'`,
    which the router follows in place as a page's — the check read page mode alone, and never said a `/path` no page
    answers. The 404 page authoring adds leads home only when a page answers there; the `from-tailwind` recipe linked to
    a page it did not have.
  - **`explain <element>` says what it is drawn with**: before any class of the space — a heading's margins, an `h1`'s
    size — since a page has no reset besides; read off each declaration's default style.
  - **`id-taken` tells two names from one helper run twice**: two elements written by two lines of the code are two
    names alike — give one a name of its own, both lines named; one line run twice is still `scope()`. A refused second
    element no longer takes the first one's place in what fixes read the source by.
  - **A page from elsewhere** (skill reference `from-elsewhere.md`): HTML and its stylesheets through `page import`'s
    `styles.json`, Tailwind through `tw()`, Markdown as a `markdown` element, Webflow's clipboard and MCP, other tools'
    breakpoints on Plitzi's three ranges, and no reset. The cheatsheet gains `markdown()` and `settings`; its pointer to
    the recipes is fixed; `efficiency.md`'s `elements` example takes `base`, as authoring does.
  - **`tw()` v3 draws no border colour for `border-0`**.
  - **`image-default-width`, a suggestion**: a picture no class gives a `width`, at any width, is drawn at an image's
    own — 140px wide, a thumbnail, whatever its `width` attribute says. Said with the fix (`width: '100%'`, a length, or
    `'auto'`). The skill's image examples and a recipe gave none; they now do.
  - **`tw()` reads Tailwind v3**: `createTw({ version: 3 })` reads classes written for v3 — most found on the web — as
    written: its renamed classes (`bg-gradient-to-r`, `flex-grow`, `overflow-ellipsis`), the ones v4 moved a step down a
    scale (`shadow-sm`, `rounded-sm`, `blur-sm`, `ring`, `outline-none`) and its `gray-200` border where no colour is
    given; its separate opacity classes are refused with the colour-with-opacity v4 writes. On a v4 page (the default) a
    v3-only name is refused naming its v4 name and the option.
  - **`pages-of-one-shape`: records written as pages**: three pages or more of one folder with one structure, only their
    words, pictures and links different — ten posts written as ten pages — are said once, of them all: one page at
    `posts/:slug` reading its record from one data file (`notFound` for an address no record has, a `seoTitle` that says
    the record), the skill's `detail-page` recipe; a `pageFamily` for pages an author writes each in its own words. Pages
    of the top level, a family's pages and pages that take the record from the address are left alone. Authoring, the
    MCP after each batch, the CLI's lint and the builder's Space Issues say it alike; the MCP guide's Data section and the
    skill say it in a line.

  - **What an agent meant, said and fixed**: an `anchor` written among an element's attributes is said to be the
    element's own, a link to it names where it was written, and its fix moves it there instead of dropping it; an HTML
    attribute's name an element reads under its own (`loading` → an image's `loadMode`) is named and renamed; a link to
    a heading written with its number (`#1-the-plan`) names the anchor the page carries (`the-plan`), and its fix points
    it there.

  - **The picture a visitor waits for is looked for where they look first**: `first-image-not-prioritized` took the
    first large picture anywhere on the page — on a page whose hero is words alone, a team's photo seven sections down,
    told to load before everything. It is now looked for in the block the page opens with (past the wrappers around the
    page); with none there, it says nothing, and every picture of the page is one to load lazily.

  - **An empty `alt` on a copy is said as a copy**: a marquee's second run of logos, written `alt: ''` to be skipped,
    was told it had "no `alt`" — seventeen times. An unnamed picture that shows the same `src` as a named one on its page
    is now said to be its copy, and its fix makes it `decorative: true`; any other is told that HTML's `alt=""` is
    `decorative: true` here.

  - **The same sections on many pages are said once**: twelve service pages written with the same six sections came
    back as one `repeated-shape` per section — 68 on one space, all one thing to do. Shapes copied once a page on mostly
    the same pages are now one suggestion naming the pages and the sections: one kind of page, written once with its
    records as data (`detail-page`) or as a `pageFamily`.

  ## CLI
  - **`page import` keeps the custom properties the page reads**: a framework's `:root` declares its whole palette, and
    every one of them was a token — Bootstrap's landing gave 43 colours, now 11. Those no rule applied to the page reads
    (its states and parts counted, and what each read property reads in turn) are left out and listed in `IMPORT.md`;
    with a stylesheet of another origin, whose rules the page cannot read, all are kept.
  - **`page import` reads a file, and the rules a page's classes draw**: `plitzi page import ./landing.html` measures an
    `.html` of this machine — markup an agent was handed, saved — served from its folder on 127.0.0.1 while it is
    measured. Every import writes `styles.json` beside the outline: each set of classes the markup writes
    (`a.btn.btn-primary`; an element with none under the nearest that has some), with the rules the browser computed for
    it — a framework's or a reset's, whatever they came from — as `styles(name, rules)` takes them: the widest width
    whole, the narrower ones as what they change, the states its stylesheets give it with their `var()`s resolved, and
    what every element is drawn with once (`everywhere`). Sizes read as written (`50%`, `auto`), never the pixels they
    came to; a stylesheet of another origin is said as unread. A reset the page makes (a list's `padding-left: 0`) is said
    too, being what the browser would not draw by itself. What an agent writing a Bootstrap or Webflow page again wrote
    from memory before. Chromium's `flow-start`/`flow-end` are written `flex-start`/`flex-end`, in the outline too.

  ## MCP
  - **What a batch breaks elsewhere is refused**: a section's anchor renamed or removed, a page deleted — a link the
    batch never touched left pointing at nothing — is refused with the element it broke ("Your change breaks element
    …"). What an untouched element already had wrong is still not held against the batch.

  - **A tree written whole is checked whole**: `plitzi_apply` held a batch to what its ops named, and an element written
    with its `children` named only its root — a page of sixty elements written under one `upsertElement` was saved with
    47 problems (anchors as props, links to anchors that were not there) the Space check found after. Every ref an op
    writes, however deep in `children`, and every element the batch makes — a repeat's rows, a spec's tree — is now held
    to the linter, and refused as any other. An element the batch changes without naming it is still not held to its
    old problems. The guide asks for `plitzi://issues` again before saying the work is done.

  - **Suggestions are the agent's call, and a reshape is asked first**: `plitzi_apply` answers `suggestionsNote` beside its
    `suggestions` — none is what the person asked; one that only tidies what the batch wrote is taken on the way, one that
    reshapes their space (pages into one page with data, blocks into a component or a layout, anything removed) is said,
    with what it changes and saves, and asked about once what they asked is done. One note, authoring's
    (`SUGGESTIONS_NOTE`), said alike by the CLI: `npm run author` prints it after its suggestions (`[suggestions]`, and
    `suggestionsNote` in `--json`), `plitzi space lint` after its report. The MCP guide, the CLI and authoring skills say
    the same; a `plitzi run`, with nobody to ask, still takes them.

- Updated dependencies [13a1eed]
  - @plitzi/sdk-authoring@0.40.13

## 0.40.12

### Patch Changes

- ab5f27b: ## Elements

  - **An element nothing draws is said only if it stays so**: a published page draws the not-found element for a moment
    where a plugin of its CDN will be, until the space's plugins are known, and the plugin then takes its place — said at
    once, every such page warned of a plugin it was drawing. It is said once it has stood for five seconds.

- Updated dependencies [ab5f27b]
  - @plitzi/sdk-authoring@0.40.12

## 0.40.11

### Patch Changes

- 34efe62: ## Builder

  - **A space's plugins are drawn in Preview**: the builder is drawn by a page of its host, whose SDK keeps a registry of
    that page's elements; shared by name, it reached the canvas, and in Preview every element of the space's own plugins
    — Meridian's globe, Kinetic's sunrise — drew nothing. The builder keeps it out: the canvas reads its own contexts.

  ## Elements
  - **An element nothing draws says so**: one whose type no component and no plugin of the page registers drew nothing on
    a live page and said nothing; it now says in the console which element it is, of which type, and how to fix it — once
    per type. A plugin whose server answers an error, whose module names no `type`, or that declares no element of the
    type asked, says that too, naming the plugin.

- Updated dependencies [34efe62]
  - @plitzi/sdk-authoring@0.40.11

## 0.40.10

### Patch Changes

- 56e1ac8: ## Builder

  - **The space's own animations are motion too**: the canvas holds them still with the declared motion while editing,
    and the header's motion button — and the dev tools' Replay — plays them again from the start with it, as often as
    wanted, where they ran on and were never restarted. A transition is neither held nor restarted.
  - **The motion button stays on across reloads**: kept with the builder's other view settings, so trying motion out no
    longer means pressing it again after each reload.
  - **Animations: a timeline instead of a column of inspectors**: a keyframes plays on its stage, is held at any moment
    with a slider from 0% to 100%, and marks each frame where it plays; one frame — the one picked — is edited at a time,
    and a frame is added where the playhead stands.

  ## Authoring
  - **`insecure-url`: a file a page loads over `http://`**: an image's `src`, a frame's, a video's `poster`, a `srcset`
    entry, an address a plugin's attribute holds, a `url()` in a selector's rules or `customCss`, a remote font — on an
    https page each is mixed content, blocked or upgraded and warned of in the console. Warned (a page served over plain
    http loads it as written); a link may still lead to an `http://` page. Said by authoring, the MCP, the builder's Space
    Issues and the publish gate; the review checklist, the MCP guide and the CLI's plugin notes say it in a line.

- Updated dependencies [56e1ac8]
  - @plitzi/sdk-authoring@0.40.10

## 0.40.9

### Patch Changes

- 44ee012: ## Elements

  - **A link to a section with no page of its own lands on that section of the page it is on**: `{ hash: 'plans' }`
    without an `href` (or with the `#` a link is declared with) was addressed `/##plans`, which names no element, and
    scrolled nothing. It is `#plans` now, scrolled as the link says. A section typed with its `#` is the section.

  ## MCP
  - **An agent asked to work on another space knows what to say**: `plitzi_spaces` names the space the connection is on,
    the person's other spaces and the steps to move it — only the person can, reconnecting and choosing it on the consent
    screen; the instructions send an agent there, on a connection with no space too. A deployment lists the spaces with
    the optional `authoring.spaces(grant)`.

- Updated dependencies [44ee012]
  - @plitzi/sdk-authoring@0.40.9

## 0.40.8

### Patch Changes

- a60a9cf: ## Authoring

  - **A class switched from data is refused where it cannot land**: a binding running `styleSelector` outside
    `initialState` at `styleSelectors.<key>` (`style-selector-target`), and a `style` binding onto something that is no
    CSS property (`binding-style-target-unknown`). Both were saved, styled nothing and wrote `style="base:…"` into the
    page. The class is switched in `initialState` at `to: 'styleSelectors.base'`; `styleSelector`'s description and the
    MCP guide say what `to` each category takes.
  - **`styleVariant` is refused where its variants never land** (`style-variant-target`), as `styleSelector` is: only
    `initialState` at `styleVariant` holds them — what `variantFrom` writes. The builder no longer offers it on any
    other target either.

  ## Builder
  - **A binding written by an agent opens and saves in the builder**: one with no condition (as the MCP, authoring and
    a binding saved untouched here write it) took the builder down at its condition step — the form put an empty object
    in its place, which the query builder could not draw. A condition with no rule is not written either.
  - **A transformer is offered only where it lands**: `styleSelector` in `initialState` at a slot's class
    (`styleSelectors.<key>`), never on a CSS property — the same rule authoring refuses it by (`transformerFits`,
    `@plitzi/sdk-shared/dataSource`). One a binding already runs stays listed, to be seen and changed.

- Updated dependencies [a60a9cf]
  - @plitzi/sdk-authoring@0.40.8

## 0.40.7

### Patch Changes

- c663eed: ## Builder

  - **A tab's panels are its own**: the open panels were kept where every tab keeps its builder state, so another tab
    opening one — a person's, or following an agent there — took this tab's view with it: a sketch went back to the
    canvas with its icon still lit. Each tab keeps its own (in its session), and a new tab opens with the panels the last
    one left. The page's name in the header opens the Pages panel as the sidebar does.
  - **Keyframes live in the style, beside the fonts** (`style.keyframes`), no longer as a block at the top of the space's
    `customCss`: compiled into the stylesheet with the rest, saved by their own mutations (`StyleSetKeyframes`,
    `StyleRemoveKeyframes`) and live events, and carried by a branch as the rest of the design — the Animations panel
    is no longer locked there. Keyframes written by hand in `customCss` are listed apart and moved in on the draft.
    **Stored spaces whose keyframes were written by the 0.40.6 editor keep them as CSS in `customCss`**: they still play,
    and the panel lists them to move in ("Edit … here").
  - The Animations panel counts the space's CSS among what plays a keyframes ("Advanced style"), beside its classes: a
    space written as code plays most of its keyframes there, and they read as unplayed. Undo and redo of a keyframes, a
    branch's changes and Activity name them ("Keyframes").

  ## MCP
  - `upsertKeyframes` / `deleteKeyframes` write the style's keyframes — a style operation, allowed on a branch — and read
    back in `plitzi://keyframes/{env}` (with the names still written by hand in `customCss`); the primer lists their
    names. They no longer appear in `plitzi://settings/{env}`. An `upsertKeyframes` of a hand-written name takes it out
    of `customCss`, on the draft only.

  ## Authoring
  - A space's `keyframes` author into `style.keyframes`, and a decompiled space reads them back from there. New
    suggestion `custom-css-keyframes`: `@keyframes` written by hand in `customCss` that the space's `keyframes` can hold.
    `heavy-animation` reads both.

- @plitzi/sdk-authoring@0.40.7

## 0.40.6

### Patch Changes

- adc7685: ## Builder

  - **The space's keyframes have a panel**: Assets → Animations lists them — global, any class plays one by name — each
    with the classes that play it, seen played on a square, and edited frame by frame (`from`, `50%`, `to`…) with the
    style inspector's own controls (opacity, transforms, filters, shadow, colours, then any property of the vocabulary).
    A new one starts as a fade; one is renamed only while no class plays it, and deleting one says which classes still
    do. Those written by hand in the space's CSS are listed too, played and counted as the rest, and moved into the
    editor with "Edit here" when their frames read as such. A class's Animations offer every one of them. The draft's,
    as the settings are: locked on a branch.

  - **The style inspector edits a class's animations**: Effects has an Animations list beside Transitions — a row per
    animation (a class may play several), its keyframes picked among the space's own (one it names that the space does
    not declare is said to play nothing), its duration, delay, curve, repeats, direction, what it keeps and whether it
    runs. They were the `animation-*` longhands, editable in Raw Style alone. The advanced CSS editor shows the space's
    CSS without its keyframes and keeps them as it saves, as it keeps the notifications' look.

  - **A rule under a layout's class is no longer called unused**: the style inspector walked an element's ancestors up
    to its page and stopped, so a class on the layout the page is drawn in (`stage`, around every element of its
    pages) read as around none — marked in amber, with "Remove unused" offering to delete rules that played. It walks on
    from the container the page goes into, through every layout around it.

  - **A link to a section lands on it in the preview**: the canvas is a frame of the builder's page, whose code runs in
    the builder's window — a page and its section (`/` + `#plans`) scrolled nothing, the section looked for in the
    builder's document, and a link to a section of the same page (`#plans`) was read against the builder's own address
    and took the frame there. The canvas scrolls to the section the address names while it is previewed
    (`useScrollToHash`, now in `@plitzi/sdk-navigation`, with the window the space is drawn in), and a section link goes
    through the router there.

  - **A sketch's page is one page for every width**: resized — by its handles, a breakpoint picked, `updatePage { width }`
    — a page or a free layer takes what it holds with it, each by its anchor per axis (`start`, `end`, `both` to
    stretch, `center`, `scale`; read off where it is across, the top down; said in the inspector's "Follows the width" and
    in the operations' `anchor`). Made narrower than its anchors fit, the page is laid out again for its width as "Tablet
    and phone" lays out its copies — what has no room stacked, headings smaller — and grows as tall as that needs. A row
    goes on to a next line and a grid to fewer columns where they no longer fit, an arranged layer drawn around what it
    holds takes the height that needs, and the handles show all of it live. Undo puts a resized page back with what it
    holds where it was. "Tablet and phone" keeps an arranged layer's arrangement in its copies.

  - **"Token values" reads the space's style tokens, as the canvas shows them**: `var(--x)` was looked up among the
    schema's variables only, and a colour — kept per scheme — never read as one; the inspector's values, swatches and
    gradient bars now read each token in the canvas's scheme (its `default` where it has none for it), a selector's own
    over the space's, a token named by another read through it. A control whose value a token gives is read-only while
    "Token values" is on, and says which token: the value is the token's, not the element's — a colour's picker opens
    no more and takes no typing. With them off, a colour written as a token (`var(--cta)`) paints its swatch with the
    token's colour, where it was empty (plitzi-ui 1.6.53).

  - **A sketch's flow plays without a render loop**: the player fits the page to its stage's width, and the stage's
    scrollbar came and went with the scale — a page about as tall as the stage lost its bar, grew, brought it back, until
    React stopped it ("Maximum update depth exceeded"). The stage keeps the bar's room (`scrollbar-gutter: stable`).

  - **Advanced style is locked on a branch**, as the settings are: the space's custom CSS is one of its settings, the
    draft's, which a branch never carries — the platform refused it there. A branch's classes and global and id styles mark
    the Tools panel, where the style inspector edits them, and no longer the Advanced style.

  - **A layout's shade no longer dims the page it frames**: loaded with a cold cache, or hovered as it finished loading,
    the canvas stayed dimmed below the height the shell was first drawn at — the shade was a `clip-path` with a hole,
    whose mask kept that first size. It is four bands of shade around the page now (`--plitzi-mask-*`), drawn only once
    measured (`data-plitzi-mask`).

  ## Elements
  - **An embed's `allow` is a few features, said and ticked**: what the page inside a frame may use was free text no
    catalogue named, so an agent found no way to let a player start by itself. It is declared, ticked in its settings
    ("What the page inside may use"), and held to `autoplay`, `encrypted-media`, `fullscreen`, `picture-in-picture`,
    `clipboard-write` and `web-share` (`FRAME_FEATURES`, `@plitzi/sdk-shared/frames`): another is refused when written
    (`embed-allow-unknown`) and never given to the frame — the visitor's camera, microphone or location are not another
    site's to ask for in this site's name. A space whose embed allows another feature is refused until it is taken out.

  - **An SVG's shapes drawn again with `<use>` show in the builder's canvas**: where the page's script policy is enforced
    — the canvas — the markup is cleaned by DOMPurify, which leaves `<use>` out, and a flower repeating its petal came
    out empty there while the published page drew it whole. `<use>` is kept, naming a shape of its own markup alone
    (`href="#petal"`); one that names another document loses that address.

  - **A link says how it scrolls to its section**: `scrollBehavior` (`smooth`, or `auto` — at once, as the page's CSS
    says) and `scrollBlock` (where the section lands: `start`, `center`, `end`, `nearest`), the "Scroll to" step's words,
    in its settings as "Scroll" and "Lands at" once it names a section. A navigation carries them (`NavigateHow.scroll`,
    in the router's state) to where the section is scrolled to; a section of its own page that the link says how to
    scroll to goes through the router too, resolved against the page it is on — read as an address alone, `#plans` was
    the home's. A link that says nothing is left to the browser, as before.

  ## MCP
  - **Keyframes are written by their own operations**: they were raw CSS in `customCss`, unchecked — a typo in a frame
    animated nothing, and a renamed one stopped every class that played it, with nothing said. `upsertKeyframes { name,
frames }` declares one or replaces it whole, checked as authoring checks one (its name, its offsets, every property
    in the style vocabulary), and `deleteKeyframes { name }` removes it; both are the draft's, refused on a branch. They
    read back as `keyframes` in `plitzi://settings/{env}`, apart from `customCss`, and `patchSettings` keeps them when it
    writes the space's CSS again; one written by hand in `customCss` under the name is replaced, and removed by name.
    The tool listing's budget is raised to 100.9k for them.

  - **A binding's `styleSelector` puts the class it names**: not appended — what it is by default, to replace the class —
    it answered nothing, and the element was left with no class. It answers the class it names, or, naming none, the one
    the bound value says.

  - **Twig reads a nested object to its own end**: `{{ {stage: {base: 'playing'}}|json_encode }}` ended at the inner
    object's `}}` and printed the rest as text, as did a string holding `}}`; an expression ends at the close outside its
    braces and quotes.

  - **An ancestor rule's weight is said**: it weighs what its class does — beats that class's base, never another class
    the element wears — in the guide and the authoring skill: put it on the class that sets the property.

  - **A CSS property outside the vocabulary says where it goes**: `contain`, `line-break` were refused as "Unknown CSS
    property", with nothing to write instead. The refusal says the vocabulary is what the style inspector edits and that
    standard CSS outside it goes in the space's `customCss`, under the class; a prefixed property whose standard one is
    in it (`-webkit-backface-visibility`) names that one. The guide and the authoring skill say the builder's canvas is
    hydrated in preview and Play only, so loops keyed on `[data-hydrated]` stand still while it is edited.

  - **A sketch's layers and objects take an `anchor`** (`add`, `update`; `null` reads it off where it is again), and
    `updatePage { width }` answers how many followed the page, or that it was laid out again for its width.

  - **A value of the wrong kind says what to write**: a style variable given a number, a scheme other than default, light
    and dark, a CSS value that is neither text nor a number, a schema variable given an object were answered "Invalid
    input" by the input's own check; each now says the shape it takes, before any operation runs.

  - **A branch's change says when its lines are cut short**: `plitzi_branches` lists each change's first 12 lines
    (`lines`), and now `linesLeftOut` says how many more there are — in the Activity. The builder's branch graph ends the
    list with "…and N more, in Activity".

  - **An agent looks again for what is new after Plitzi is updated**: the server's instructions and the guide
    (`plitzi://guide` § When Plitzi is updated) say to list tools and resources as a session starts, again when a tool,
    an operation or a resource the guide names is not there or the version changed (`serverInfo.version`,
    `server.version` in the primer), and to tell the person to reconnect when their client keeps an older list.

- @plitzi/sdk-authoring@0.40.6

## 0.40.5

### Patch Changes

- 373441f: ## Builder

  - **The sidebar's buttons are their size again**: an icon that carries the branch's mark took the `1em` a glyph is sized
    with over the button's own, and drew a 16 px button — the variables' icon at 8 px. Every one is 32 px again, the
    variables' glyph the size of the others.

- @plitzi/sdk-authoring@0.40.5

## 0.40.4

### Patch Changes

- b2200f6: ## Server

  - **The platform's maintenance is drawn as the server answers it**, its message and its end said: its 503 says
    `X-Plitzi-Maintenance: platform`, and a page's offline worker no longer draws over it the copy it kept of the space's
    own page — which came without its stylesheets, the body's margin first. Drawn for a server gone, that copy keeps its
    look: its stylesheets are the worker's kept ones while a proxy answers 502, 503 or 504 in the server's place.

  ## Authoring
  - **Style variables are held to the shapes the page reads**: a category that is none (`colors`), a name no `var(--…)`
    reads (`--gap`, `card gap`), or a value that is no CSS value (a number, empty, a scheme other than default, light
    and dark) is refused — `style-variable-category`, `style-variable-name`, `style-variable-value` — on the space's
    variables and on each selector's own. One rule (`styleVariableProblems`, `@plitzi/sdk-shared/style`) for authoring,
    the MCP and the platform's store. `StyleVariableValue` is text or text per scheme: a number no longer type-checks,
    and `STYLE_VARIABLE_CATEGORIES` is exported.

  - **A space variable of a type that is none, or holding a value its type does not, breaks the document**:
    `INVALID_VARIABLE_TYPE` and `VARIABLE_VALUE_TYPE` (`validateSchema`), held at every save. `SCHEMA_VARIABLE_TYPES`,
    `isSchemaVariableType` and `schemaVariableValueKind` (`@plitzi/sdk-shared`) are the one list of types and what each
    holds.

  - **A colour is an object of its schemes**: `StyleVariables['color']` is `Record<string, StyleThemeValue>` —
    `{ default, light?, dark? }` — so a bare `"#3e6a39"` no longer type-checks. A document that holds one is reported
    (`color-variable-not-object`) and fixed as its `default` by `fixSpace` — `plitzi space fix`, the builder's Fix
    issues — with the same CSS. `colorVariable` and `asColorVariable` (`@plitzi/sdk-shared/style`) write one; a tenant's
    brand and a sketch's tries are written so. `ELEMENT_FIXABLE_CODES`: the fixes an editor makes in passing.
    `colorVariablesAsObjects` (`@plitzi/sdk-shared/style`): a space's variables with every colour as an object, and the
    names of those that were bare — what a store holds itself to as it writes.

  ## MCP
  - **`upsertStyleVariable` refuses a name with its `--` and a value that is no CSS value** (a number, empty, a scheme
    other than default, light and dark), naming the shape to write; the guide says it.
  - **`upsertVariable` refuses a type that is none, and a value or sub-value its type does not hold** (`5`, not
    `"5"`; `true`, not `"true"`), naming the shape to write.

  - **`upsertStyleVariable` refuses a bare colour**, saying the object to write — the guide taught that a value "may be
    one string", and agents wrote colours the builder could not show. The guide says the shape now.

  - **`plitzi_branches`**: an agent lists the space's branches with their latest changes, compares one with the draft,
    makes one, brings it up to what the draft changed since, merges it once a review approves it as it is, and removes
    it — through the platform's own rules, refusals answered as data with a `code`. It could only work on a branch a
    person had made before.
  - **A dry run's look draws the batch's own classes**: `plitzi_apply` with `dryRun` and `look` drew a new element
    without the class the same batch made — the page draws the compiled stylesheet (`style.cache`), and the preview kept
    the stored one. It is compiled from the batch's style now, as a save compiles it.
  - `authoring.branches` is a group now: `open` (what it was — the open branches an agent's `branch` is checked
    against) beside `list`, `compare`, `create`, `update`, `merge` and `remove`. A host that gave it as a function gives
    `{ open }` and the rest.

  ## Builder
  - **Switches and checkboxes in forms show and keep their field's state** (`@plitzi/plitzi-ui` 1.6.52): a style
    variable's "Per theme", and a schema variable of type switch or checkbox, opened with what they hold and saved it.
    A schema variable's switch or checkbox is drawn at its own size: given the row's width, its track was 0 px wide.
  - **An edit comes back to the builder that made it no more**: the builder's id among a space's sessions is there from
    its first render. Made after it, the live stream was opened under an older id and every edit was handed back to its
    own builder — a space variable added was listed twice until the page was loaded again.
  - **A runtime waiting for its code says why**: Runtime → Environments reads "Waiting to start" and says whether Plitzi
    is under maintenance, the environment is, or the platform is out of reach — since when, and how many times it asked —
    where it read "Starting" for as long as it waited.

  - **A colour variable written once for every theme shows its swatch**: Variables → Style drew a colour only when it had
    a value per theme, so one an agent wrote as `"#3e6a39"` showed nothing until its form saved it again — and the form
    opened it empty, so saving it lost the colour. Both read it as its default now, and Fix issues keeps it as one.

  - **Working on a branch, the sidebar marks where its work is**: a dot on each panel that holds something the branch
    changes — Pages and Layers for its elements, Variables for its tokens and variables, Advanced style for its classes,
    Assets for its fonts, Server for its code, Settings — read again as the space changes.
  - **Branches: each point of the graph opens to what happened there** — what that change changed, a line each, or
    every change a folded row or a merge stands for — the lanes pushed down with it. On a branch's card, **See changes**
    opens the list of what it changes in place, and **Compare** sets it beside the draft (See changes did that before).
  - **A comparison lists what the branch changes**: "What it changes", beside the elements it outlines — in the
    preview's Compare and in a comparison of its own tab — so the styles and variables that outline nothing are said too.

  - **Every style variable shows and keeps what it holds**: a shadow, spacing or custom value per scheme (a deeper
    shadow in the dark) drew nothing in Variables → Style and opened empty, so saving it lost it — it is drawn per theme
    and edited so ("Per theme"); a colour kept as its default alone saves without inventing light and dark.
  - **A space variable is saved as its type holds it**: the form edited every value as text and saved `"5"` for a
    number and a switch's state as text — refused under 3 characters too. Each is saved as a number, a boolean or text,
    its sub-values with it.

  ## Shared
  - **`SpaceAddVariable` sends a variable's value as JSON** (`$value: Json`), as `SpaceUpdateVariable` did: a number or a
    switch's state is sent as it is, which a `String` refused. A server answering the builder's documents takes `Json`
    for `SpaceAddVariable`'s `value` and for `SpaceVariable`'s and its sub-values' `value`.

  - `SpaceRuntimeEnvironment.waitingFor` (`SpaceRuntimeWaiting`): why a runtime starting waits for its code, as it said
    when it last asked; asked for by `SpaceRuntimeQuery`.

  - `BranchOutcome` and `BranchRefusal` (`@plitzi/sdk-shared/branches`): a branch made, updated, merged or removed — or
    refused, with why.
  - `BranchChange.lines` (each change of a branch, what it changed — `BRANCH_CHANGE_LINES_MOST`) and
    `BranchComparison.kinds` (what kinds of the space a branch changes), asked for by `SpaceBranchesQuery` and
    `SpaceBranchCompareQuery`.

- @plitzi/sdk-authoring@0.40.4

## 0.40.3

### Patch Changes

- 2f44f17: ## Authoring

  - **What a maintenance or an outage did not say prints nothing**: a page's `{{ maintenance.message }}`, with no message
    given, was shown as written — to every visitor the maintenance held, and in the copy a CDN keeps for when the server
    is gone. `maintenance` and `unavailable` are whole when the page is drawn, as a component's props are: a field left
    out prints nothing. The skill, the MCP's guide and `explain` write the message with words of the page's own for when
    there is none — `{{ maintenance.message|default('Back in a few minutes.') }}`.

  ## Builder
  - **Settings → Domains: everything of an address in one place.** Add a domain, see the DNS records to create and
    check them now, choose where it is served (Plitzi, or a copy on a provider), its automation (protected, deploy hook),
    its Content-Security-Policy in one section — its mode (Plitzi's default, report only, enforce or off), each directive
    kind by kind, scripts first, and what its own pages reported this week —, its https (HSTS) and the sites that may
    frame it, headers of its own (Response headers), and remove it — each address on a page of its own. A policy depends
    on what an address's pages load, so each domain of yours has its own, or Plitzi's default. Plitzi's own addresses
    (`*.plitzi.app`, previews) are Plitzi's to secure and enforce its policy: their page says so, and none of it is set
    there. Publish keeps publishing, its history and maintenance:
    a domain's settings, "Connect a domain you own" and the header's Domains open Settings there. Who may see a domain
    stays in Publish, written with what it serves.
  - **Settings → Security**: each address as a row — its CSP mode, https, framing, directives and headers at
    a glance — opening its page in Domains; `security.txt` (moved from Search & AI) and the dev tools for visitors (moved
    from Advanced).
  - A link opens a view of the builder at one of its sections: `?panel=settings&section=domains`.
  - **The builder's modals are drawn inside its providers**: Publish read none of them — its "Connect a domain you own"
    and a domain's settings opened nothing over the canvas, and a version waiting for approval never offered "Ask for its
    review" (the reviews were out of its reach).
  - A domain's "Where it is served" offers Save only once something differs from what it keeps.

  ## Server
  - **A Content-Security-Policy of your own, kind by kind, and headers of your own, for every deployment**:
    `createServer`'s `security.contentSecurity` sets each directive — `script-src`, `default-src`, `connect-src`,
    `img-src`, `font-src`, `style-src`, `media-src`, `frame-src`, `worker-src`, `manifest-src`, `form-action`,
    `object-src`, `base-uri`, `upgradeInsecureRequests` — reported or enforced as `security.cspMode` says. `script-src` listed turns the page's scripts from `'strict-dynamic'` into a list: the render's nonce, the
    address, the origins of the server's own plugins (`PluginManager.remoteOrigins`) and what is listed, `'unsafe-eval'`
    and `'wasm-unsafe-eval'` among them; `object-src` and `base-uri` stay `'none'` until listed. `security.headers` adds
    headers to every response, over the defaults of the same name. A host adds its own through `space.resolve` (`SSRDeploymentSecurity.contentSecurity`,
    `.headers`). Both are checked as the server starts (`checkContentSecurity`, `checkResponseHeaders`,
    `@plitzi/sdk-kernel/http`): never `script-src 'none'`, which would stop the page itself, and no header something
    else sets — the policies, HSTS, framing, cookies, what the server says of what it sends — each refusal naming what
    sets it. Their words are `@plitzi/sdk-shared/responseSecurity`'s.
  - **`security.cspMode`** says the mode of the whole Content-Security-Policy — scripts and every directive listed —
    and a host's `SSRDeploymentSecurity.cspMode` its own; what the policy reports reaches `adapters.metering.cspReport`
    (`SSRCspReport`). The page says it on `<html data-plitzi-csp-mode>`, read by every copy of the SDK's shared code
    (`pageCspMode`, `cspEnforced`).

  ## Functions
  - **tasks written as an object is refused by name**: `defineFunctions({ tasks: { 'garden.tip': … } })` failed as
    "object is not iterable". The build says the file, that tasks is a list, and the shape to write —
    `tasks: [{ namespace: 'garden', action: 'tip', title, params: {}, run }]` — and a task without its namespace and
    action is named by its place.

  ## Shared
  - The builder's GraphQL documents for a space's domains and security: `SpaceSecurity`, `SpaceSetDomainSecurity`
    (`cspMode`, `contentSecurity`, `headers`), `SpaceAddDomain`, `SpaceVerifyDomain`, `SpaceRemoveDomain`; `SpaceTarget`
    says each domain's `dns` and `security`. `SpaceSecurity` says `plitziCspMode` and `serverCspMode`
    (`SpaceCspMode`) and its reports (`SpaceCspReport`).

- Updated dependencies [2f44f17]
  - @plitzi/sdk-authoring@0.40.3

## 0.40.2

### Patch Changes

- 829b8c3: ## CLI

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

- Updated dependencies [829b8c3]
  - @plitzi/sdk-authoring@0.40.2

## 0.40.1

### Patch Changes

- cd06921: ## Server

  - **The Google Fonts mirror reads `&amp;` as `&`**: a crawler that reads a page's head without decoding it (Facebook's
    link previews) asked `/_plitzi/fonts/google/css2?family=…&amp;family=…` and was answered 400; it now gets the page's
    own stylesheet, the same one kept once.

- Updated dependencies [cd06921]
  - @plitzi/sdk-authoring@0.40.1

## 0.40.0

### Minor Changes

- 6deebf7: ## Node

  - **Node 24.24.0 at least** (`^24.24.0 || >=26.15.0`, `NODE_RANGE`): December's security release fixes 17 issues, four
    high — an HTTP/2 stream reset that crashes a server (CVE-2026-143941), a TLS 1.2 renegotiation that keeps
    `socket.authorized`, and llhttp, undici and OpenSSL. Every project the CLI makes, every package that runs in Node and
    the examples ask for it, CI runs it (`.nvmrc`), and `plitzi doctor` warns of 24.22.1 now as `node-unpatched`, saying
    `nvm install 24.24.0`.

  ## Server
  - **The grant screen keeps its button in sight**: a member of many spaces saw a list as long as all of them, "Allow
    access" far below it. The list scrolls in a room of its own, shadows at its edges saying there is more.

  ## Builder
  - **Sketches**: an entry of the sidebar beside the map that draws, on the builder's own ground and with both sidebars
    kept, a free surface of pages made of the space's own elements and design — at desktop, tablet or phone width —
    dragged, resized and lined up with guides, grouped into layers that stack as rows, columns or grids, undone, played as
    a prototype through their links, compared page with page. Kept by the platform per space (`sketchesPerSpace` and
    `sketchPictureMb` grow with the plan), worked on together — each person's pointer, selection and drag live, a view to
    follow, an agent's writes played as they arrive, one thing at a time as on the canvas — commented on and listed in the
    activity. Nothing of it reaches the space until a person chooses: a page made a page of the space (what of it and
    which layers, its free layers laid out, its looks made classes, seen at three widths first), a flow at once, a
    snippet, or a new space of its pages — blocks drawn more than once offered, one by one, as components. "Explore in a
    sketch" on a page or a container of the canvas draws it into one, the rest of the page dimmed around a part, and
    writes back only what changed, saying what changed in the space meanwhile. A sketch starts fast from a library (+) of
    whole pages and blocks — a top bar, heroes, pricing, forms, a dashboard… — laid out for the page's width and painted
    with the space's own tokens, clicked or dragged in; an empty page offers them in its middle; what a team lays out
    every time is kept as a block of the sketch, and carried to another by its code. A tray drags notes and elements
    straight onto a page, a double click makes a page, tools are numbered as Pizarra's, and the laser (K), words said at
    the cursor (/) and reactions are shown to everyone on the sketch. ⌘K finds and runs anything by its name, a right click opens a menu of the same actions, ⌥ held shows distances to the neighbours, ⌥⌘C/⌥⌘V copy a look onto others, a selected page has a + between its sections and a section is swapped for another block in its place. Another take on a page — another colour, mirrored, its tablet and phone versions laid out again for each width —
    is made beside it to compare (light or dark is the builder's canvas theme, as the space's pages are), a selected page and layer have floating tools of their own, collaborators' selections —
    a page, notes, several things at once — are outlined and named, a rectangle over the sketch's ground selects several
    pages, loose elements and notes to move, line up or delete together, and "Ask an agent" writes the request to paste in
    one, naming the sketch and page. Every layer is free: auto-layout is an act ("Lay them out") that leaves each thing
    where it put it, and whatever is dragged stays in sight and lands exactly where it is let go — onto another layer,
    another page, or loose on the sketch, with no page around it. See `docs/en/sketches.md`.

  - An agent's big change — a whole page written at once — is played piece by piece, each about 90 ms and the whole at most 14 s (it was squeezed into 2.4 s), on the canvas and on a sketch alike; following someone on a sketch glides the view to them instead of jumping. Its "Build speed" slows it down: from Auto (as above) to a fixed 60–500 ms each element.
  - The canvas and the element previews are drawn in the canvas's theme (its header's switch) whatever the machine's:
    their frame's root wears the theme's class, as a published page wears its visitor's. A space left to the system
    followed the machine inside the frame, and a dark canvas on a light machine was drawn half light.
  - A sketch's inspector is three tabs — Properties, Issues, Comments — each with what asks for a look counted: issues
    are cards that say what they mean and how to fix them, a page's listing everything on it a click from its layer;
    comments are read, answered and written in place. A layer's dot opens its issues, its count its comments, and
    "Comment on it" among the selection's tools puts the pointer in a new comment. Properties show only what changes how
    each is drawn — a text's words, alignment and line height, a ground's fill, corners, border and shadow — each with
    its control: colours from the
    space's by name with a swatch to pick any, weights and shadows by name, opacity as a percentage (100% unset), sizes
    with their unit and default; keeping as a block, deleting and starting a flow are icons beside the title, and the
    takes one row. Saying something at the cursor has a bullhorn in the tray, no longer a comment's icon. A sketch's thread in the Comments
    panel no longer reads as on a removed element.
  - Sketches fit smaller windows: the toolbar is one row (its search folds into a button, its actions into icons) and
    the layers, library and inspector sit under it; the layers fold to their header; the minimap is smaller on a
    narrower sketch; the inspector is compact (several values to a row); a page zoomed far out keeps its Play button in
    its title bar; and on a touch screen the handles stay small, reaching further than drawn. Playing a flow, any page is
    a step away — ← → or the player's list — and ↑ ↓ scroll it; going to another page no longer breaks the builder.
  - The Agent panel is in two tabs, Set up and Prompts, under the agent (a select) and the way — as a collaborator, or on
    your computer — chosen above them; how an agent's changes show here (Watch it build, Build speed, Follow it when it
    joins) opens from its gear, for any agent and either way. It keeps the agent, the way and the tab for next time.
  - Following a collaborator on the canvas looks at the page at their zoom too, as they change it; an agent's replay
    keeps the person's own zoom. A sketch page made a page of the space keeps its links in the preview, takes its comments
    with it, and is no longer refused when its top layer is named as the page (a snippet named as the page it goes into
    kept pointing at that page — \`fitSnippet\`). The canvas's link to the space is named for a screen reader.

  ## Authoring
  - **Drafts on a sketch**: a page is drawn as a design or as a draft (`fidelity`, `SKETCH_FIDELITIES`) — a wireframe in
    plain greys or hand-drawn in pencil, the same layers and objects as their structure alone, switched from the page's
    tools; the library says how new pages are drawn, and what is dragged onto a page drawn another way is drawn as it will
    be there. A draft converts as structure (`SKETCH_DRAFT_LEFT_OUT`, `asStructure`); an agent makes one with `addPage {
fidelity: 'wireframe' | 'hand-drawn' }`. Moving something, a middle lines up before a nearer edge, so centring shows
    down a page as across it.
  - **An agent tells a sketch from the space**: the MCP's first words, the guide (§ Sketches) and `plitzi_sketches`,
    `plitzi_sketch` and `plitzi_add_page` each say a sketch's pages are not the space's and which tool makes which; the
    guide lists `add`'s own `id` (what a layer holds names it in the same write), `textAlign`'s values and the sizes a
    sketch holds controls and words to.
  - **A sketch's words measured fairly**: `sketch-text-overflow` counted a space after a line's last word, so a line that
    fit was broken and a box that held its words was refused (a 60px two-line heading read as three lines). A space is
    counted between words only.
  - **A sketch's link lays its words down the middle of its box** (`sketchWordsCss`, `@plitzi/sdk-shared/sketch`), as a
    button's are — drawn so on the sketch, written so when it is converted or written back: a link at least as tall as a
    finger no longer has its words on its top.

  - **`image-without-picture`**: an `image` with no `src`, no `fallbackSrc` and nothing bound to its picture is an empty
    frame. Written and warned — and, as the first code that holds a space from publishing (`holdsPublishing`), listed
    with the space's errors by `spaceIssues`, so Space Issues, the MCP and the publish gate stop on it until it is set.
  - **`declaredClasses`** (`authorSpace`/`authorSnippet` option): the classes the space a snippet goes into declares
    already — named by its elements without being declared again, and never written. `addSpec` passes the space's: a
    tree wears the space's own classes as they are, where naming one was refused (`class-undeclared`) and declaring it
    again replaced it.
  - **Previews with operations** read the space whole (`adapters.space.editableDocument`, optional): a page server whose
    `document` hands renders only their part of the style answered them 500.
  - **Sketch blocks** (`SKETCH_BLOCKS`, `SKETCH_PAGE_TEMPLATES`, `blockOperations`, `sketchTemplateOperations`): blocks
    and page templates as the operations that write them — laid out, then written as free layers — at any page width
    and in a space's tokens
    (`sketchBlockPalette`) — every one written by an agent with nothing to look at. A sketch keeps blocks of its own
    (`keepBlock`, `pasteBlock`, `updateBlock`, `deleteBlock`; `Sketch.blocks`), in the MCP's operations too.
  - **`sketch-positioned`** replaces `sketch-side-by-side`: a free layer is said only when what it holds overlaps — the
    one layout the conversion keeps where it was drawn; what sits side by side converts as a row that stacks on a phone.
  - **`plitzi_sketches` and `plitzi_sketch`** over the MCP and **`plitzi space sketch`** in the CLI: a space's sketches
    read as lines and written by operations, held to every check of `sdk-authoring`.

### Patch Changes

- Updated dependencies [6deebf7]
  - @plitzi/sdk-authoring@0.40.0

## 0.39.46

### Patch Changes

- 29a5d1a: The space's activity — who changed what, why, what went out and what failed — is read in the builder's own sidebar,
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

- Updated dependencies [29a5d1a]
  - @plitzi/sdk-authoring@0.39.46

## 0.39.45

### Patch Changes

- d243a9c: A space made from the blank one or from a template can carry its own name wherever it names itself; an agent's changes
  arrive in the builder one by one, its cursor on each, instead of all at once.

  ## Builder
  - **An agent's change is played on the canvas as it arrives**: each element it added or changed on the page open comes
    in the order the page draws it — a parent before its children — and its cursor goes to each, so the person watches
    the page being built instead of finding it done. Only how it is shown: the document it ends in is the one the agent
    saved. "Watch it build", in the Agent panel, turns it off (the change then arrives at once, as before), and so does
    the system's reduced motion. An edit of the person's meanwhile ends the play, the rest of the change put on their
    edit rather than over it.
  - **Follow a collaborator from the header**: pressed, their avatar opens the page they have open, brings their cursor —
    or, with none on the canvas, what they selected — into view, and keeps the canvas with them as they work: scrolled to
    what their cursor goes to, and onto the pages they open (an agent's change on another page is played there). Their
    avatar says "Following" in the header, the others set back; a bar over the canvas says whom it follows and stops it, as the avatar pressed again or Escape do; its
    "Onto other pages" switch keeps the canvas on the page open instead, for an agent that works on several. Nobody
    followed, nothing moves the canvas but the person. A collaborator editing what is not a page is said so instead.
    An agent that joins is followed at once, unless someone is followed already — "Follow it when it joins", in the
    Agent panel, turns that off. One that leaves and comes back is joining again.
  - **The preview plays the arrivals that wait to be seen**: an element added to the canvas after the preview started —
    any of them, the canvas being drawn anew — was taken for something else (it is of the frame's window, never an
    `instanceof` the editor's `Element`), never watched, and stayed at its start, invisible.
  - **The Agent panel says where to sign in**: each agent's sign-in is its steps — the command in a terminal, or the
    session to start and what to type inside it (Claude Code's `/mcp`), then the space chosen in the browser — instead
    of a lone command whose place was in a note.

  ## Authoring
  - **`nameSpace(schema, name)` names a space's document as the space it now is**: its `definition.name`, its
    `settings.siteName` (what a tab and a shared link call the site) and each page's JSON-LD that named the site — so a
    space made from the blank one, or from a template, no longer calls itself "New space" or the template's name. JSON-LD
    about something else and the pages' own words are left as they were.
  - **A binding whose source names an element that publishes none is refused** (`MISMATCHED_BINDING_SOURCE`): a list's
    section named in the list's place (`list_values` for `values-list`) resolved to nothing and rendered its rows empty,
    said by no check. Only a head some catalogued type publishes under is read so, so a plugin's own source is left alone.
    Every door says it — authoring, the MCP, the builder's Space check and the publish gate.
  - **`spaceIssues(documents, { pluginTypes, stylesheets })`**: a space's errors, warnings and shorter ways as every surface
    lists them — the builder's Space check, the publish gate, `plitzi://issues` — each with its element, whether it fixes
    itself and what to write instead (`SpaceIssue`, `SpaceSuggestion`). Suggestions are read only off a document with no
    error.
  - **`repeated-on-pages` no longer takes shapes for one block**: copies that say nothing — no words, address, picture or
    value read — and differ only in their classes are drawings alike in form (four faces, four jars), not a block
    styled per page.

  ## MCP
  - **`apply` saves the style before the document**, so a builder shown the change as it arrives draws each new element
    with the classes it already has. `SPACE_UPDATED` says who made it (`by.instanceId`), for the builder to play an agent's
    change; a server that does not say is shown the change at once, as before.
  - **`apply` says the warnings about the space itself that a batch brings** — a class whose tablet rule phones never
    get, a token, a colour, a font: they name no element, and were dropped, so an agent never heard what the builder's
    Space check then showed. One the space already had is not the batch's, and is not said.
  - **A token a batch declares is known to the rest of the batch**: a theme and the classes that wear it, written
    together, no longer warn `Unknown style variable` for each.
  - **Style ops take `compact`** — tablet and mobile at once, as authoring does — in a class, a global or id style and
    every part inside them (states, variants, pseudo-elements, ancestors, conditions, slots); a `tablet` or `mobile` rule
    of their own is laid over it. Each breakpoint is a range laid over the desktop alone, so a `tablet` rule never
    reaches a phone: `tablet-rule-skips-mobile` said to write it under `compact`, which the MCP did not take until now.
    It is expanded before the batch is read, so what is stored is the three breakpoints the style has.
  - **A binding to a source of the space's own elements, or the batch's, is no longer warned "not seen"**: said of every
    new binding, right or wrong, it taught an agent to skip it; a wrong one is refused, with its reason.
  - **`plitzi://issues/{env}` reads the Space check whole**: errors, warnings and suggestions of the space as the builder
    lists them. A batch's answer says only what it brought; an agent joining a space reads what it already has here.
  - **`plitzi://schema/{env}/components` opens over the wire**: read by the resolver but never registered, it answered
    "not found" to every client the guide sent to it.
  - **A component's root is patched like any element** (`patchElement`, `pageRef` the component): its classes and its
    tag, never a new name. A page's root is still the page's, written by `upsertPage`.
  - The guide says to build a page a section per batch, and to read `plitzi://issues` on joining a space.

- Updated dependencies [d243a9c]
  - @plitzi/sdk-authoring@0.39.45

## 0.39.44

### Patch Changes

- a5b3b47: The unavailable page is marked in red in the builder and its settings name the providers it is about; `author` offers the
  maintenance and unavailable pages where a space is worth them.

  ## Builder
  - **The unavailable page is marked in red in the Pages panel**, as what it stands for — the space not served as it
    should be — rather than in violet, which said nothing of it. The 404 page keeps amber, and the maintenance page sky.
  - **The unavailable page's settings say which providers its last two cases are about**: the space's providers marked
    "Essential to the page", each with the page it is on — or that there is none, and how to make one — and what "too
    slow" is: the server's wait for a provider, 5 s unless the deployment sets another (`rsc.elementTimeoutMs`). That
    default is `DEFAULT_ELEMENT_TIMEOUT_MS` (`@plitzi/sdk-shared/schema`), beside `essentialServerElementsOf`.

  ## Server
  - **An essential provider whose service answers the request is not failing.** Any answer but a 2xx drew the
    unavailable page: a record not there (404) or a visitor not let in (401, 403) was said as the service being down.
    Failing is no answer, a 5xx, a 408 or a 429 (`SSRRscData.failed`); another 4xx draws the page as written — its
    `notFound`, its refusal.

  ## Authoring
  - **The maintenance and unavailable pages are suggested where a space is worth them**, as the 404 page is
    (`not-found-page`): `maintenance-page` to a space whose pages ask its server — a server provider, a form, a flow's
    server step — which Plitzi refuses to put under maintenance without one; `unavailable-page` to one whose pages read
    server providers (with an essential one, `essential-unshown` warns instead). Declined with `quiet` on the home page.
    The skill's new `standalone-pages` reference says which of the three a space needs and how each is written (moved out
    of `layouts`), the MCP guide says it in a line each, and the catalog template has both pages.

- Updated dependencies [a5b3b47]
  - @plitzi/sdk-authoring@0.39.44

## 0.39.43

### Patch Changes

- 8151cbb: The server's copy of a space's unavailable page goes with the space's pages.

  ## Server
  - **The copy of an unavailable page is dropped with its space's pages.** The copy the server keeps of a host's
    unavailable page for when it cannot read the space (`platformDown`) was kept by host alone, for 30 days, whatever
    changed: the page edited, removed or its space deleted, the copy drawn before still stood in for it. It is kept with
    the space and environment it was drawn of, and `server.cache.invalidate` — and an API's `createCacheInvalidator` —
    drops it as it drops the pages: in every process, and in Redis once for every replica. The next page served draws it
    again where the space still has one. In Redis it is `{unavailable}:copy:<host>` now: the copies kept under
    `unavailable-copy:<host>` by 0.39.42 are read no more, and expire within 30 days.
  - **`server.cache` is always there.** With `cache.ttlMs` and `rsc.cacheTtlMs` at 0 it was `null`; the copies of the
    unavailable pages are kept either way, so it is the one way to drop them. `server.cache?.` still works; it is never
    needed.

- Updated dependencies [8151cbb]
  - @plitzi/sdk-authoring@0.39.43

## 0.39.42

### Patch Changes

- 809f5b6: A kept page is drawn again when the deployment would draw it otherwise, and a page with its providers' data is kept
  seconds in every environment.

  ## Server
  - **A kept page drawn with what no longer holds is drawn again.** The badge, the quota's notices and the analytics key
    a deployment's meter decides are drawn into the page, and change with no write to the space — a plan that removes the
    badge, a quota spent or reset, a key rotated. A kept page was served with the old ones until its TTL ran out; each
    hit now compares what the page was drawn with to what the meter says, and draws it again when they differ, counting
    the visit once. The shared page store's envelope is `v3` (it carries that), so a replica of the release before reads
    the new pages as none, and the other way round.
  - **The pages are shared under the SDK they load.** A replica of the build before, still finishing a rollout, kept its
    pages where the new build read them: drawn for the old SDK, served with the new for a whole TTL.
  - **`cache.draftDataTtlMs` is `cache.dataTtlMs`, for every environment, 15 s by default.** A published page drawn with
    its server providers' data was kept the cache's whole TTL — minutes of old data; it is kept these seconds now, as the
    draft's were. A page whose data is all deferred is the space alone, kept the whole TTL.

  - **One copy of a space's document per process, and one per deployment.** The page server kept the space twice — the
    holder by `space.version` (`withHeldDocuments`) and its own TTL cache (`caches.offlineData`, gone with its keys) —
    and a replica that did not hold it asked the space's store, however many held it already. The holder is the one
    copy: by a byte budget (`HELD_BYTES`, 64 MB) rather than 32 documents, read by every render, RSC read, stylesheet and
    icon face; `space.held` answers what it holds, its version asked within `HELD_CHECKED_MS` (5 s), asking nothing (what
    a page served from the cache asks for its audiences: it asked the store on every hit, and waited its whole timeout
    while the store was gone). Beside each document Redis keeps the version its space was last read at: a process that
    holds nothing of a space while its store cannot say what it is at (started during an outage) serves that one. Given `redis`, each document is shared there by its version
    (`SHARED_DOCUMENT_TTL_S`), so the store is asked once per version for the whole deployment, and a replica started
    while it is gone renders what Redis keeps. `withSpaceReads` takes `{ redis }` for it.

  - **A page waiting for its server providers is kept as a shell, and each visit draws only their branches.**
    React's partial prerender (`react-dom/static`): the page is drawn with every provider it waits for left out
    (`RSC_POSTPONED`, each server element in a boundary of its own), the shell and a few hundred bytes of state kept the
    cache's whole TTL — in the shared store too (envelope `v4`), so any replica resumes it — and a visit draws those
    branches alone with what the providers answer then (`resume`) — put in their place before the page leaves, the
    page React draws in one pass (`spliceBranches`), never streamed after it for a script to move — their answers beside the page
    (`#plitzi-rsc-answers`) for the browser to hydrate with. What a visit drew is reused for `cache.dataTtlMs` (15 s),
    one draw at a time. No answer is ever kept in the shell; the rest of the page is drawn once per TTL.
    Each provider drawn apart is in a boundary of its own on the page server alone (`SSRRscData.drawnApart`, the outermost
    only), and the page leaves without it: what the browser hydrates is the page as one render, with no boundary — one
    there hydrated its content after the rest of the page, whose effects had moved the stores it read (#418).
    What React writes beside a branch for the browser to fetch early (an image's `<link rel="preload">`) goes in the head;
    anything else it does not read, and the page is prepared again postponing nothing and drawn whole, said in the log.
    A visit whose branches cannot be drawn (a store the providers read gone) is served the last page drawn for the shell.
    `cache.postponeData` (default true) turns it off; a page whose head or status reads a provider, or one streamed, is
    kept with its answers for `cache.dataTtlMs` as before.

  - **A page of its own for when the space cannot be served.** A new page type, `unavailable` — one per space, written
    like any page (the builder's Pages panel, `upsertPage { pageType: "unavailable" }`, `type: 'unavailable'`) — is
    drawn in the page's place, at its address, with a 503, `Retry-After` and `X-Plitzi-Unavailable: <reason>`, in the
    cases its `unavailableWhen` chooses (every one when left out): the server cannot be reached (`serverDown`: the
    browser's offline worker keeps it before the maintenance copy, and `/_plitzi/unavailable` answers it to a proxy or a
    CDN as `/_plitzi/maintenance` does), the server cannot read nor resolve the space (`platformDown`: it keeps a copy of
    its own, in memory and in Redis for every replica), or a server provider marked `essential: true` failed or answered
    nothing within its budget (`providerFailed`, `providerSlow`). A provider not marked arrives empty as before; an
    essential one is never deferred. A page navigated to is drawn so too, before it is painted: what the server said of
    the destination is kept with its payload (`rsc.unavailable`) until the visitor is there. The page reads why from the
    global source `unavailable` (`on`, `reason`, `providers`). The linter says the misuses: `unavailable-when`,
    `unavailable-page-twice`, `unavailable-page-server`, `essential-not-server`, `essential-unshown`.

  ## SDK
  - **A page rendered with `render()` and a `webKey` runs its server elements, actions and channels.** It was told none of
    where they answer (`server.ssr` came only in a drawn page's bootstrap), and could not name its space there: its server
    elements stayed empty, its flows' server steps inert, its channels closed. `/_plitzi/space.json` answers them beside the
    space (`endpoints`, one function with the bootstrap's: `pageEndpointsOf`); the page sends its key with each call
    (`withServerCredential`, `serverCredential` in the store) and listens on the stream, and the page server and a worker
    answer the key's origins (`renderGrantPreflightStage`, `renderGrantCorsStage` in `@plitzi/sdk-kernel/http`). A
    plugin's own route (`usePluginRoute`) is a URL its code fetches itself: on such a page it sends no key yet.

  - **A page rendered with `render()` and a `webKey` draws its space again.** Its state before the server answered was
    said as a space with no schema, and since the space in parts (0.39.x) every page that asked for its space threw as it
    mounted (`Cannot read properties of undefined (reading 'parts')`) and drew nothing. Until there is a space there is
    none, and nothing reads one.

  - **The SDK finds its own files beside it.** The stylesheets of the `iframe` and `shadow` render modes, the icons and
    the dev tools' panel were asked at the page's root (`/plitzi-sdk.css`): a page loading the SDK from a CDN or a
    sub-path drew them unstyled, and `sdkStylePath` was never read. They resolve beside the running `plitzi-sdk.js` now
    (`modules/App/sdkAssets.ts`); `sdkIconsStylePath` and `sdkDevToolsStylePath` still say where when a bundler moved it.

  - **What a run writes of the space's data is on its pages from the next visit.** A write to the space's `kv` — the
    tenant's keys, or the space's — dropped nothing: the pages and answers kept of it showed the old data until their TTL,
    though the action said "on your page from the next visit" (Turnero's menu). The run tells the page server
    (`PageEngine.dataChanged`, `action.onDataChanged`), which drops that space's — that tenant's — on every replica; a
    worker says it on the page cache bus (`SPACE_DATA_TOPIC`, `pageCacheBusOf` in `@plitzi/sdk-kernel/engine`). A render's
    own writes are not said: a page counting its views would drop itself on every one.

  - **A space whose people cannot be reached is drawn for nobody signed in.** On a space that signs its own people in,
    every request asks for its auth (`adapters.users.spaces`); where its store did not answer, every page of it failed for
    every visitor. Its pages are now drawn for nobody signed in — never as the deployment's people, a realm apart — and
    its flows under `auth.basePath` answer 503 (`accounts_unavailable`), said in the log once a minute per space.

  ## Migrations
  - `dataTtlOption`: renames `draftDataTtlMs` to `dataTtlMs` where a file imports `@plitzi/sdk-server`
    (`plitzi upgrade migrations`).

- Updated dependencies [809f5b6]
  - @plitzi/sdk-authoring@0.39.42

## 0.39.41

### Patch Changes

- a594d7f: A page server given `redis` shares its pages through it, and a space's pages go on while its database is gone.

  ## Server
  - **The pages are shared through `redis`, as reported.** A page server given `redis` and no `cache.store` of its own
    built the Redis page store, said so at boot ("shared by every replica (cache.store)") and never wrote a page to it:
    each process kept its own. Every replica now keeps and reads the pages there, so a new one — a scale-up, a restart —
    starts with them, and serves them though the space's database is gone.
  - **A held space document is served while its version cannot be read.** Every request asks `space.version`; that
    store gone, a space failed every page it had already drawn. The document held in the process is answered instead,
    and the version asked again on the next request. With nothing held, the request fails as before.

- Updated dependencies [a594d7f]
  - @plitzi/sdk-authoring@0.39.41

## 0.39.40

### Patch Changes

- 4717914: `kv` is said to be working state, never a space's records; a Redis that goes prints no unhandled errors.

  ## Docs
  - **`kv` is working state, not a database.** Counters, claims, a run's progress, a short-lived value: what a
    deployment may lose whole — a Redis restarted empty, a key evicted — with nothing breaking when it does. A space's
    records (bookings, orders, what a person saved) go to a database it reaches — a connector, `db.query` — never to `kv`
    alone. The docs said "anything that must outlive the call goes to `ctx.kv`"; `ActionKvAdapter`, the `kv` store's
    section of the server actions guide, the functions guide and the CLI skill's functions reference now say this.

  ## Server
  - **The listening connection the server opens on a shared Redis listens to its own errors.** `redisSubscriberOf`
    duplicated the client with no `error` listener, so while Redis was gone `ioredis` printed "Unhandled error event" for
    every attempt to reconnect, on every role — and an emitter whose `error` nobody listens to can end the process. The
    outage is the client's own connection's to say, once; what listens on it reads `close`, `reconnecting` and `ready`.

- Updated dependencies [4717914]
  - @plitzi/sdk-authoring@0.39.40

## 0.39.39

### Patch Changes

- 829a09f: A flow that changes kept state as the page loads keeps its change.

  ## Runtime
  - **A key the page started with as it was kept is not put back over a change made as the page loaded.** With
    `keepState`, what was kept comes back after hydration, once auth has settled, and it won over every key it held —
    a painted one too, which the page had started with already. A flow that changed one as the page loaded (Plitzi's
    dashboard taking a space that answered 404 out of the recent ones) was undone a moment later, on a full load only:
    a link inside the app, restored long before, kept the change. A key the page started with as it was kept now keeps
    what it holds when the restore lands; a key the page started with otherwise, or did not start with, is restored as
    before.

- Updated dependencies [829a09f]
  - @plitzi/sdk-authoring@0.39.39

## 0.39.38

### Patch Changes

- 6a962d4: A server provider's error says the status its address answered, and every page drawn says where its time went.

  ## Server
  - **A server provider's error says the status its address answered, as a browser provider's does.** A provider with
    `runtime: 'server'` and a `query` that answered 404 told `onApiError` nothing of it: the page server turned any
    answer that was no success into an element left out, and a flow's condition on `status` never held. The status now
    travels with the failure in every deployment (`RSC_FAILED_STATUS` beside `RSC_FAILURE`) — never the answer's body,
    which stays on the server — and the provider's answer, `onApiError` and its bindings read it (`status`); its message
    says "The data provider answered 404". What counts as a failure, what is logged and what is cached are unchanged.
  - **Every page the server draws says where its time went, in production too.** `Server-Timing` was sent only while
    developing; it now goes out with every page drawn — each middleware, the render's phases (`schema`, `plugins`,
    `rsc`, `react`…) and `total` — so a proxy can log it per space and tell slow data from a heavy page from Plitzi. A
    page served kept says nothing of a render it did not do, and the one-line summary is logged only while developing.
    It costs a few clock reads a page; a deployment that would rather not show it to visitors hides it at its proxy
    (`proxy_hide_header Server-Timing`), as Plitzi's does.

- Updated dependencies [6a962d4]
  - @plitzi/sdk-authoring@0.39.38

## 0.39.37

### Patch Changes

- ed786b2: A project's server says which `@plitzi/sdk-server` it is when it starts.

  ## Server
  - **A project's server starts with a banner that names its build.** `yarn start` said `pages on …` and nothing of
    which `@plitzi/sdk-server` was running — the first thing asked of a self-hosted server that misbehaves. It now prints
    the version, the space, where it is read from (`local` — the project's `src/space` — or `cloud`, with the environment,
    a pinned revision and another server when `.env` names them), the mode (development or production, and the
    environment a space in the project is served as), the local address and the network's — or how to open it to one — and how long it took to answer, coloured on a
    terminal that takes colour (`NO_COLOR` turns it off). `tmp/dev-server.json` is unchanged: it is what a tool reads.

  ## CLI
  - **`page check` says that it reads a page held still**, as a visitor who asked for less motion — an animation at its
    end, a `video` with `autoPlay` on its poster, a flow chained to `onVideoEnd` already run — in its help, the README and
    the skill. It always did; a run wrote a Playwright script of its own to check that case.
  - **A project's `AGENTS.md` says when a page rebuilt from another site is done:** once
    `page shot <path> --compare <url>` at 1440 and 390 px shows no section worse than the original — `verify` knows
    nothing of the original.

  ## Builder
  - **Typography's advanced rows have Smoothing (macOS).** Safari and Chromium on macOS thicken light text on a dark
    ground unless told `antialiased`, and Firefox there reads a property of its own: one choice writes both
    (`-webkit-font-smoothing` and `-moz-osx-font-smoothing`, as Tailwind's `antialiased` and `subpixel-antialiased` do),
    and Auto takes both away. Elsewhere neither does anything. The two were in the style vocabulary with no control that
    edits them; the vocabulary is what the inspector edits.

  ## Elements
  - **A link no longer navigates when a control inside it cancelled the click.** A card that is a link with a button in
    it — a "Remove" in its menu — opened the page it leads to: the button's flow cancelled the click, the browser did
    not follow it, and the link's own handler navigated in place anyway. It now reads `defaultPrevented`, as
    react-router's own `Link` does; a control whose flow propagates (`propagateEvent: true`) leaves the link followed.

  ## Authoring
  - **`css-property-unknown` no longer promises a property "until it is" in the vocabulary.** The vocabulary is what the
    builder's style inspector edits, and a property joins it only with its control there: standard CSS outside it is
    written in the space's `customCss`, under the element's class — the refusal and `authoring-errors.md` say so.
  - **The skill says plainly that `bind`'s map takes a source's name and nothing else**: a binding with a template is
    `bindTemplate` in the array, and `{ source, template }` is `visible`'s object form only — a run wrote it in `bind`
    after using it in `visible`.

- Updated dependencies [ed786b2]
  - @plitzi/sdk-authoring@0.39.37

## 0.39.36

### Patch Changes

- c76866f: `upgrade` says when the running server must restart, `check` pairs repeated elements, and a `video` honours reduced motion.

  ## Builder
  - **The canvas and every preview paint the ground of the scheme they declare.** The frame's `body` was a fixed white
    under `.builder-iframe`'s `color: initial`, which follows the scheme: in a dark space, whatever set no colour of its
    own — Transform And Import's preview of a Markdown or plain HTML snippet, an element dropped before it is styled —
    drew white text on white. The frame now takes the browser's own ground and text for its scheme (`Canvas`,
    `CanvasText`), as a published page in that scheme does under a space that paints neither.

  ## CLI
  - **`plitzi upgrade` and `plitzi doctor` say when the project's running server must restart.** A server started
    before an install keeps the old packages in memory: it drew its pages with them while the browser hydrated them with
    the new ones, and `page check` failed as if a fix were half done. The project's server now says at `/health` the
    version it runs (`Version`), and both commands set it beside the one installed: "the server on :3000 runs 0.39.33
    and 0.39.35 is installed: restart it" (`doctor`'s `server-runs-older`).
  - **`page check`'s note on a hydration error pairs an element drawn more than once by its place.** Keyed by its id
    alone, a list's last row stood for every row and a table's header for its cells: texts that matched were said to
    differ. Repeated elements are paired first with first, a different count is said as such, and the note says that an
    attribute that differs (an id) is not a text and shows only in React's own diff.
  - The README's `tmp/` no longer lists resized pictures: sdk-server keeps none since 0.39.35.

  ## Elements
  - **A `video` with `autoPlay` stays still for a visitor who asked for less motion.** It started for everyone, while
    the carousel and the page's animations already honoured `prefers-reduced-motion`: a flow chained to `onVideoEnd` kept
    that visitor watching the whole clip. It now starts itself once the page is in the browser (muted, as before) —
    never from its markup's `autoplay`, which the browser obeys before anything can ask the visitor's preference — and
    for a visitor who asked for less motion it stays on its `poster` with its controls, and `onVideoEnd` runs at once, as
    the page's animations end at once. `reducedMotion: 'play'` starts it anyway, for a video that is the content itself
    (the builder's panel: "For visitors who ask for less motion", shown with Auto play). A published page's video
    therefore starts once the page hydrates.

- Updated dependencies [c76866f]
  - @plitzi/sdk-authoring@0.39.36

## 0.39.35

### Patch Changes

- 1e05d86: sdk-server resizes no picture any more: `images`, `/_plitzi/img` and the image element's `sizes` and `resize` are gone.

  ## Server
  - **`images` is gone from `createServer`'s options, and `/_plitzi/img` with it.** The server fetched, resized and kept
    pictures of the hosts it was given, with `sharp`. Plitzi never served it, and a deployment that wants pictures
    resized does it better before them: ask the picture's host for the size it is drawn at (`w=` on most image hosts), or
    put an image CDN in front. `SSRImagesConfig` and `sharp` (an optional peer) went with it. **To do:** remove `images`
    from `src/config/serverOptions.ts`, and `sharp` from the project if nothing else uses it; each place is named by
    `plitzi upgrade migrations`.

  ## Elements
  - **A `blockHtml`'s scripts run once, may wait for consent, and say when the page's policy stops them.** A third
    party's snippet — a tag, a widget — ran twice: once as the browser read the page's HTML, again when the block,
    hydrating, inserted its `<script>`s to make them run (a tag counted every visit twice). The block now draws its
    markup without its scripts, on the server and in the browser, and runs each once when it is on the page, in the
    order written (`async`/`defer` at once), never in the builder. `consent` (`analytics`, `marketing`, `preferences`)
    holds them until the visitor allows that kind of cookie in the site's `cookieConsent`, as `embed` and `video` wait. A
    domain whose script policy is enforced runs none of them — that is what it is for — and the block says so in the
    console and on itself (`data-plitzi-scripts="blocked-by-policy"`, `"waiting-consent"` while it waits). The builder's
    panel has the consent select.

  - **The `image` element takes no `sizes` nor `resize`.** Both were read only by that resizing: an image draws its own
    `src`, with no `srcset`. The builder's image panel has no Sizes field. **To do:** remove both from `image(…)` in a
    project's source (`plitzi upgrade migrations` names each); a stored space that holds them is told by its lint.

  - **A `signInForm` signs in with a username as well as an email.** `usernameType: 'text'` makes its first field a
    text field, for a backend whose accounts are names; `'email'`, the default, stays what it was. The builder's panel
    has "Signs in with".

  - **A form control in a list row has an id of its own.** Each row drew the same `id` (and the same `for` on its label,
    `aria-describedby` on its error), so a label in the second row focused the first row's field. The id now takes the
    row's anchor, as a list's other anchors do.

  - **A `video` takes a `poster`, and says when it ended.** `poster` is the picture drawn before it plays; the
    `onVideoEnd` trigger (`onVideoEnd()` in sdk-authoring's steps) runs an interaction when it finishes. The builder's
    panel has the Poster field.

  ## Workspace
  - The desktop app (`apps/desktop`) is removed: frozen until the web product has traction, it moved with every change
    it consumed. The guides are in English alone (`docs/es` and `README.es.md` removed).

  ## Builder
  - **Transform And Import reads every format the server does, and inserts what sdk-authoring wrote.** It asks
    `POST /utils/import` (plitzi-sdk-server) instead of `/utils/transform-to-schema`: the picker lists the server's
    formats (`GET /utils/import/providers` — HTML, HTML + Tailwind, HTML + Bootstrap, Markdown, Webflow) after "Detect
    the format", the preview draws the snippet sdk-authoring wrote, what was left behind and what the linter says are
    shown under it before anything is inserted, and the families its style names are added to the space's fonts.

  ## Authoring
  - **The heading order is read through components.** A component's headings were skipped where a page placed it, so a
    card's `h3` right under the page's `h1` passed. `heading-order` now reads them in place; the `catalog` template's
    card title is an `h2`.

  - **A source named by an object is refused, saying the binding's array form.** A `bind` written in its object form
    with a template where a name goes was refused as "undefined"; `source-name-missing` now says what it held and to
    write `bind: [bindTemplate('<attribute>', source, '{{ source }} …')]`. The JSDoc of a source's path writes its
    templates with `twig`, as the project's lint requires.

  - **`-webkit-font-smoothing` and `-moz-osx-font-smoothing` are style properties**, so `css` takes them instead of
    refusing them as unknown.

  ## CLI
  - **`plitzi page check` reads an `rgb()` ground as painted.** A badge with `background-color: rgb(239, 108, 0)` was
    taken as transparent — the alpha was read off any last number — so its text was checked against the ground behind
    it. Only `rgba()` and the slash form carry an alpha now.

- Updated dependencies [1e05d86]
  - @plitzi/sdk-authoring@0.39.35

## 0.39.34

### Patch Changes

- 0ce8a22: Authoring no longer suggests a picture's `sizes`.

  ## Authoring
  - **`image-sizes-default` is gone.** It asked every picture drawn at a fixed width to say `sizes`, which only matters
    where the page server resizes pictures (`images` in its configuration) — a server authoring cannot see, so every
    space served without it was told to write what changes nothing: twenty such suggestions in one showcase. The other
    three picture suggestions (`first-image-not-prioritized`, `images-not-lazy`, `image-without-size`) stay; the skill
    says to ask a picture's host for the size it is drawn at instead.

- Updated dependencies [0ce8a22]
  - @plitzi/sdk-authoring@0.39.34

## 0.39.33

### Patch Changes

- d46db95: A server provider's action answer reused for its `cacheSeconds` is kept once for every replica, not once a process; a
  page's deferred sections are asked for in one request; authoring suggests how a page should load its pictures.

  ## Actions
  - **The renders' reused answers are shared through the deployment's Redis** (`redis`, under `<prefix>render:`). A
    render trigger's `cacheSeconds` kept its answer per process: eight page servers computed an hour-long answer eight
    times, again after every restart — a GitHub star count spent the site's sixty unauthenticated calls an hour. A
    replica that never ran it now reads the one another kept, until that one's own end. Best-effort: Redis not answering
    is the answer computed where it was asked, as before. The in-flight join stays per process.

  ## SDK
  - **A page's deferred sections are asked for in one request.** Each deferred server element asked for its own answer
    as it mounted — four on Plitzi's home were four `/_rsc` requests for one answer, each running its action on whichever
    page server it reached. The elements asking in one turn now go out together (`ids=<a>,<b>`), each said to be
    refreshing from the moment it asked; a refresh of another kind, or a cancel, sends or drops what was queued first,
    so the newer question still wins.

  ## Server
  - **A page's `Link` says the space's stylesheet and its fonts, not only the SDK's.** The space's stylesheet is most of
    what a large space's first paint waits for (Plitzi's site: 572 KB), and the fonts' stylesheet and files were found
    only once the head was parsed. Known once the space is read, they are said on the page's response and kept with it,
    where a CDN that turns `Link` into `103 Early Hints` (Cloudflare's Early Hints) hints the next visitor with all of it.

  ## Authoring
  - **Authoring suggests how a page loads its pictures**, as Lighthouse weighs them:
    - `first-image-not-prioritized`: a page's first sizeable picture with nothing on the page asked for first, or one
      loaded lazily.
    - `images-not-lazy`: the pictures after it still fetched as the page opens.
    - `image-without-size`: a picture that keeps no room before it arrives (no `width`/`height`, no `aspect-ratio` or
      sized box in its class).
    - `image-sizes-default`: a picture drawn at a fixed width with `sizes` left `100vw`, one suggestion per `sizes` to
      write.

    Avatars, icons, vectors and what starts hidden are left out. Like every suggestion, these are advice: they reach
    `author`, the MCP and the builder's Space Issues, and `quiet` silences one.

- Updated dependencies [d46db95]
  - @plitzi/sdk-authoring@0.39.33

## 0.39.32

### Patch Changes

- 674c6a8: A draft's page drawn with its server providers' data is kept for a few seconds, so a burst of visits renders it once.

  ## Server
  - **`cache.draftDataTtlMs`** (5 000 by default) — a page of the draft (`main`) drawn with what its server providers
    answered is kept this long, where it was never kept: a free sub-domain serves the draft to the public, and under a
    load test of ~200 pages a second every visit was a whole render. It is still kept under the version every edit
    changes, so an edit is on the next visit at once; `0` keeps none, as before. Its RSC refresh is never kept.
  - **The pages every replica shares are written in a new envelope** (`v2:`): a page kept for less than the cache's TTL
    says how long. A page an older replica wrote — or reads, mid-rollout — is a miss and is rendered again, never misread.
  - **`TtlCache.set(key, value, storedAt, ttlMs)`** (`@plitzi/sdk-kernel/cache`) keeps one entry for less than the
    cache's TTL, with a stale window no longer than it.

- Updated dependencies [674c6a8]
  - @plitzi/sdk-authoring@0.39.32

## 0.39.31

### Patch Changes

- 0244097: A screenshot says what it is of to the browser service, so its log names the space rather than the renderer.

  ## MCP
  - **`ScreenshotInput.subject`** — what a capture is of (`space 22 (main)`), sent to the browser service for its log
    alone: the page's address names only the renderer, the same for every space, so a slow or re-taken capture could not
    be told apart. `plitzi_screenshot`'s captures send `space <id> (<environment>), agent look`. Optional: a service
    without it ignores the field, and the log then names the address's host.

- Updated dependencies [0244097]
  - @plitzi/sdk-authoring@0.39.31

## 0.39.30

### Patch Changes

- 5eb40ee: A function's call the platform refuses as it reads it fails that call, never the worker.

  ## Actions
  - **A call refused as it is read no longer ends the worker.** A space's function whose call the platform refused before
    answering — a `ctx.fetch` with a `credential` written as a name alone, say — threw out of the remote runner's socket
    listener and took the worker down with it (an uncaught exception, the pod restarted). It is now that call's failure,
    which the function catches or the run reports.

- Updated dependencies [5eb40ee]
  - @plitzi/sdk-authoring@0.39.30

## 0.39.29

### Patch Changes

- b168488: `plitzi space lint` says where a space is written longer than it needs, and `--fix` writes it shorter — kept only where
  the space authors to the same documents.

  ## CLI
  - **`plitzi space maintenance [on | off]`** — one environment of the space under maintenance (`-e`, `-m`, `--until`):
    its visitors and its own people see its maintenance page with a 503, nothing of it runs; refused until the version in
    use there has its maintenance page. With neither, where each
    environment stands. The MCP's `plitzi_maintenance` does the same, held to the right to publish.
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
    customer's SSO, its accounts and roles (`adapters.users`), an API or a database (a `defineFunctions` in
    `src/adapters/`, handed over as `functions.native` in `src/config/serverOptions.ts`), tenants kept by the backend
    (`adapters.tenants`) — how the backend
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
  - **What a server reads from outside it is one adapter per subject.** `adapters.space` is the space whole — `resolve`
    (was `getSpaceDeployment`), `document` (`getOfflineData`), `shareImage`, `rscData`, and everything a run reads of it,
    which was `action.lookups` and the `connectors` option: `action`, `actions`, `scheduled`, `connector`, `credential`,
    `functions`, `pluginFunctions`, `data`, `flags`. `adapters.authoring` is what an agent reads and writes of a draft
    through the MCP (`grant`, `admit`, `schema.get`/`.save`, `style`, `components`, `connectors`, `actions`, `functions`,
    `data`, `e2e`, `entitlements`, `renderCredential`, `changes`, `activity`, `releases` — each the flat adapter it was),
    and `adapters.metering` is `meter` and `scriptPolicyReport` (was `recordScriptPolicyReport`). Who a request is is the
    server's own (`adapters.identity`), never given. `createSpaceAdapters` answers `resolve`; `createJsonAdapters`,
    `{ space, authoring }`; `createActionsModule` takes `adapters: { space, users?, tenants? }`; `createActionRealtime`
    takes `document`; `workerIdentity` and `createWorker` read the same `adapters`. Given the old way, every server
    refuses to start, naming where each goes now — `@plitzi/sdk-mcp`'s own `createServer` too.
  - **`actionLookupsOf(space)`** (`@plitzi/sdk-actions`): a space as a run reads it — each document checked as it is
    read, at the revision the server resolves — for what a deployment builds beside the engine (`checkAction`, its own
    hooks), the same object the engine reads.
  - **A credential says what it is, and the platform decides who reads it.** `space.credential` answers
    `{ kind, values }`; a run reads `custom`, `smtp`, `stripe`, `paypal` and `paddle` ones, a connector — and a run that
    reaches a connector (`ctx.connector`) — only `custom` ones (`CREDENTIAL_KINDS`). A deployment no longer filters its
    credentials twice; a project's `PLITZI_CREDENTIALS` are its author's (`custom`).
  - **A server's options are grouped.** `security` is `frameOptions`, `hsts`, `crossOriginOpenerPolicy`,
    `crossSiteWrites` and, on a page server, `scriptPolicy` and `trustedTypes`; `cache.ttlMs` was `cacheTtlMs`; `plugins`
    is `{ sources, cacheDir, ttlMs, autoLoad }` (were `plugins`, `pluginsCacheDir`, `pluginsTtlMs`,
    `autoLoadSchemaPlugins`). The CLI's `groupedAdapters` migration says each place a project's source names one.
  - **Several replicas share one Redis, given once: `redis: { client, prefix? }`** (`RedisConnection`,
    `@plitzi/sdk-kernel/redis`) on `createServer`, `createPlatform`, `createWorker`, `createActionsModule`,
    `createActionRealtime`, `createAuth` and `workerIdentity`. What a single process keeps in memory is kept there unless
    given on its own: the actions' `kv`, the realtime channels, the rendered pages and their bus, the drafts a preview
    shows (`createRedisDraftStore`), the sign-in rate limit (counted in memory while Redis does not answer —
    `redisThrottleCounts(…, { fallback })`), and the sessions' revocations: a session read is held five seconds while a
    process hears them, the flows' own writes revoke what they end, and `auth.revokeSessions(…)` says a write made outside
    them. `createCacheInvalidator({ redis })` drops pages from a process that serves none; `redisCacheSharing(redis)` is
    what a page server keeps. `createRedisPageStore` moved with it (`@plitzi/sdk-server/cache`, unchanged).
  - **The revision a run reads is the server's: `space.latestRevision`.** Every member a run reads (`action`, `actions`,
    `connector`, `functions`, `pluginFunctions`, `data`, `flags`, and the tenants' `contract`) is asked at a concrete
    revision (`withSpaceReads`, `revisionResolverOf`, `DRAFT_REVISION` in `@plitzi/sdk-kernel/deployment`): a domain that
    follows its environment (`revision: 0`) is read at the environment's latest — resolved once per run — and nothing is
    read where none is published. Their `at` is no longer optional. A deployment's adapter no longer resolves it.
  - **`space.action` is optional beside `space.actions`**: one action is found in the list by its id; `actions` (or
    `action`) turns a space's actions on. Give `action` to read one row rather than list them all.
  - **`space.version`**: what a space's document is at, without reading it. Given, every process keeps the documents it
    parsed and reads one again only when its version moves — the page server, the actions engine, its jobs and
    `createActionsModule` share one holder (`withSpaceReads`, `@plitzi/sdk-kernel/deployment`).

  - **Who signs in is one adapter, `adapters.users`**, beside the space's: `createServer`'s `auth: createAuth(…)`,
    `access`, `spaceAccounts`, `signIn`, the identity adapters (`getUser`, `authenticate`, `endSession`,
    `exchangeCredential`) and `createAuthAdapters` are gone. `users` is `{ accounts, sessions?, access?, providers?, events?,
grants?, spaces? }`; how credentials are made — keys, issuer, the CSRF secret, the cookie, the password policy — is the
    `auth` option (`AuthSettings`; `api` is `policy`, and password hashing moved to `accounts.password.hash`/`verify` —
    the store's own format). Every flow is the same; what changes is how a deployment says it. `auth.flows: false` is a
    server that reads who a request is while `/auth` is served elsewhere; `workerIdentity({ adapters: { users, tenants },
auth })` answers the same for a worker (`createWorker({ identity })`), given what `createServer` is given; identity
    adapters handed to `createServer` another way are refused at start. `auth.identity` is now `auth.platform`
    (`{ hosts, origins, allowWithoutOrigin }`, this deployment's own sites) and `auth.log` (who hears a space token
    refused): `platformHosts`/`platformOrigins` become `platform.hosts`/`platform.origins`. `createServer`'s `loginPath`, `logoutPath`,
    `logoutEverywherePath` and `exchangePath` are gone, and so is the `authenticate` page adapter: every route of a
    deployment's people is under `auth.basePath` — signing in only through the flows, and a page server's own sign-out
    (`/logout`, `/logout-everywhere`) and credential exchange (`/exchange`) there, after a space's own sign-in on its host. And what a page server reads of its people's
    sessions is said once: `sessionRenewal` is `auth.renewal`, `pageAuth` is `auth.pages`, `authCookie` is `auth.cookie`
    alone, and `signIn` is `adapters.users.providers.plitzi` alone — given beside them, `createServer` refuses to start,
    naming where each goes.
    - **`accounts` are grouped by what a flow needs** (`UsersAccounts`): `findById` and `loadAccess` always, then
      `verifyCredentials` (a backend's own sign-in, its API's `POST /login`) or `password`, and `signup`, `recovery`,
      `verification`, `email`, `profile`, `mfa`, `codes`, `admin`, `memberships`, `mail` — each whole or absent. Half a
      group, or one that needs `mail` without it, and the server refuses to start, naming what is missing.
    - **The sessions are the server's**: `sessions` takes any key-value store (`createKvSessions`: saved, renewed, signed
      out, listed and revoked, credentials kept as digests), or a deployment's own `SessionStore`; none, this process's
      memory, said once. Who a session is is read from `accounts` as it is made and renewed: a page never waits on them.
    - **`events`: the backend's webhooks**, `POST /auth/events`, signed with a secret both hold — `account.blocked` and
      `account.deleted` end the account's sessions at once, `account.changed` tells every session it holds who it is now;
      `read(body)` takes a backend's own payload. The signature check is the kernel's now (`verifySignature`,
      `@plitzi/sdk-kernel/http`), the one a webhook action's trigger uses.
    - **`providers`: `createServer` serves signing in through a provider itself** — `/auth/providers`, `/<id>/login`,
      `/<id>/callback`, `/sso`, `/continue` — from `credentials` (Google, GitHub, `custom`), `linkAccount`,
      `resolveProvider` and `providerForEmail`; `auth.redirects` says where it lands. `exchange` and `plitzi` are what
      `exchangeCredential` and `signIn` were.
    - **`spaces.usersOf(spaceId, environment)`**: a space that signs its own people in gives its `users`, and the server sets
      its realm apart — its issuer `<issuer>/spaces/<id>/<environment>`, its cookie `<name>_space`.
    - **`accounts.loadAccess` may answer `tenants: { <slug>: roles }`**: the roles a person holds in each tenant, kept by
      the deployment's backend rather than among the tenant's members. They travel in the session (`account.changed`
      updates them) and a tenant's page counts its own as the space declares them — `createFileTenants` reads them beside
      its members; a deployment's own `tenants.access` reads `user.tenants`.
    - **`visitors.find(spaceId, environment, who)`**: who a space's functions read with `ctx.visitors.get`, in place of
      `action.lookups.getVisitor`; without it, any account `accounts` keeps, its public fields alone.
    - **`createMysqlStore` answers `users`** (`{ accounts, sessions, grants }`) in place of `authAdapters`; what mails is
      offered only with `mail` in its config. `createAuth({ users, ...settings })` stays, for a host serving `/auth` itself.
  - **A deployment's tenants are one adapter, `adapters.tenants`** (`{ directory, store?, access? }`, `createFileTenants`'s
    shape), in place of `createSpaceAdapters({ tenants })`, `action.lookups.tenants` and `access`: the server hands the
    directory to the resolution `createSpaceAdapters` makes (`getSpaceDeployment.withTenants`), the store to the engine
    (the page server's and the worker's, `createWorker({ adapters: { tenants } })`),
    and asks a tenant's people's `access` before `users.access`. Given with a `getSpaceDeployment` of a deployment's own,
    it is refused at start.
  - **A project brings what it reaches from outside as `adapters`** (`ProjectServerOptions`): `adapters.users` — the
    server keeps the sessions in `state/sessions.db` and makes the keys (`state/auth-keys.json` or `PLITZI_TOKEN_KEYS`), the
    issuer (`PUBLIC_URL`) and the secret (from `PLITZI_SIGNING_SECRET`), so `auth` is said only to change them — and
    `adapters.tenants` in place of `state/tenants.json`. `functions.native` stays: its own tasks and routes, served beside
    `src/functions/` and the runtime's. `docs/en/backends.md`: the seam for each question the server asks, and decision
    D16 — the server reaches data only through adapters.
  - **A project's tenants start with those its space was taken out with**: `state/tenants.json`, while there is none, is
    `.plitzi/tenants.json` (`createFileTenants({ taken })`) — served at once, nobody holding a role in them until the
    server signs people in. A file that does not read is said, with what is wrong and where, and serves none;
    `adapters.tenants` keeps them instead, and says those are not served. `checkTakenTenants` and `TakenTenant`
    (`@plitzi/sdk-shared/tenants`), `TENANTS_FILE` and `TAKEN_TENANTS_FILE` (`@plitzi/sdk-shared/project`).
  - **Migration** (`plitzi upgrade`, `usersAdapter`): every `createAuth(`, `createAuthAdapters`, `.authAdapters` and
    `spaceAccounts:` in a project is said with what replaces it — never rewritten, since an account store's functions move
    into groups its author names.

  - **Breaking — a project's space is served as `production` in production** (`start:prod`, `NODE_ENV=production`): what
    `dist/` holds is a release, so its pages are kept as a published environment's are (`cache.ttlMs`). Served as the
    draft (`main`), nothing was ever kept: every visit drew the page and asked every source again — ten visits, ten
    renders and ten calls to the backend. `PLITZI_ENVIRONMENT` names another for a space held in the project too
    (`staging`). Its kv, jobs and tenants are that environment's: what a deployed project kept under `main` is not read in
    `production` — start it with `PLITZI_ENVIRONMENT=main` to serve it as before, or move that state. While developing
    nothing changes. A project that shares a page store (`redis`, `cache.store`) drops what the build before kept as it
    starts.
  - **`cache.events`**: the deployment's backend says its data changed — `POST /_plitzi/cache/events`, signed with a
    secret both hold (`signature`, `read` as `adapters.users.events` take them), `{ type: 'pages.changed', tenant?,
hostname?, environment?, spaceId? }` — and what it names is dropped on every replica and drawn again for the next
    visitor, rather than after the TTL. Each event is answered with what it dropped. `CacheEventsConfig`.
  - **`server.cache.invalidate({ tenant })`**: one tenant's pages and answers, by its slug — the space's document stays.
    A key's tenant field carries the slug (`<slug>:<id>@<version>`), and the shared page store files each page under its
    tenant: pages a Redis store kept before are read as no tenant's until they expire.

  - **A page embedded in another site** — a salon's booking in the salon's own website, in an iframe, while the space
    stays a site of its own:
    - **A tenant's own sites frame its pages, and no other tenant's**: `tenant.setEmbedSites { sites }` (`tenantManage`,
      each an origin, `https://` — `http` only on this machine) keeps them on the tenant (`embedSites`; the platform's
      `space_tenant.embed_sites`, a customer database's tenant table given the column), and they reach
      `SSRTenant.frameAncestors`, added to the space's and the domain's `frame-ancestors`. A store of a deployment's own
      keeps them as its `embedding` group (`setEmbedSites`).
    - **A page an iframe asks for knows it** (`Sec-Fetch-Dest: iframe`, where some site may frame it): rendered and kept
      apart from a tab's, `server.embed.origins` names the sites that may frame it, and the page is `navigation.embedded`
      (`visible` leaves the space's own bar and banners out there). A page a tab asks for is the page it always was.
    - **It tells the site framing it how tall it is** as that changes, and **`hostAction` reaches that site** when no
      handler of the page's own answers it: `{ source: 'plitzi', type: 'resize' | 'action', … }`, posted only to a site
      the server lets frame the page (`@plitzi/sdk-shared/embed`).

  - **Tenants that sign themselves up, kept where the deployment keeps them** — its own database, a backend's API or the
    platform — alike:
    - **Breaking — `ActionTenantStore` is its core and the groups it keeps**: `create`, `get`, `find`, `list`,
      `setStatus`, then `brand` (`setBrand`), `plans` (`setPlan`, `setSubscription`), `secrets` (`setSecrets`,
      `secrets`), `people` (`list`), `invites` (`invite`), `domains` (`addDomain`) and `embedding` (`setEmbedSites`),
      each optional. A backend that keeps a tenant's name, address and status is a store of the core alone; a task
      needing a group it lacks is refused, naming it (`not-kept`). A store of a deployment's own moves its writes into
      their groups (`store.brand.setBrand`…) and answers no `contract`: what the space declares (`settings.tenants`) is
      read off its document at the run's revision (`ActionLookups.getTenantsContract`), and a declaration that does not
      read is refused, saying what is wrong.
    - **A backend that keeps its own passwords signs people up**: `accounts.signup.register({ username, email, password,
termsAccepted? })` is handed the password as typed and answers the account or `{ taken: 'username' | 'email' }` —
      a 400 naming the field. One of `register` and `createAccount` (the hash, for a store that keeps it); both, or
      neither, are refused at start.
    - **The roles a deployment's accounts give are what the space declares of them**: `accounts.loadAccess`'s `roles`
      give the permissions of `settings.visitorRoles`, and its `tenants` those of `settings.tenants.roles` on that
      tenant's pages, read off the space's document, with no `access` of the deployment's own. Self-hosted, a declared
      role gave nothing: a chain's support could not take a salon that signed up.
    - **Its creator holds a tenant at once**: `tenant.create` tells the server of the account it made owner
      (`adapters.users.accountChanged`, given by `createAuth` — `ssrIdentityAdapters.accountChanged`,
      `workerIdentity`'s — and handed to the engine by `createPlatform` and `createWorker`), and its sessions read the
      accounts again, as `account.changed` makes them. They kept what they held as they signed in, and the owner could
      not manage the tenant until they signed in again.
    - **A tenant cannot take an address the space or the server answers itself**: `tenant.create` refuses it as taken
      before any store is asked — every page's first segment as the router reads it (folders' slugs, slugs, ids) and the
      server's own (`auth`, `fn`, `health`, `mcp`, `oauth`, `api`, `plugins`, `uploads`, `img`, `assets`):
      `routeSegmentsOf` and `SERVER_SEGMENTS` (`@plitzi/sdk-shared/tenants`), `ActionLookups.getRouteSegments`. A salon
      that signed up as `admin` made Turnero's back office a 404 for everybody: only the platform's store checked, and it
      read a folder's id where the router reads its slug.
    - **An address the router has no page for, reached in the browser, is asked of the server** in a space that serves
      tenants — once per visitor and address, never the one the server sent: a tenant's pages are not the router of the
      space's own pages, and the owner who signed in on the space's sign-in was shown "not found" for her dashboard.
    - **A tenant's id is never given out again** — said on `TenantRecord.id` and `ActionTenantRecord.id`: its data is
      kept under it, and a backend that numbered its salons in memory handed a new salon, after a restart, the bookings
      and clients of an old one. The platform's store (UUIDs) and `createFileTenants` (a counter kept in its file) never
      reuse one.
    - **A tenant is reached at its own domain on a project's server, and at a sub-domain of its address**: a project
      deployed at `salons.example` answered `lola.localhost` alone — `lola.salons.example` was the space's front page.
      `PUBLIC_URL`'s host now counts as `localhost` does, and `TenantDirectory.findByDomain(spaceId, host, environment)`
      names the tenant a verified domain of its own serves (`createFileTenants` answers it from its file).
    - **`tenant.notify` says what kept a notice from going**: a store that keeps none of a tenant's people (no `people`
      group — `ActionTenants.people` answers `undefined`, not nobody) is said, naming `adapters.tenants.store.people`;
      and a notice that reached none of the addresses it wrote to fails its step, saying why, so it is retried and, set
      aside, reported in the server's console. Turnero's suspension notices "succeeded" for a backend's salons while its
      mail server, on a private network, refused every one.
    - **Signing out on a page for members goes home, a guest**, where the home is a guest's: the page's own redirect —
      its sign-in, on this site or another (Plitzi's `{{authUrl}}`) — is for a guest who asked for it, and sent the
      visitor who had just signed out to sign in again. A home for members too leaves them to the page's word.
    - **The tenant tasks' refusals reach the caller**: not signed in, a permission missing, an address taken, a slug,
      name, status or value that is not one, a tenant not there — `ActionRefusal`s with a `code` (`unauthenticated`,
      `forbidden`, `taken`, `invalid`, `not-found`, `gone`). In production they were answered as a failure with nothing
      said. What the space or the server lacks stays the run's record.

  - **Security — a visitor's address is believed only from the deployment's own proxies**: `cf-connecting-ip`,
    `x-real-ip` and `x-forwarded-for` are read when the request comes from this machine or a private network (a proxy
    beside the server, an ingress); a server reached straight from the internet takes the socket's peer. Of
    `x-forwarded-for`, the last entry that is not one of those proxies — what the nearest proxy saw — never the head, which
    the client writes. An anonymous visitor writing four addresses there was four people: Turnero's reports, counted by
    them, hid somebody else's salon. The same address names a guest's runs (`ip:…`): their rate limits, their single
    flight, a report's reporter. `clientIpOf(peer, headers)` (`@plitzi/sdk-kernel/http`).
  - **An action for signed-in people asks for a confirmed address, where the deployment confirms them**: an account the
    server asks to confirm and that has not (`SSRUser.confirming`, set where `/auth` offers confirming an address) is
    refused by a `session` or `role` action as `unverified` — a 403, "Confirm your email address first", never
    `unauthenticated`, which signs a page out. Its pages still know who it is. A deployment that confirms no address is
    unchanged. Turnero's salons were brought by accounts nobody knew to be anybody's.
  - **A schedule that names no time zone is said to run on UTC**: a warning in the action's check
    (`checkAction`, `scheduleWithoutZone`) and as a project's server starts, never a refusal — `timezone: 'UTC'` keeps UTC
    and says so. Turnero's reminders "at 08:00", for salons in Madrid, went out at 09:00 every winter.
  - **Accounts kept by a backend with its own passwords** (`verifyCredentials`), for every flow they need:
    - **`accounts.changePassword(userId, password)`**: the new password handed as typed, to a backend that keeps its own,
      by a reset and a change alike — `password.setPassword` hands a hash in this server's format, which such a backend
      cannot read. One of the two; `changePassword` without `verifyCredentials` is refused at start.
    - **The current password is checked by the backend** (`verifyCredentials`) to change it — read off a hash the
      accounts never had, it was always "wrong" — and **closing an account asks for it**: a session alone closed one.
    - **`profile.updateAccount` may answer `{ taken: 'username' | 'email' }`**: a 409 naming the field, where a backend
      says a name is somebody's — the server, with no store to look it up, answered a 500.
    - **A sign-up through `register` is mailed its confirmation**, as one through `createAccount` is: it returned before
      the mail, and the backend's accounts could never be confirmed.
    - **An account not confirmed is refused as `unverified`**, not `inactive`, where a flow needs a person.
  - **A flow this deployment does not offer says so**: a 404 with `reason: 'not-offered'` naming the flow and what the
    accounts lack (`accounts.recovery`, `password.setPassword`…), in place of "Not found" — Turnero's "forgot your password"
    page read that as sent, and told a person a link was on its way. And the server says, as it first reads a space, each
    `/auth` address its pages ask for that it does not offer (`notOfferedBecause`, `authFlowOf`).
  - **`http.request` reaches the outside from a project's build**: `npm run build` bundled undici, CommonJS, into a chunk
    whose only export was `default`, and every request to another host failed with "Agent is not a constructor" — a
    Stripe checkout among them. The outbound guard reads undici however it was packaged (`loadUndici`).
  - **A project that names its Redis keeps the actions' kv there**: it held `state/kv.json` all the same, and a second
    server of the project was refused for a file the engine would have left. The job queue is named apart
    (`action.jobs.queue`): Redis holds none.
  - **Breaking — the channels are the page servers'; a worker publishes**: `createWorker` takes no `realtime` (it is
    refused, saying where it is now), mounts no `/_realtime` and listens to nothing — what its runs and jobs publish,
    grant, revoke and read of presence goes through its `redis`, shared with the page servers. `engineOnWorker` serves
    the channels on the page server itself: give it `adapters.space` and `redis` (and `action.jobs.queue` for a job's
    progress), or `realtime: false`. Route `/_realtime` to the page servers, `/_action` and `/fn` to the worker.
    Migration (`plitzi upgrade`, `workerRealtime`) flags a `createWorker({ realtime })` in a project's server. Nor does
    a worker keep the calls a page could not run (`/_plitzi/queued`): that is the page server's, on the page's own host.
    A process that only publishes on Redis opens no listening connection for it (`redisPubSubOf`): the first
    `subscribe` does.
  - **An actions runner's channels publish and listen to nothing** (`createActionRealtime`): it serves no page, so it no
    longer subscribes to the page servers' relay, as a worker does not. Its options are the stores alone
    (`ActionRealtimeOptions`: `document`, `redis` or `pubsub` and `kv`); what only serving reads — `path`, `transport`,
    `allowedOrigins`, `admitSpace` — is the page servers' `realtime`.
  - **Databases upgrade themselves, and say so** — the MySQL job queue and kv keep a versioned schema now, as the
    account store does (`action_schema_version`): brought to the build's version as the queue opens, tables
    `@plitzi/sdk-server` 0.38–0.39 made included, so an upgrade is a restart; before, a column a release added never
    reached tables already made, and the queue failed on its first job. With `createTables: false` (or the account
    store's `autoMigrate: false`) the store refuses tables behind its build, naming what to apply —
    `mysqlJobSchemaStatements(prefix, version)`, `mysqlSchemaStatements(prefix, version)` — where it used to open and
    fail on its first query. Both now record their version, so DDL applied by hand reads as the store's own; and
    `mysqlSchemaStatements` takes a prefix of `''` when given none (the documented call made `undefinedaccount`). Each
    store says where it stands at `/health` (`schemas`, `@plitzi/sdk-kernel/schemas`), and `plitzi upgrade` and
    `plitzi doctor` read it against the release just installed: a restart, or the SQL first. Tables of a job queue
    older than 0.38.18 (`action_id`) are refused with what to do.
  - **Maintenance mode, and the release steps as a command** — every server reads maintenance by itself (`maintenance`,
    on by default) from the deployment's `redis`, or a file for a deployment of one: while it lasts every page is a 503
    page and every call a 503 `{ reason: 'maintenance' }`, both with `Retry-After`, nothing of any space runs (the engine
    refuses every run, `reason: 'maintenance'`), no job is claimed nor schedule swept, `/health` keeps answering (with
    `maintenance`), and the operator's token — printed once as it begins — lets them look (`?plitzi-maintenance=`, then a
    cookie; or `x-plitzi-maintenance`), running nothing of a space. `@plitzi/sdk-kernel/maintenance` has the
    state, the store, the stage and `maintenanceMiddleware()` for an Express role. `@plitzi/sdk-server` ships
    `plitzi-server`: `maintenance on|off|status` and `migrate status|plan|apply` (exit codes for a pipeline), so a release
    is maintenance on → snapshot → migrate → deploy → maintenance off, each a one-off task of the server's image.
    `plitzi-server maintenance` with no action asks step by step in a terminal (`runMaintenance`, exported from
    `@plitzi/sdk-server/operate` for a deployment's own store), and `--until` takes a while from now (`30m`, `2h`, `1d`).
    Where the store is out of reach — an ECS task, Cloud Run, a managed cluster — `PLITZI_MAINTENANCE=on` on every role
    (`PLITZI_MAINTENANCE_MESSAGE`, `_UNTIL`, `_TOKEN`) starts it under maintenance whatever the store says, until a
    deploy without it (`maintenanceFromEnv`, read by `maintenanceStoreFor`). The MCP refuses every agent write
    meanwhile (`UNDER_MAINTENANCE`), the operator's token included.
  - **A space's maintenance** — one environment of one space under maintenance, its owner's, while the rest serves:
    `adapters.space.resolve` answers it with the host (`SSRSpaceDeployment.maintenance`), `space.maintenance` where no
    host is resolved. Nothing of that environment runs, whoever asks: every run is refused (`reason: 'maintenance'`, a
    503), a server element's data (`/_rsc`), a function's route and a webhook answered 503, its jobs handed back with
    their attempt refunded, its schedules skip their fires (counted as missed, never piled up for the end). Its visitors
    are drawn its maintenance page — the page of type `maintenance` — at any address with a 503 nothing caches and no index,
    or the server's where it has none; its own people see that page too — a page that runs nothing would show them
    empty — and only an author's preview draws its pages. An agent writes nothing of the space over the MCP while any of
    its environments is under maintenance but ending it (`UNDER_MAINTENANCE`); a person in the builder still edits. The SDK draws the marked page while `render.maintenance` is
    set, its server elements without data (the page is given no RSC endpoint), at the home's address (`/`, moved in
    the browser with no history entry — the server keeps a 503 at every address), and a link there moves nothing.
    A page drawn before the maintenance began loads itself again at its first call refused for it — the RSC refresh, an
    action, a provider, a webhook to its host, its realtime connection (a page's publish refused, its socket closed in
    `MAINTENANCE_CLOSE_CODE`) report `503 { reason: 'maintenance' }` to `onSpaceMaintenance`
    (`@plitzi/sdk-shared/maintenance`) — and an action refused for it is no longer kept for later. A deployment begins one with
    `openSpaceMaintenance` and `spaceMaintenanceRefusal` (`@plitzi/sdk-kernel/maintenance`) — only where the version in use in the
    environment serves has its maintenance page — and offers it to agents with `AuthoringAdapter.maintenance`.
  - **The builder says when the space is under maintenance**: a badge in its header names the environments (the draft,
    production…) for as long as one is, with what its visitors are told; whoever may publish opens the Publish sheet's
    Maintenance tab from it, to end it.
  - **`serverOptions.spaceMaintenance`** — `true`, `false` or `{ enabled, message?, until? }` — puts a self-hosted
    project's space under maintenance while it is on — its maintenance page at every address, nothing of it run — read
    from the environment to switch it with a restart (`enabled: process.env.MAINTENANCE === 'on'`). Refused at start where the space has no maintenance page, or is read from Plitzi.
  - **A space's maintenance page when its server cannot be reached**: a page the server drew registers the offline
    worker (`/_plitzi/offline-sw.js`) where the space has a maintenance page — never over a worker of the space's own —
    which keeps the page's copy (`/_plitzi/maintenance`) and its stylesheets and draws it while the server answers nothing
    or a proxy answers an error in its place, with a 503. For a first visit, a reverse proxy, an ingress or a CDN keeps
    the same copy: `/_plitzi/maintenance` answers 200 while the space is open, cacheable per host
    (`s-maxage=600, stale-if-error=2592000`, `X-Plitzi-Maintenance: copy`), the live 503 while a maintenance lasts — and
    the README gives the edge's rule (the origin's 502 and 504, never its 503, answered with the copy and a 503) for nginx,
    CloudFront, Google Cloud, Cloudflare and Azure. The copy is dropped where it is kept on a publish or a release:
    `@plitzi/sdk-server/edge` builds the deployment's purgers from `PLITZI_EDGE_PURGE` (`nginx` — refreshed through the
    controller —, `cloudflare`, `cloudfront`, `gcp`, each SDK loaded only where it is used) and `plitzi-server edge purge
<host...>` runs them from a pipeline.
  - **`maintenance`, a global source**: `{{ maintenance.message }}`, `until`, `since` and `on` — what a space's maintenance
    page says of the day, as its owner wrote it; `on` false while it is open.
  - **Rolling back after a migration is a deploy** — a schema step says whether builds before it can still run against
    it (`breaks`), kept in the version table (`readable_from`): an older build starts against a newer schema where nothing
    since breaks it, and refuses one that does, naming the restore. Every step shipped so far only adds.
  - **A server with no runner says so**: a run that uses a space's own functions (or a plugin's) on a process given no
    `functions.runner` is refused saying that, and what to give it — it read "No server task is registered" — and the
    process says it once in its log. Every process that runs a space's actions needs the runner, each worker included:
    sdk-server's README, § Several workers and runners, says how workers and runners scale.

  ## Functions
  - **Breaking — `ctx.fetch` writes a credential only where `credential` says**: `credential: { name, headers, query,
form }`, each `{{ <key> }}` one of its values. The URL, the headers and the body are sent exactly as the code wrote
    them. Before, the whole request was rendered as a template once a credential was named: a visitor's text in it that
    read `{{ credential.token }}` sent the token (a backend that kept and showed it published the secret), and a JSON body
    was read as a document and sent as `[object Object]`. A name alone (`credential: 'stripe'`) is refused, saying how it
    is written now; `form` adds fields to a form body for a sign-in that takes a password. `FunctionCredential`
    (`@plitzi/sdk-runtime`, `@plitzi/sdk-shared/functions`). An action's `http.request` and connectors are unchanged.
  - **A step's param is read once**: what it resolves to is data, never read as a template again — on the server and in
    the browser's flows alike (`resolveStepParam`). A value that held a well-formed token was evaluated again, up to five
    times, and a visitor's text is in the scope: a review that read `{{ clients.value|json_encode }}`, handed from one step
    to the next, came back with the clients another step had read, and a menu's name written as a token was blanked.
    `resolveStepParam` answers the value (no `{ value, unresolved }`), and `MAX_PARAM_PASSES` is gone. A flow that kept a
    template in its state to have a later step evaluate it now reads the template's text: write the template in the step.
  - **Migration** (`plitzi upgrade`, `fetchCredential`): every `credential: '<name>'` and `{{ credential.<key> }}` of a
    function's request is said with where it goes now — never rewritten: whether a value is a header, a query parameter
    or a form field is the author's.
  - **A backend's API from the space's own functions**: the guides (`docs/en/backends.md`, the CLI skill's functions
    reference, a project's `AGENTS.md`) give both ways — the space's functions with `ctx.fetch` and a credential, a backend
    on the server's network in `outbound.privateOrigins`; or a native task, for what needs a package or `process.env` —
    and say that a space's function cannot call a native task. They named only the native one, which the space's own
    code could not reach.
  - **The builder's Functions panel lists what the code declares, however the list is written**: tasks handed as
    `Object.values(tasks)`, `{ tasks }` and a spread of a constant (`...more`, in tasks, routes and jobs) are read as you
    type. A list it cannot read without running the code (a call, a spread of one) is said, and its entries are listed as
    last saved — it read as none, and the panel went from the saved tasks to 0 as it opened. The editor checks an import
    that names its file (`./engagement.ts`), as the build resolves it; its text is smaller, and a ruler at its right edge
    marks every error and warning where it is in the file — a click goes there.
  - **A task param the code builds by a call** (`edit: json('The change')`) is listed as the last save has it, and one
    neither read nor saved is not listed: the panel handed Try an `undefined` param, and opening such a task crashed it.
    What a param is, is decided by one reader for the platform and the builder: `taskParamOf`
    (`@plitzi/sdk-shared/functions`).
  - **The builder keeps its own type size and leading** (1rem, 1.5), as it keeps its colour: inside a host page it took the
    host's — Plitzi's builder page set 24px lines, and every small label in the panels stood twice its height.
  - **A public call is warned of only when nothing limits it**: a `call` trigger with `access: 'public'` and a
    `flow.rateLimit` step in its flow — the guide's way of writing a contact form or a newsletter — is no longer "to look
    at". One with no limit still is, and its hint names both ways out: the limit first, or `session` access.
  - **The space's data has an alias, `@data/<file>`**: a function types what it reads with
    `typeof import('@data/posts.json')` from any folder — the project's tsconfig (`plitzi upgrade` writes its `paths`) and
    the builder's editor map it to the data, which the editor now has. A relative `../data/posts.json` still works.
    Importing the data's value either way is refused at build, naming `ctx.data`.
  - **The builder's Functions editor shows the code the panel lists**: a mark in the gutter where each task, route and job
    starts (a click shows it in the panel), the selected one's code banded, and above every task a lens — try it, its
    time, its size, the actions that run it — each part opening the inspector there. The inspector says which actions run
    the task, each a click from Actions; the list names how many, says it is what the code declares, folds by section, and
    says where each entry is written on hover. The editor's right-hand ruler marks them too, in a lane beside its errors
    and warnings — where each is in the whole file, the picked one brighter, a click away.

  ## Authoring
  - **What a page is, is its type** (`PageSpec.type`, the document's `pageType`): `'page'` (left out), `'notFound'` — the
    page of every address no other page answers in its place, sent with 404, which was a page at `slug: '*'` — and
    `'maintenance'`, the page drawn while the space is under maintenance (503, never indexed, no address while it is
    open). Neither of the last two has a `slug` or a `nav`, nor is the home (`page-type-address`); a type that is none is
    refused (`page-type`), and a page at `*` is warned (`page-slug-catch-all`): it answers unknown addresses with a 200.
    The maintenance page stands alone, as it is drawn while nothing of the space runs: one in a layout is warned
    (`maintenance-page-layout`) — its navigation, sign-in and providers come with it — a server element on it
    (`maintenance-page-server`, drawn without its data), and a form, a flow that asks the server or a link to one of the
    space's pages (`maintenance-page-action`: a visitor could only press it and fail).
    The router, the sitemap, the builder's Pages panel and page settings ("This page is"), the MCP (`upsertPage`'s
    `pageType`) and the CLI read the type, never the slug. `NOT_FOUND_SLUG` of `@plitzi/sdk-shared/navigation` is
    `NOT_FOUND_ROUTE` — the router's own pattern — and `isNotFoundPage`, `attributesAsType`, `PAGE_TYPES` and
    `pageTypeOf` are there. A project's source moves with `plitzi upgrade migrations` (`notFoundPageType`); a stored space
    whose 404 page is at `*` is shown it by the linter, and is fixed in its settings or by authoring it again.
  - **`condition-operator-unknown`** (refused): a `when` rule whose operator is none of Plitzi's — `equal` for `=` —
    held for nothing and nothing said so; it is refused naming the one meant and every operator there is
    (`CONDITION_OPERATORS`, `@plitzi/sdk-shared/conditions`, the one list the `Operator` type is made from).
  - **`shorthandFolds(rules)`, `longerStyleShape(spec)` and `shorterBindings(element, bindings)`** say how a rule set, a
    style and an element's bindings are written shortest with the document the same — each proven against the expansion
    and the binding order authoring writes with. `MAIN_ATTRIBUTES` is exported: the attribute `from` binds per type.
  - **The decompiler writes the shortest form** (`plitzi create --from`): an element's main attribute as `from`/`as`, and
    every shorthand `shorthandFolds` proves — the borders' sides, `inset`, `overflow` and a `calc()` among them.
  - **The welcome template writes its plugin's host with plain `css`**, and its theme with shorthands.

  ## Elements
  - **DOMPurify 3.5** sanitizes the HTML an element renders: 3.4 let a nested `<form>` reassemble a template expression
    under `SAFE_FOR_TEMPLATES` when its output was parsed again (GHSA-hrxw-jjj6-2g2j).

- Updated dependencies [b168488]
  - @plitzi/sdk-authoring@0.39.29

## 0.39.28

### Patch Changes

- d78cefe: An agent reading a provider keeps `defer: false`, and what `revision: 0` means to a server's own adapters is written down.

  ## Server
  - **A domain that follows its environment reads that environment's latest revision.** `SpaceRevision` now says it:
    `revision: 0` in a published environment — a deployment row's `null` revision — is that environment's latest, the one
    its page is drawn from, and an adapter resolves it before reading anything. A self-hosted adapter that read 0 as
    `main` ran the draft's actions, connectors, functions and data on the published page.
  - **`DEFAULT_DEFER_AFTER_MS`** (`@plitzi/sdk-shared/schema`) is the default of `rsc.deferAfterMs`, where the builder,
    the MCP and the CLI read the number they tell of.

  ## MCP
  - **Reading an element says `defer: false`.** Only `true` was read back, so an agent that rewrote a provider the page
    always waits for dropped it — and the page went back to waiting at most 500 ms.

  ## Authoring
  - **`defer: false` off the server is refused, as `defer: true` was** (`element-defer`): only a `runtime: 'server'`
    element is waited for by the page, so either way it says nothing there. The refusal names `false` too.

- Updated dependencies [d78cefe]
  - @plitzi/sdk-authoring@0.39.28

## 0.39.27

### Patch Changes

- 43d7b63: A large space is linted as fast as before 0.39.26.

  ## Authoring
  - **Linting a large space is fast again.** 0.39.26 walked every element of the document once for each element linted
    (the server providers each reads, for `deferred-awaited`): the platform's website, thousands of elements, took five
    seconds where it had taken 155 ms — in the builder's Space Issues, the MCP and the publish gate alike. Walked once
    per lint again.

- Updated dependencies [43d7b63]
  - @plitzi/sdk-authoring@0.39.27

## 0.39.26

### Patch Changes

- daf73db: A page is sent without waiting for a server provider that can wait.

  ## Server data
  - **`defer: true` on a `runtime: 'server'` provider sends the page without waiting for it.** It is still resolved on
    the server — its secrets and its action's `cacheSeconds` stay there — but asked by the browser once the page is up,
    once its `when` holds and with the input it holds — an input that changes asks again over the request in flight; until it lands it is loading (`isLoading`, its `loadingSlot`). For a section that is slow and
    can wait (a count read from another site, a report); the page's title, its `notFound` and what a search engine reads
    come only from the providers it waits for. Over the MCP, `defer` on `upsertElement`/`patchElement`.
  - **The page waits at most 500 ms for a server provider with no `defer` of its own** (`rsc.deferAfterMs`); one slower
    is sent after the page the same way, the browser joining the run still going on the server. One past its budget
    (`rsc.elementTimeoutMs`) is sent after the page too, where its section used to arrive empty. `defer: false` waits to
    the budget — for what a search engine must read; what the page's title, JSON-LD or `notFound` reads is always waited
    for. In the builder, "Wait for its data" in an element's settings; an api container
    turned to a browser request drops it.
  - **Authoring:** `element-defer` refuses `defer` off the server; `page-template` and `not-found-in-browser` refuse a
    page's head or status read from a deferred provider; `deferred-awaited` warns about a provider the page waits for that
    reads a deferred one — the page waits for it anyway.
  - **`page check --ssr`** does not report what a deferred provider holds as missing from the server's HTML.
  - **A deployment's own `getRscData`:** `ids` absent now means what the page waits for (`awaitedServerElements`); a
    deferred element is only ever asked by id. Answering it anyway is harmless.

- Updated dependencies [daf73db]
  - @plitzi/sdk-authoring@0.39.26

## 0.39.25

### Patch Changes

- 81495d9: A function that can never run says so, everywhere it can be read.

  ## A runtime too small for its own functions is told, not found by a visitor
  - **A space's runtime says, as it starts, which of its functions it can never run.** Each invocation is admitted
    against what the runtime has beside what it holds at rest; one that needs more failed every time — a 500 on every
    visit — while the runtime showed as running. Its `/_describe` now answers `fit` (`fitOf`, `@plitzi/sdk-runtime/host`):
    the room it has, each function it can never run with what it needs, and the memory at which the largest fits. Its log
    says it too.
  - **The builder's Server → Runtime and `plitzi runtime status` name them**, and the smallest size that runs them all
    (`SpaceRuntimeEnvironment.tooSmall`).
  - **A refusal names the fix of whoever refused**: a space's runtime asks for a larger runtime size (the Runtime tab,
    `plitzi runtime size`), a pool's runner for a larger class.

  ## A route's requests are runs
  - **Every request to a space's route (`/fn/…`) is counted as a run of kind `route`**, ending as its answer says — a
    fault, a limit or the code's own refusal (`onRoute`, `RouteRunRecord`). Actions were counted and routes were not: a
    route that failed every time reached no error rate, no alert and no dashboard, only a log line.

- 66ecff0: A run's locks and claims are never seen empty.

  ## A file made exclusively appears with its bytes
  - **Two checks of one copy no longer run at once.** `createExclusive` made a lock with `open('wx')` and wrote it after:
    for that moment the file was empty, and a contender that read it then could not tell a holder from none, took it for
    one gone, removed it and took the lock too — the very collision `oneCheckAtATime` is there to stop. It is written
    beside its name and linked into place: the first still wins, and nobody sees it empty. Every claim made that way — a
    task's owner, a file's lock, an identity, a message — is too.
  - **A message's and a proposal's next number counts their files alone**, not a file another writer is making beside
    them.

- Updated dependencies [81495d9]
  - @plitzi/sdk-authoring@0.39.25

## 0.39.24

### Patch Changes

- 3dd60a5: A server in a reproducible image names its SDK's files by their content.

  ## The SDK's `?v=` and every static file's ETag come from the file's content
  - **A release reaches the browser.** The SDK's URLs were named by `plitzi-sdk.js`'s modification time, and an image
    built reproducibly (`SOURCE_DATE_EPOCH=0`, BuildKit's `rewrite-timestamp`) gives every file the same one: every
    release served `plitzi-sdk.js?v=0`, `immutable` for a year, so a browser kept the SDK it had and the new server's
    pages failed to hydrate against it. The `?v=` is now read off the content of the SDK's files, once a process.
  - **A changed file is never answered 304.** `serveStatic`'s ETag was the file's mtime and size: a changed file of the
    same length kept its ETag in such an image. It is the file's content hash (`fileVersion`, `@plitzi/sdk-kernel/http`),
    kept while the file's mtime and size stay as they were.

- Updated dependencies [3dd60a5]
  - @plitzi/sdk-authoring@0.39.24

## 0.39.23

### Patch Changes

- d74be9a: The MySQL store no longer hangs when several open at once.

  ## Opening the account store never waits on its own pool
  - **`createMysqlStore` migrates through the connection that holds its schema lock.** It held one connection for the
    lock and asked the pool for another to read the schema's version, so a pool of one connection hung on the first
    store, and as many stores opening at once as the pool had connections — one per environment of a space, say — all
    hung, each holding a connection and waiting for one none would give back. Nothing failed and nothing was said: the
    request that opened them simply never answered.

- @plitzi/sdk-authoring@0.39.23

## 0.39.22

### Patch Changes

- 3b7c21a: A page's line height is a ratio.

  ## A text given another size keeps its line in step
  - **The page's `line-height` is `calc(16 / 14)`**, not `16px`. A length is inherited as it is: every text given a larger
    size and no line height of its own sat on a 16px line, its glyphs taller than the line, and cut off wherever its box
    hid what overflows — a salon's name in a header, with an ellipsis, lost the foot of its letters. The page's own 14px
    text keeps the 16px line it always had; a smaller text's line closes up and a larger one's opens with it. A space
    that sets its own line height anywhere it matters is unchanged.

- @plitzi/sdk-authoring@0.39.22

## 0.39.21

### Patch Changes

- 0041f3d: The builder's sockets come back after a renewal, and a renewal is asked for once.

  ## A refusal names the credential it refused
  - **`reportAuthFailure` takes the refused `credential`**, and the auth provider answers a refusal of a token it has
    already replaced with the renewal that replaced it, never another. A tab back after a day asked everything at once
    with its old token: the first refusal renewed, and each later one renewed again, rotating the token the retries had
    just been handed — refused in turn, "Authentication required" again, and sometimes a trip through the sign-in page.

  ## The builder's sockets across a renewal
  - **Presence** (`realtime-ws`): the server closes a socket whose session it refuses with `SESSION_REFUSED` (4004, the
    refusal's reason with it) instead of `NOT_AUTHORISED`; the builder renews and opens it again with the renewed
    credential, read as it opens. A renewed token no longer closes the socket that was open, nor leaves it closed.
  - **Subscriptions** (`graphql-ws`): the server closes a connection whose session it refuses as `Forbidden` (4403),
    which the client answers by connecting again and asking again for every subscription it held; the builder renews
    first and connects as soon as the renewed credential reaches it. Before, each subscription was answered "Token
    expired" and ended, and live edits from others stopped until the page was loaded again.

  ## Presence toasts
  - **"X joined" / "X left" only when someone did**: every builder that reconnected — a deploy, a server restart, a laptop
    waking — announced itself again, and was "joined" for people it never left (yourself in another tab, as "admin
    joined"). A builder instance already known is never new, and one that leaves is said to have left only if it is not
    back within ten seconds.

  Upgrading: a deployment that serves the builder's sockets closes a socket whose session it refuses with these codes —
  `RTEventCloseCode.SESSION_REFUSED` for presence, graphql-ws `CloseCode.Forbidden` for subscriptions — or the builder
  keeps today's behaviour: the socket stays closed until the page is loaded again.

  ## A tab out of sight comes back without a pile of toasts

  `@plitzi/plitzi-ui` 1.6.43: a toast lives its time on the clock, seen or not. A page out of sight runs no animation and
  a toast closed when its progress bar's did, so whatever was said while nobody looked — collaborators joining, a
  renewal, a save — waited there. Now one that closes by itself, said while the page is hidden, is drawn on return only
  for what is left of its time, and not at all once that has passed; one on screen whose time ran out is closed on
  return. Every toast of the builder and of a space's pages, whoever says it.

  ## Tenants: one space, many tenants
  - **A space serves many tenants** — each on the same pages with its own name and look, its own address (its domain,
    `acme--<space>.plitzi.app`, `/acme`), its own people and its own data. What each may change is the space's contract,
    `settings.tenants` (brand fields with tokens, head and personal data; roles; sign-up), checked by authoring, the
    builder and the MCP's `patchSettings`. Which tenants exist is the deployment's: Settings → Tenants, or a
    `TenantDirectory`. Docs: `docs/en/tenants.md`; the authoring skill's `tenants.md`.
  - **Pages read `tenant`** (`{{ tenant.brand.<field> }}`, `tenant.slug`), get its tokens in the head, its title and icon;
    the page cache keeps each tenant's pages apart. A suspended tenant, and one that never was, is the 404.
  - **`tenant.create`, `tenant.get`, `tenant.list`, `tenant.setBrand`, `tenant.invite`, `tenant.addDomain`**: a tenant
    signs itself up, brands itself, brings its people and its domain — each task on the request's tenant, asking for
    `tenantManage` or `tenantBrand`. A run keeps a tenant's `kv`, lists, topics and jobs apart from every other's; the
    linter says when a `db.query` binds no tenant.
  - **A space's own accounts**: its people sign up and in with accounts of the site's own, a realm apart from Plitzi's,
    their data sealed (`@plitzi/sdk-kernel/sealing`); `signupRefused` closes a sign-up with a 403 that says why.
  - **Each environment keeps its own tenants and data**: a space's tenants, its own accounts, their roles and every
    run's `kv` and lists are the environment's — a tenant made in staging is never production's. The tenant stores
    take a `TenantScope` (`{ spaceId, environment }`), `TenantDirectory.find` and `spaceAccounts.authOf` the
    environment; production's keys are the space's unqualified ones, as they were.
  - **A tenant that signs itself up may wait to be taken**: `settings.tenants.signup: 'review'` creates it `pending`,
    and `tenant.setStatus` — the space's own people's, on its own pages — takes, turns down or stops one by its slug;
    `tenant.list` filters by `status`. Only an `active` tenant is served.
  - **The space's own database**: Settings → Tenants and Accounts pick where a space keeps its tenants and its
    accounts — Plitzi, or a MySQL or MariaDB database of its own, named by one of its database credentials (which the
    credentials list now says, `database`); choosing another moves them, as they are. Who may delete a space may export
    its data key there (`SpaceExportDataKey`), to read its people's data without Plitzi.
  - **Self-hosted**: `createFileTenants` (`@plitzi/sdk-server/spaces`) keeps tenants in a file, `createServer({ access })`
    gives a tenant's people their roles; `plitzi serve` serves a project's tenants by path and on `acme.localhost`
    (`state/tenants.json`, `PLITZI_SEALING_KEY`).
  - **A space served under a path finds its pages**: the route table no longer carries the router's base path, which
    made a tenant's home its router's 404 (`getPaths` takes no base path). Every address its pages make keeps the
    path: a link's `href`, a redirect to the sign-in and the `redirect` it carries back (`navigation.location.href`),
    and the page a client-side visit asks the server for.
  - **A tenant's people are told what they hold there**: signing in, renewing and `/auth/session` answer with the
    roles `access` gives the person on the page asking (`createServer({ access })`, `spaceAccounts.access`), and the
    SDK asks them under the tenant's path and keeps the session it learnt per tenant — told from the account
    alone, an owner's page hid itself as it hydrated. The space a page fetches after it (`/_plitzi/space/…`, its parts)
    is asked under the tenant's path too: it is split for the visitor, and what they may see is that tenant's.
  - **The builder keeps each environment's tenants apart**: Settings → Tenants lists the tenants of one
    environment at a time, the draft's by default, and those waiting to be taken among them (Take it, Turn down,
    Suspend, Serve again). How a tenant comes in is one choice — only you add them, they sign up and wait, or they
    sign up and are served at once (`signup: 'review'`). What each tenant brands moved to Variables, a Tenant tab of
    its own. Roles — a space's visitors' and a tenant's people's — are a card each, a line per permission with what it
    opens, offered from what the pages ask for, and the editor says when a page asks for a permission no role gives.
  - **The builder tries a page as one tenant**: Variables → URL picks one of the draft's tenants, and the canvas
    reads it as `tenant.*` and wears its tokens over the space's, as a page at its address does; a scenario remembers
    it. What a page asks its server for stays the space's own address's: a run's tenant is only ever the one its
    address named.
  - **The `tenant.*` tasks run on a real server**: the engine's config seam (`actionLookupsOf`) dropped
    `action.lookups.tenants`, and `ActionLookupsConfig` did not declare it, so a server given its tenants — Plitzi's and
    `plitzi serve`'s — offered none of the tasks: a product's sign-up (`tenant.create`) and its people's review
    (`tenant.list`, `tenant.setStatus`) answered "No server task is registered". Carried through now, and declared.
  - **A space's functions know their tenant in the sandbox too**: `ctx.tenant` reached code run in process but not code
    run by a functions runner — the invocation's context (`FunctionInvocationContext`) left it out, and the runner read
    it back without it. One builder now (`invocationContextOf`, `@plitzi/sdk-shared/functions`) for a task's, a job's
    and a route's invocation; a runner older than this release still drops it.
  - **A space's routes know their tenant too**: a route under `/fn/` on a tenant's address ran as the space's — no
    `ctx.tenant`, and the space's own `kv`, realtime topics and credentials rather than the tenant's. The request's tenant
    is carried to the route as it is to an action's run (`RouteVisit.tenant`), for the deployment's own routes, a
    plugin's and the space's alike.
  - **A page says which audience it is for**: in a space that serves tenants, a page's `tenant` is `'required'`
    (served only under a tenant — its dashboard) or `'none'` (only at the space's own address — its sign-up, its
    back-office); left out, at both. Asked for at the other it answers the space's 404 page with status 404, as a page
    switched off by a flag does. Written with `page({ tenant })`, `upsertPage`'s `tenant`, or the page's Site setting
    settings; refused in a space with no `settings.tenants`; marked in the builder's Pages panel.
  - **The builder opens every page again**: inside the dashboard, whose router mounts no base path, the canvas matched
    its own address (`/spaces/<space>/update/<page>`) against routes that no longer carried it, and every page opened
    as the space's 404. It now reads the router's location, within where it is mounted.
  - **A render is shared within its tenant only**: renders of the same page asked at once share one run, and that run
    was shared across a space's tenants — two tenants opened together were both drawn with one's data.
  - **A flag set from the builder** declared a GraphQL type the server never had, and was refused; every builder document
    is now checked against the server's schema.

  ## A space's address is checked as it is authored
  - **`permanent-url-invalid`**: a space's `permanentUrl` missing, empty or not a host's label (1–63 lowercase letters,
    digits or hyphens, starting and ending with a letter or a digit) is refused, saying what it must be. It is the
    space's sub-domain: authored without a word, such a space answered at no address.

  ## The space's map
  - **Map**, an entry of the sidebar of its own beside **Pages**, in place of the canvas (the button inside Pages is gone):
    the space at a glance — its pages in their folders, the server actions each page runs (from a flow, or for its
    data), the actions that run on their own (on a clock, from a webhook, on a tenant's event, or never), the ways
    between pages (links, `navigate`, redirects) and what the actions reach (kept data, settings, email, outside hosts,
    databases, connectors, the space's own code). Each kind of card in its own colour — a page plain, an action the
    pages run violet, one that runs alone blue, what actions reach green — on a frame of the same hue, light and dark;
    the frames laid in rows about the view's shape, so a large space never becomes a strip to scroll. Arrows leave and
    arrive by the cards' sides, round a column rather than through it.
  - No arrow until a card is pointed at or selected — then its whole chain: a page → what it runs → what that reaches, a
    resource ← the actions that reach it ← the pages that run them. Inside a selection, the part under the pointer is
    singled out — the line itself marching, with a glow of its colour — and every arrow brought forward carries a pulse
    from its start to its arrow. **Only what it touches** keeps one card and its chain, laid out alone. Layers
    and each kind of arrow are switched from the legend; **Every arrow at once** draws them all.
  - An action opens in its editor (Server › Actions), a function, credential or connector where it is kept; a reference
    to an action or a page the space does not have is listed in the toolbar, with where it is.
  - **The MCP reads it**: `plitzi://map/{env}` is the whole map — its calls and ways said once per element, with every
    page it is on — and `plitzi://map/{env}/{ref}` one card's chain (`page:<id>`, `action:<id>`, `resource:<id>`; a bare
    ref that names two says so): every page an action would change, before an agent changes it.
  - **`spaceMapChain`** (sdk-authoring): a card's chain, the one answer the builder's focus and the MCP give.
  - **`spaceMapOf`** (sdk-authoring): the same map as data — calls, links, triggers, tenant hooks, what each action
    reaches and whether it writes, and the references to nothing — read off the document and the actions alone. A link
    is followed where its page is served: in a space that serves tenants, `/` from a tenant's page is the tenant's home.

  ## A space's own settings
  - **`settings.get` / `settings.set`**, for every space: what its people change from its own pages — an address, a number
    of days, a threshold — rather than its code or its variables. Set from the space's pages (never a tenant's), under
    the access rule of the action that sets it; read by every run, a tenant's included, so never a secret. `defaults` is
    where each starts — a seed's or a project's initial data — until it is set. Several at once; `set` holds each to its
    rule (text, an email, a whole number in a range) and writes none unless all hold. Each environment keeps its own.

  ## Server code no version uses
  - **Resources → a private bucket → Remove unused**: says how many files of server code, and how much, no version of
    the space uses, and removes them after asking (`SpaceRemoveUnusedServerCode`). The platform removes them itself after
    every save that replaces some.

  ## Tenants: seats, plans paid by hand, and the unpaid
  - **A plan holds people** (`seats: { included, price, most }`): what it includes, and more a tenant buys on top —
    `tenant.planCheckout`'s `seats`, charged with the plan's price and written on the subscription with its owner, read
    back off the provider as the plan is. PayPal's `custom_id` now writes its owner with a letter a key (`s=…;t=…;n=…`),
    which a tenant's id, a long plan key and the seats fit in; a subscription made before reads as nobody's.
  - **A function knows its tenant's plan**: `ctx.tenant` carries `plan`, `features` and `seats` (`FunctionTenant`), read
    off the store as the code starts — a job set from a page days before runs under the plan of that day.
    `functionContextFor` is async.
  - **`tenant.renew`**: a plan a tenant paid the space some other way, until a day (`provider: 'manual'`); past it the
    subscription reads `past_due`. No provider is asked of it; `tenant.planCancel` refuses it; `tenant.setPlan` — and the
    builder's plan change — end it with the plan; a checkout takes over from it.
  - **`tenant.suspendOverdue`** (a schedule, or `tenantManage`): suspends every active tenant unpaid past `graceDays`.
    Unpaid is since the provider first said a payment failed (`TenantBilling.pastDueSince`), or past the day one paid by
    hand ran out; the view says `overdueSince`.
  - **The store finds a tenant by its slug** (`ActionTenantStore.find`): a deployment's own store adds it.
  - **A plan's price of two decimals is taken whatever its float**: 4.10 and 9.10 were refused as more than two decimals.
  - **One reader of a stored subscription**, `tenantBillingOf` (`@plitzi/sdk-shared/tenants`), for every store.
  - **A suspended tenant keeps why** (`suspension`: `unpaid`, `reports`, `manual`, a `note`, when): `ActionTenantStore.setStatus`
    takes it (a deployment's own store keeps it; dropped with any other status). A tenant suspended for not paying is
    served again by its payment; one the space's people stopped is not. `tenant.setStatus` takes a `note`.
  - **Reports**: `tenant.report` (anyone, on a tenant's page, once a day a person and tenant), `tenant.reports`,
    `tenant.resolveReports` and `tenant.setAutoHide`; the report's `hideAfter` and `days` — the space's rule, from its
    settings — hide a tenant that many people reported. Kept in the space's own store (`ActionTaskContext.spaceKv`, the platform's tasks alone).
  - **What happens to a tenant, heard**: `settings.tenants.hooks` — `suspended`, `served`, `reported`, `paymentFailed`,
    `renewDue` — start an action of the space's once a tenant, in it (`ActionTaskContext.laterIn`), from whichever run;
    `tenant.notify` writes to the tenant's own people (its accounts by role, the address its brand keeps), a message
    each; `tenant.remindRenewals` reminds plans paid by hand, and tells one whose day passed unpaid (`paymentFailed`). `ActionTenantStore.people` (a deployment's own store adds
    it; `createFileTenants` takes `emailOf`). `tenantHooksOutside` starts them from outside a run — a deployment's own
    console; the builder's tenant console does, as it stops a tenant or serves it again.

  ## A builder document nobody sent

  `SpaceUpdate` is no longer a builder mutation (`BuilderMutationsMap`): nothing sent it, its answer was typed `unknown`,
  and it only repeated `SpaceUpdateSchema` and `StyleUpdate` — send those.

  ## A page's "Shared as", said in words

  The page's settings asked for a "Kind of page" with no word on what it changed, and offered "website" twice — as the
  empty choice and as an entry. It is **Shared as**: what a social network or a chat shows a link to the page as (Open
  Graph's `og:type`), each type in words ("An article — a post, a story"), the website the default the empty choice
  stands for, and a line under it saying when to change it.

  ## A wrong password from someone signed in is a 403

  Changing the password or closing the account with the wrong current password, and confirming or removing a second
  factor with the wrong code, answered `401` — which every client reads as its session refused, and renews: the account
  page went through a renewal it never needed. They answer `403` now, naming the secret (`code: 'wrong-password'` or
  `'wrong-code'`, apart from a refused CSRF check, a 403 too); the session is good and stays. Only a `401` refuses the
  session.

  Upgrading: a page that tells these refusals apart reads `403` with that `code` for them now.

  ## A space sells its tenants plans, offers them choices, and keeps their keys

  A space serving many tenants (`settings.tenants`) gains three things, each general to any product on Plitzi:

  - **`plans`**: what it sells its tenants — `{ free: { label: 'Free', features: [], default: true }, standard: { label:
'Standard', features: ['payments'] } }`. A brand field or a secret marked `feature: 'payments'` reads its default, and
    is refused when saved, on a plan without it; pages read `{{ tenant.plan }}` and `{{ tenant.features }}`. The space's
    people move a tenant with `tenant.setPlan { slug, plan }`, or from the builder's Tenants.
  - **`choice` brand fields**: two or more `options: [{ value, label, css? }]` — with a `token`, the chosen option's `css`
    is the token's value (corners, density, how a background is drawn). An `image` field may drive a token too, as a CSS
    `url()`.
  - **`secrets`**: a tenant's own keys (its payment account's), sealed, never answered back, saved with
    `tenant.setSecrets` and read only by a step that names the tenant as its credential — `http.request { credential:
'tenant' }`, `{{ credential.stripeKey }}` — those its plan includes.

  The builder edits all three in Settings → Tenants and Variables → Tenant, shows each tenant's plan, and previews a
  tenant on its own plan.

  Upgrading: a deployment's tenant store (`ActionTenantStore`) implements `setPlan`, `setSecrets` and `secrets`, and
  keeps a tenant's `plan` and `secrets` (`ActionTenantRecord`); a `TenantRecord` its directory answers may carry `plan`.

  ## A tenant pays for its plan itself — through the space's Stripe, PayPal or Paddle

  A plan may have a price — `price: { amount: 12, currency: 'EUR', interval: 'month' }` — and the space names its payment
  account: `settings.tenants.billing: { provider: 'stripe' | 'paypal' | 'paddle', credential: '<its account>' }`. A tenant
  subscribes on its own page, and is on the plan only once the provider says it paid:

  - **`tenant.planCheckout { plan, returnTo }`** makes the checkout at the provider and answers its `url`; **`tenant.planConfirm
{ query }`**, back on the page, hands the provider what its return address carried — paid, this tenant's, this
    space's and environment's, read off the provider with the space's key — and puts it on the plan; a plan it left stops
    being charged. **`tenant.planCancel`** stops it when what was paid for runs out; **`tenant.planSync { event }`** keeps
    what a provider's notification says, asking the provider rather than believing the body.
  - **Payment credentials**: Stripe (its secret key), PayPal (an app's client ID and secret, live or sandbox) and Paddle
    (a Billing API key) are kinds of their own in Settings → Credentials, which an action's steps may name.
  - **The builder** sets each plan's price and the account it is billed through (Settings → Tenants → Plans and secrets),
    and says of each tenant whether it pays and until when.
  - **`tenant.plan` and `tenant.features`** are declared fields of a page's `tenant` source: the linter no longer refuses
    a page that reads them.

  Upgrading: a deployment's tenant store keeps a tenant's subscription (`ActionTenantRecord.billing`) and writes it with
  its plan at once (`ActionTenantStore.setSubscription`); `createFileTenants` does. A deployment's credential reader hands
  an action the new payment kinds where it should reach them.

  ## A space that serves tenants is two sites — and the builder shows them apart

  A space that serves tenants is two sites at its addresses: its own (the product's landing, sign-up, back-office)
  and each tenant's (its front page, its dashboard). Each page is of one — `tenant: 'none'` or `'required'` — or of both
  when it says nothing, as a sign-in is. Until now a page of the other site was matched and then turned into the 404, so
  two pages could not share an address, and a product's home and a tenant's home were one page drawing both on
  `tenant.slug`.

  - **The router sees only the site asked for** (`getPaths(…, underTenant)`): the product's home and a tenant's are
    both `/`, and the request's tenant — its path, its sub-domain or its own domain — picks. A page of the site wins over a
    shared one at the same address. The server's page match, the browser's prefetch, `/sitemap.xml` and `/llms.txt` read
    the same: a tenant's sitemap lists its site's pages, under its path (it listed every page, the product's too).
  - **A page folder says whom its pages are served to** (`PageFolder.tenant`, `PageFolderSpec.tenant`, `upsertFolder
{ tenant }`), for every page in it and in the folders inside it (`pageAudienceOf`, `folderTenantOf`); a folder with an
    empty slug only groups its pages.
  - **Each site has its home**: making a tenant's page the home leaves the product's (`homeReplacedBy`); authoring gives
    each site's page at `''` its home.
  - **Layouts are of a site too** (`tenant` on a layout, `LayoutSpec.tenant`, `upsertLayout { tenant }`): a page renders
    in a layout of its own site or of both, and a page both share only in one both share (`page-layout-other-site`).
  - **The builder's Pages panel** lists the sites one under the other — _Your space_, _Tenants_, _Shared by both_ — each
    a heading with its count over its pages, folders and layouts, and a "+" that makes a page, a folder or a layout for
    it; what is listed apart from its site says it. **Find a page** narrows it to a name or an address; a page, layout or
    folder is dragged onto a folder or a section to move it; the page open is marked by its row, and its actions show
    under the pointer. The map of pages draws each site in a frame of its own, and dropping anything in one moves it
    there; its 404 page is marked as the panel marks it. The settings call it a page's **Site**, in the same words. Opening a tenant's
    page tries the canvas as one of the draft's tenants; a page's settings, and a layout's, say when a folder decides
    its site, and offer only the layouts of its site. Addresses on the map no longer show a slash twice.
  - `page-route-taken` holds two pages at one address only within one site.

  Upgrading: `getPaths` takes where the request is as its fifth argument; `matchRscPage` takes it as its fourth, and
  `sitemapPaths`/`sitemapPages` as their second. `SpaceAddPage` and `SpaceAddPageFolder` take a `tenant`, and a page
  folder and a layout carry one.

  ## `http.request` sends a form

  With `Content-Type: application/x-www-form-urlencoded` an `http.request` sends its body as a form — an object field by
  field (`{"grant_type": "client_credentials", "line_items[0][quantity]": 1}`), a string as it is — which is what Stripe's
  API and every OAuth token endpoint read; it sent JSON whatever the header said, and they refused it. JSON stays the
  default.

  ## A `tests/` folder stays in the project

  What a project's `functions/` holds for its tests alone is left out of what a push, `plitzi pack` and a server loading
  its own read: `*.test.*`, `*.spec.*`, `*.fixture.*` — and now anything in a `tests/` (or `__tests__/`) folder, where
  the tests' helpers live. Such a helper was uploaded as one of the space's functions.

  ## Settings, arranged by what a person came to do

  The space's settings were six tabs of raw fields — sixteen of a sign-in API beside the page state's keys, a share image
  typed as an address, the accounts in one tab and their roles in another. They are now a menu at the side, grouped by
  task, each a page of cards of setting rows (what it is and what it changes on the left, the control on the right):

  - **Site** — its name, language, icon and theme colour, and the share image beside a preview of the link and the tab.
  - **Search & AI** — each kind of AI crawler a switch, and robots.txt, llms.txt and security.txt (folded) as files.
  - **Sign-in** — one of four ways chosen as cards: no sign-in, Plitzi accounts, your site's accounts (recommended) or
    your own API, each with only the settings it reads under it. Nothing is written until **Save sign-in**, and the card
    says first what saving does to who is signed in. Your site's accounts write the site's own `/auth` paths themselves;
    your own API starts empty. The pages that need a signed-in visitor are counted under it, with what the others see.
  - **People & roles**, **Tenants** and **Realtime** as before; **Advanced** keeps the breakpoints, the pages sent with the
    first one, the state between visits, the notifications' look (folded) and the published site's dev tools.

  Settings → General, Sharing, Accounts and Visitors are gone: their settings are in the pages above. A tenant is a row of
  a table — its plan, where it stands, _Take it_ and _Turn down_ on the row of one that waits — with the rest in its ⋯ menu,
  the list narrowed by chips and the list first once the space serves tenants.

  The builder's views share these pieces: `ViewNav` (the side menu), `ViewSection` (a card, with its description and
  footer), `SettingRow`, `SettingGroup`, `Disclosure`, `SaveBar`, `ChoiceCards`, `FilterChips`, `StatusBadge` and
  `StatTiles`.

  ## Server opens on an overview, and an action is edited beside its runs

  **Server** is the same side menu as Settings: an **Overview**, then Build (Actions, Functions), Data (Data,
  Connectors), Keys (Credentials) and Runtime at the foot. The overview shows each part with how many there are and how
  they stand, a **Start here** of three steps ticked by what the space holds (an action, a run of it, a credential) —
  hidden by its owner or once done — and the newest runs of every action.

  **Actions** is a table a person scans: what starts each, where it stands — _Needs a fix_ (it would not save), _Last run
  failed_, _On_ or _Off_ — and when it last ran, found by a word or narrowed by chips (needs a look, each kind of trigger,
  off). An action's flow is a list of its steps beside the one being edited: the list reads the whole flow — what starts it,
  each step by its place and name, _Off_ and anything that asks for a look marked on its row, a step added between any
  two or after the last — and the inspector beside it holds every field of the step chosen (a step just added opens
  itself). What to look at sits above, each issue named by its step's title, never its id; **Test run**, **Check against
  this server**, where webhook deliveries go and **Recent runs** under it. A step never titled says what kind it is, as
  its picker names it, not the task's id. Element interactions keep their cards opened in place (`Workflow`'s `layout`).

  Settings → Site shows how the site shows: a small browser with its tab — the icon and the name — on top, and the link
  someone shares, each named.

  Tests' numbers and side cards are the same cards as the rest of the builder (`StatTiles`, which now takes what a count
  is out of).

  ## The side panels, the same pieces as the views

  An element's Settings sections are drawn as its Style sections are — the same header, type, open tint and spacing — so
  the two tabs read as one panel. An element with no interactions says what a flow is, with **New flow** under it,
  instead of a lone button on a grid. A list's chosen filter is marked as the menu and the element picker mark what is
  chosen. Tabs never cut a label short: in a narrow panel the row scrolls; the State Manager's tabs fit its width
  (**URL**, as Variables says it, and the state's count in its list rather than on its tab), its legend no longer slips
  out of place and its keys have the room. Settings → Site's theme colour names each scheme, opens the system's colour
  picker from its swatch, and says _Not set_ rather than an example that read as a value.

  ## An element's fields named as the rest of the builder names things

  Every field of an element's settings, and the options of its menus, are written in sentence case — _Page name_,
  _Accessible name_, _Is disabled_, _Before elements_ — as Settings and Server write theirs, with names and abbreviations
  kept as they are (_URL_, _ID_, _JSON_, _HTML_). So are the fields and options of the steps an interaction offers
  (_JSON object_, _Time (milliseconds)_, _Space page_). The names of the elements and of the kinds of step — _Rich Text_,
  _Set State_ — are names, and stay.

  ## Settings opens on an overview, and the element's tools are the builder's tabs

  **Settings** opens on its **Overview**, as Server does: each part as it stands — the identity it shows (how much of
  name, language, icon and share picture is set), the AI crawlers kept out, how people sign in and how many pages need
  it, the roles and who holds them, whether it serves tenants, its channels — each card the way into its page; a
  **Before you publish** list of what a visitor sees first while any is missing; and a warning while the published
  site's dev tools are on. The checklist and the cards are the builder's own pieces now (`Checklist`, `BlockCard`),
  Server's overview the same ones.

  An element's tools — Style, Settings, Bindings, Motion, Interactions — are the segmented tabs of every other panel and
  view (`ViewTabs`, its `dense` row for a narrow panel), not a row of their own.

  ## Authoring says what a visitor meets first

  A space that names no `siteName` or no `language` is warned of (`site-name-missing`, `site-language-missing`): a tab
  and a shared link call it by a page's title alone, and its pages carry no `lang`. Its icon is Plitzi's until it names
  one, never warned of; the picture a shared link shows, left out where a page anyone may open names none of its own, is
  a suggestion (`share-image-missing`). The blank, empty and catalog starters say their name and language — a copy under
  another name carries that name as its `siteName` — and every recipe says its name, language and share picture. A
  snippet, authored inside a scaffolding space, says none of them.

  Settings' and Server's menus keep their last entry (Advanced, Runtime) after the groups under a line, never at the foot
  of a tall menu.

  ## No warning found only by opening what it is in

  An action that saves and runs but is warned of — open to anyone, a step misconfigured — said _On_ in the list and
  nothing in the menu. It now says **To look at**, joins the _Needs a look_ filter and the overview's count, and Server's
  menu marks **Actions** with how many ask for a look (red while one would not save). The same mark, wherever a part
  holds what asks for a look:

  - **Server → Runtime**, while a runtime stopped with an error.
  - **Settings → Site** while the name or the language is missing; **Sign-in** while the site's own accounts send no
    email; **Tenants** while the declared contract does not read; **Advanced** while the dev tools are on for visitors or
    the kept-state lists contradict each other.
  - **Pages**: each page and layout with the errors and warnings its elements hold, and each folder with what the pages
    under it hold — a closed folder never hides one.

  One piece says it everywhere (`AttentionMark`).

  ## A shared link shows a picture even where the site names none
  - **`adapters.getShareImage`** (`@plitzi/sdk-server`, optional): the picture of a space's address — its space,
    environment and revision — for the pages that name none of their own (`seoImage`) under a site that names none
    (`settings.shareImage`). Given it, every page's head says `og:image`/`twitter:image` at
    `/_plitzi/share-image` (`DEFAULT_SHARE_IMAGE`), which the server answers with that picture, its `version` as the
    `ETag` (a `304` when it matches), cached an hour; a 404 while it has none. Without it, nothing changes: a page that
    names no picture says none.
  - **Plitzi draws the home page** for it: each revision's the first time a link to it is asked for, kept until the
    site is made again. **Settings → Site** shows it in the link's preview, with how old it is, and **Make it again**
    draws the draft's once the page changed and has each published version's drawn again when next shared
    (`SpaceShareImage`, `SpaceMakeShareImage`).
  - `share-image-missing` says so: a link shows the one the server makes, if it makes one.

  ## A cookie banner, as an element
  - **`cookieConsent`** (Elements → User): the site's cookie banner, as the EU asks of a site that sets cookies it does
    not need. Added from the builder it starts whole — a heading, a line, **Accept all**, **Only necessary**,
    **Settings** and its categories — every part an element of its own, edited and styled as any other
    (`cookieConsentButton`, `cookieConsentSettings`, `cookieConsentCategory`). The categories are the platform's —
    necessary (never asked), preferences, analytics, marketing — and the banner asks about the ones the site uses
    (`categories`); "Accept all" grants those and no other. Shown until the visitor decides, then kept out of the page;
    a "Cookie settings" link anywhere brings it back (its step **Change cookie choices**). Drawn by the SDK's own
    stylesheet — a card in the corner, light and dark, a phone's width — so a space written in code or by an agent gets a
    working banner with no class of its own; its classes say otherwise.
  - **`consent`**, a global source: `{{ consent.marketing }}`, `consent.decided`, `consent.choice`. The answer is kept
    in a cookie of the browser's (`plitzi_<web>_consent`, six months) that the page server reads too: a page is drawn
    with the banner only while nothing was decided, and its cache keyed by what was allowed, never by when.
  - **An `embed` or a `video` waits for its cookies** (`consent: 'marketing'`): nothing of the other site is asked for
    until the visitor allows that category — in the banner, or with the placeholder's **Allow and show**
    (`consentMessage`, `consentAction`, its `consent` slot). The builder always shows it. Authoring warns of one waiting
    for a category no banner asks about (`consent-not-asked`).
  - **`initialItems` may say what an item starts as**: `{ type: 'cookieConsentButton', attributes: { action: 'save' } }`
    beside a bare type — a compound element's parts, each with its words. `cookieConsent()` in authoring starts with the
    same children the builder adds.

- Updated dependencies [0041f3d]
  - @plitzi/sdk-authoring@0.39.21

## 0.39.20

### Patch Changes

- 276f805: A renewed session reaches what the page publishes from it — the builder's credential among them.

  ## A renewal is published
  - **`auth.accessToken`** kept the token a renewal had replaced: a renewal stays `authenticated`, so no state event
    carried it, and nothing rendered the page again to read it. The builder, which takes its credential from it
    (`userKey`), asked with the replaced token, was refused, and said "Authentication required" over a session that had
    just been renewed — what 0.39.19's own warning ("no new credential reached the builder") showed. The auth provider
    now emits a `session` event when the token or the person changes under the same state (another tab's renewal too),
    and the page renders again with them.

- Updated dependencies [276f805]
  - @plitzi/sdk-authoring@0.39.20

## 0.39.19

### Patch Changes

- bc30981: The builder's production build keeps its warnings and errors.

  ## What tells somebody something is wrong stays in the build
  - **The builder** was built with every `console` call dropped, so its warnings never reached a browser: 0.39.18's
    checks on the auth failure channel — a refusal nobody heard, a renewal that never reached the builder — were cut out
    of the build that runs. The builder and both vendor bundles now drop `log`, `info` and `debug` alone, as the SDK
    already did; `warn` and `error` stay. The builder grows about 10 KB.

- Updated dependencies [bc30981]
  - @plitzi/sdk-authoring@0.39.19

## 0.39.18

### Patch Changes

- 71ad357: The builder's refused requests renew the session again, not only the SDK's.

  ## One auth failure channel per page
  - **The builder** carries its own copy of `@plitzi/sdk-shared` beside the SDK's, and the channel a refused request is
    said to auth through was a module of each copy: the builder reported its 401s on its own, the SDK's auth listened on
    the other, nothing renewed and every refused query was still an "Authentication required" toast. The channel's
    listeners are now one set per page (`Symbol.for`, as `sharedContext`), so a refusal from any copy reaches the auth of
    any other.
  - **Never silent again:** a refusal no listener hears is said once on the page, a listener that fails is said and
    counted as not renewing (never a rejection a `void` caller loses), and a key another copy filled with something other
    than the listeners is said. The builder says a renewal whose new credential never reached it in 3 s, and answers the
    refusal instead of asking again with the credential that was refused.

- Updated dependencies [71ad357]
  - @plitzi/sdk-authoring@0.39.18

## 0.39.17

### Patch Changes

- d50d347: A tab back after its token's life is renewed, not answered "Authentication required".

  ## A refused credential renews the session
  - **The builder** said every refusal of its GraphQL server as a toast: a tab left in the background past its token's
    life asked everything again at once with the old token, and each query answered "Authentication required" over a
    session one renewal fixed. The server's 401 carries its errors rather than a transport failure, so it was never said
    to auth either. Every request of the builder now says a refused credential to auth and, renewed because of it, is
    asked again once with the new one. Its client reads the credential as each request leaves, so a renewal no longer
    makes the client again — which dropped its cache and its subscriptions.
  - **The `webHook` step** says a 401 to auth too, and asks the request again, once, when the session renewed because
    of it and its credential is the session's cookie. One that carries its own token (`authorizationToken`) is answered
    as it was.

  ## One notification is one toast
  - A page in a background tab closes no toast — it runs no animation — so what it said while nobody looked was a
    column of toasts when the person came back. A notification is now known by what it says: the same one (an
    `addNotification` step, `useNotify`, the builder's) is not shown again while it is on screen (`@plitzi/plitzi-ui`
    1.6.42).

- @plitzi/sdk-authoring@0.39.17

## 0.39.16

### Patch Changes

- 0389dd0: A data table, a row named one way everywhere, a disclosure's summary that takes a name, and `page check --state` that
  waits for the flows still on their way.

  ## Tables
  - **`table` and `tableColumn`**: a table of data, fed like a list — `items` written out, a source's name or a typed
    path — its `row` writing its columns, each a `header` and the cell it draws with the row in hand. It draws a
    `<table>`: its `caption`, a head of `<th scope="col">`, a row per item; a column with `rowHeader` names its row
    (`<th scope="row">`). A column's `visible` takes it from the head and every row at once — a table whose columns change
    with the state — and it is read as a table by a screen reader and a search engine, which rows of a grid are not. Its
    rows publish `table_<id>` (`item`, `index`), as a list's do; its slots `caption`, `head`, `row`, a column's `header`.

  ## A list's row
  - **`r.item` and `r.index` are a row's one name**, in a binding, `from` and a template alike: a template's is completed
    to the row's source in full (`list_rows.item`) as the space is authored — a list's, a carousel's or a table's.
  - **`visibleIf(source, comparison, value)`**: the condition most visibilities are — `visibleIf('state.step', '>=', 2)` —
    written as the `{ source, template }` it is, `source is defined` included.
  - **To redo:** `r.inTemplate` is gone (from a list's row and a typed one): write `r.item` / `r.index` where it said
    `r.inTemplate.item` / `r.inTemplate.index` — the same text in a template, completed.

  ## Elements and authoring
  - **`disclosureSummary({ label })`**: a summary that is an icon alone — a menu's burger — is named with `label`
    (`aria-label` on its `<summary>`), as a button and a link are; its Settings show it as Accessible Name.
  - **`control-without-name` reads a disclosure's summary**: one with an icon alone and no `label` warns, as a button or a
    link does — it was authored unnamed, and nothing said so. An `svg` with a `label` names the control it is in.
  - **`label` is the one name for a control** whose words do not say what it does — a button, a link, a summary — and
    every message and reference says so (a button's `title` only adds the tooltip).

  ## Checking a page
  - **`page check --state` reads the state once the flows on their way have ended**, up to 3 s, and says a flow still
    running beside it — a page-load flow waiting out a `delay` read `state {}` with nothing said, and a run debugged a
    flow that worked. The dev tools say the flows running now (`window.__plitzi.running()`), and `readDevTools` reports
    them as `running`.

  ## Skills
  - `explain` takes the words themselves, quoted: the authoring skill named a `--search` the CLI has not.
  - A site's reading route names `structure` and `colours-and-motion` too; a flow shared by two elements is a
    `StepSpec[]` (flows.md).

- Updated dependencies [0389dd0]
  - @plitzi/sdk-authoring@0.39.16

## 0.39.15

### Patch Changes

- 359fd04: What a space's code set aside goes back in the queue when the code changes.

  ## Server actions
  - **`resumeAfterCodeChange(queue, spaceId)`**: a deployment calls it when a space's functions or actions are saved, and
    every job of that space set aside for what its code did — stopped at a limit its run reached, or failing every
    attempt — goes back in the queue to run as the code now is (`setAsideByItsCode` says which). A schedule waiting on one
    fires again with it, instead of waiting a day or for somebody to resume it by hand; one that meets the same limit is
    set aside again, one run rather than a fire a minute. What was set aside by hand, at the plan's allowance or for a
    larger worker stays where it is.

- Updated dependencies [359fd04]
  - @plitzi/sdk-authoring@0.39.15

## 0.39.14

### Patch Changes

- f1922cf: A counter's lifetime is written in the same step as the counter: none is left without one.

  ## Server actions
  - **`ActionKvAdapter.increment(key, amount, ttlSeconds?)` gives the counter it creates its lifetime in that same atomic
    step**, and `expire` is gone from the adapter. A live counter keeps its own lifetime (a window never stretches on a
    hit), and one holding none takes the one it is given. An increment and an `expire` after it left the counter for good
    when the store failed the second — a Redis timing out between `INCRBY` and `EXPIRE` kept rate-limit windows and
    per-day counters with no lifetime. `createRedisKv` increments with one script; the SQLite, MySQL, Mongo, memory and
    file adapters in the upsert they already were. Held to by the adapters' shared contract.

  ## To do when you upgrade
  - **A `kv` adapter of your own** (`createPlatform({ action: { kv } })`): `increment` takes `ttlSeconds` and writes it in
    the same atomic step as the counter — to a counter it creates, or to a live one holding none — and `expire` is no
    longer called; remove it. The ones `@plitzi/sdk-actions` ships need nothing.

- Updated dependencies [f1922cf]
  - @plitzi/sdk-authoring@0.39.14

## 0.39.13

### Patch Changes

- 919736b: Variants are a Structure element; a new `disclosure` opens and closes what it holds, a `countdown` says how long is
  left, and a new User category holds `avatar`, `account` and `signInForm`.

  ## Elements
  - **`variants` and `variantItem` are in the builder's Structure category**, beside `timeWindow` (`market.category:
'structure'`): by rules a `variants` is personalisation as much as a test. The Testing category, which held only them,
    is gone. `plitzi_render`'s widgets still leave them out — by type now: a widget in a chat has no visit to choose by.
  - **`disclosure`, with its `disclosureSummary`: a summary that shows or hides what follows it** — a question and its
    answer, a menu, "show more". It is a `<details>`: it opens before the page's script, find-in-page opens it, and what is
    closed stays in the page. `name` groups disclosures into an accordion; Escape closes it, `closeOnClickOutside` and
    `closeOnNavigate` (on by default) too; the `openDisclosure`/`closeDisclosure`/`toggleDisclosure` steps drive it. The
    summary draws a marker that turns as it opens (`marker: false` for a sign of your own), and lights a class's
    `expanded` state — which now matches an open `<details>`'s summary as well as `aria-expanded`.
  - **`container` no longer takes `subType: 'details'` / `'summary'` nor `open`**: a document that used them is refused
    (`attribute-value`, `unknown-attribute` for `open`); write a `disclosure`.
  - **`countdown`: how long is left until an instant** — `to`, or the `endsAt` of the `timeWindow` it is in. Days to
    seconds (`largest`, `smallest`), its units named in the space's language (`labels`: long, short or none; `locale`).
    Drawn by the server at the instant it renders and counting on in the browser; at zero it runs `onCountdownEnd`
    (`onCountdownEnd()` in authoring). Its `unit`, `value` and `label` slots style it. The lint refuses a `to` without
    its offset (`countdown-to`) and warns of one with nothing to count to (`countdown-without-end`).
  - **`image` takes a `fallbackSrc`**: shown when `src` is empty or does not load, before the SDK's own placeholder; a
    failed `src` is still said on the image (`data-plitzi-failed`).
  - **A User category: `avatar`, `account` and `signInForm`.** `avatar` shows a person by their picture, or their
    initials on a colour of their own (`name`). `account` is a top bar's corner: "Sign in" for a guest (to `signInHref`
    with `?redirect=`, or the provider's own sign-in), and for a visitor with a session a menu with their name, address,
    its children and "Sign out". `signInForm` is the sign-in: one button through Plitzi's provider, an email and a password
    against a space's own (`basic`), the second factor's code when the account has one, and each refusal said for what it
    is. `account-sign-in-unreachable` warns of an `account` with nowhere to sign in on a `basic` space.
  - **`share` and `fullscreen` steps.** `share({ url?, title?, text? })` opens the device's sheet for an address (this
    page's by default), or copies it where there is none, and answers `{ shared, copied }`. `fullscreen('element-id',
mode?)` shows any element on the whole screen and back (`toggle`, `enter`, `exit`), failing into `onFailure` where the
    browser cannot.
  - **`visitor.country` in a variant's rules**: ISO 3166-1 alpha-2 (`ES`), read by the page server off the header the
    CDN in front says it in (Cloudflare's, CloudFront's, Vercel's); empty with none, and with no server. It decides what a
    page shows, never who may see it — any visitor can send the header to a server with no CDN in front. The builder's
    Visitor tab simulates it, and a page reading it is kept apart by it in the page cache.
  - **`time`, the page's clock, minute by minute**: a global source — `{{ time.now }}` (the start of the minute, ms) and
    `{{ time.today }}` (the day, UTC) — that moves on while a page is open, once a minute at most. `|ago` tells the time
    by it, so "4 minutes ago" moves on by itself and the server and the browser say the same thing (within the minute it
    is "now"). A space whose templates read it is drawn at the server's instant, as one with a time window is. `time` is
    a global now: an element can no longer be called so.
  - **A light page with no theme class draws the element defaults' `light-dark()` colours**: the SDK base declares it
    light, so the build's light/dark properties switch on — a dropdown's popup, a sign-in button, an avatar were drawn
    with no background there.
  - **An image (and an avatar) that failed before the page hydrated shows its fallback**: its `error` fired with nobody
    listening, and the browser's broken image stayed.
  - **A component instance's root no longer renders again when nothing of its own changed**: it was handed a new props
    object each time a context it reads changed (the plugins arriving, the session found as the page loads) — every
    instance's root on a page rendered twice more on each load.
  - **The builder's Agent panel**: an Agent button in its header for Claude Code, OpenCode, Gemini CLI or Codex — on the
    space as a collaborator over the MCP (each agent's own way of adding it, then signing in and choosing this space,
    which the agent sees alone and none of until chosen; the Claude app's connector beside Claude Code), or on the
    person's computer with the CLI (`plitzi create --from`, `space pull`, `space push`, run with `npm run start:dev`) —
    with this space's address written in and what to tell the agent as the work goes, each a line to copy. The agent
    and the way chosen are kept for the next time. `Server.mcpServer` says where the deployment's MCP answers; none, and
    the panel offers the computer alone.

- Updated dependencies [919736b]
  - @plitzi/sdk-authoring@0.39.13

## 0.39.12

### Patch Changes

- 2f5b44d: A/B tests and audiences: an element that shows each visitor one of its variants, by chance or by rules; a run's single-flight key never
  outlives its lifetime; a queue's jobs set aside are resumed at once.

  ## Elements
  - **Variants: A/B tests and audiences in one element.** `variants` — in the builder's new **Testing** category — shows each
    visitor one of its `variantItem`s, chosen **by chance** (`chooseBy: 'chance'`, the default) or **by rules**
    (`'rules'`). By chance it holds two to five variants, A first, drawn by their `weight`s (0–100 each, against the
    others'); its `experiment` names the test — left empty, the element's id does, so a test runs as soon as it is
    placed — and the visitor's variant is kept under it in a cookie (`plitzi_ab`), so a reload or a later visit shows the
    same and a visitor keeps theirs when the shares change. A variant at 0 is shown to nobody; one left with a share ends
    the test for everybody; two with one name share it. `{{ experiments.<name> }}` — a new global source — reads
    `'a'`, `'b'`… The page server draws the variant and sends the cookie with the page; the browser hydrates with what it
    drew and draws only what no server did. Each variant keeps its share and its rule whichever way it chooses, so
    switching loses neither. Its settings list the variants — with each share and the percent it makes, or each rule in
    words — the one the canvas shows (`builderVariant`, a place from 0), and add, select and remove one. Authoring writes
    `variants()` / `variantItem()`; the linter says `variants-choose-by`, `variants-items`, `variants-builder-variant`,
    `experiment-name`, `experiment-weight`, `experiment-weights-differ` and `experiment-unknown`.
  - **A tester forces a variant** where debugging is authorized: the dev tools' new **Experiments** tab, or
    `?ab=heroTest:b` in the address, kept for the visit in a session cookie of its own (`plitzi_ab_qa`) — shown over the
    visitor's variant, never kept as theirs. The server draws it (`forcedExperiments`), never keeps that page, and a
    forced experiment the space does not run is ignored and said in the console.
  - **Gradual rollouts.** A flag takes `rollout: { percent, value }`: when none of its rules matches, `percent` of the
    visitors get `value`, the rest its own. Each visitor keeps their place (0–99, a `plitzi_rollout` cookie), so raising
    the percent keeps everyone who was in. The page server, the browser (the `flags` source and the router), the server
    data and a server action all resolve with the same places; the builder's Feature Flags panel, `upsertFlag` and
    authoring write it, and `flag-rollout` refuses a malformed one.
  - **Audiences.** A Variants element by rules shows each visitor the first variant whose rule (`when`) they match: what a flag's
    rules see, `utm_*` query parameters included, and the visitor's facts — `visitor.returning`, `visitor.language`,
    `visitor.device`. A variant with no rule is for everybody else. The page server reads the facts off the request and
    the browser hydrates with them; a page it drew is cached apart by the facts its rules read, only for a space whose
    Variants elements read any. The linter says `variants-rule`, `variants-unreachable` and `variants-no-fallback`.
  - **Time windows.** `timeWindow` shows what it holds only between `startsAt` and `endsAt` (ISO 8601 with the offset;
    either empty is no bound): drawn by the server at the instant it renders, which the browser hydrates at, then shown or
    hidden when the window opens or closes. Authoring writes `timeWindow()`; the linter says `time-window-bound` and
    `time-window-empty`.
  - **Measuring A/B tests.** Each visitor's variant is reported once to the space's analytics as `$experiment`, when it
    is drawn (the server says what it drew, `drawnExperiments`); the new `reachGoal` step (`reachGoal('signup')` in
    authoring) reports a conversion, `$goal`, with the visitor's variants. `exposureOf` and `goalOf` read them; in the
    builder the step says what a visitor's page would count.
  - **Trying them in the builder.** While editing, a Variants element shows the variant its settings pick; the canvas's preview
    shows the page to the visitor chosen in the State Manager's Visitor tab — the device (by default as the canvas is
    sized), the language, returning or not, the variant of each Variants element by chance and the date time windows are read at.
  - **Variants are never offered as a list or a component.** `repeated-shape` took the variants of a
    Variants element (and what each holds alike) for rows of data — a list it cannot hold — or for one component: they are
    versions of one place, edited variant by variant. `suggestSpace` knows the built-in parts as `authorSpace` does.
  - **A closed time window, and a Variants element with no variant for the visitor, take no room.** They kept an empty box,
    which a column's gap spaced the content around: now hidden as a hidden element is, their node kept to open in place.
  - **The builder goes back to the space it was opened for.** Its menu's **Back to the space** opens the space's console
    (`/spaces/<its address name>`), not the list of every space; **Domains and targets** names it the same way.
  - **A rule written in code shows in the builder.** Every rule editor — a variant's, a flag's, a step's or a binding's
    `when` — drew an empty group for a rule with no ids, as any authored in code, by an agent or in a seed is: it is shown
    and edited now (`@plitzi/plitzi-ui` 1.6.41).
  - **The canvas says who the preview is shown to, and reloads like a browser.** Its address bar shows the simulated
    visitor — language, device, first visit or returning, who is signed in, the date when one is chosen. Its choices are
    one panel in tabs — Visitor, Variants (every Variants element of the page: by chance the variant picked, by rules
    the one this visitor matches, each rule in words), Flags (each on or off for the visitor and why, forced Auto/On/Off),
    Date (and every time window of the page, shown or hidden at it) and URL — docked right of the canvas where there is
    room, under the address bar's button else. In the preview a reload button loads the page
    again as F5 does: what it set for this visit is emptied, what the space keeps between visits stays, and its loads and
    first flows run once more.
  - **The preview draws each test as a visitor's page does.** Every test by chance is drawn by its shares when the
    preview opens; a variant picked in the Variants tab sets the shares aside until **Draw** lets them decide again.
    **Reload** keeps what was drawn, as a visitor's cookie does, and **New visitor** (beside it, and in the canvas's
    address bar) is a first visit — nothing kept, every test not picked drawn again — so reloading as new visitors shows
    each variant in its share.
  - **A test's shares are percents that add up to 100.** Each variant's `weight` is the percent of the visitors it is
    shown to — 50/25/20/5, any split. The Variants panel shows the total, says when it is not 100% and fits the shares to
    it keeping their proportions (`sharesToHundred`), and "Even shares" splits exactly (34/33/33); authoring, the MCP and
    the builder warn of shares that do not add up (`experiment-weights-total`). Until they do, each is drawn as its part
    of their total.
  - **Layers says which variant is on screen.** Under a Variants element each variant reads which it is — A, B… or 1,
    2… — and the one the canvas shows while editing has its icon lit and "on screen" beside it; the others are faded.
  - **Element settings say what they are.** The Settings tab's duplicate "Settings" heading is now the element's name
    over its own fields, and the flag gate every element has reads "Feature flag (optional) — None, not tied to a flag"
    rather than "Always rendered", which read as a flag in use.
  - **The builder's catalogue says which element is a part of another.** An element that only works inside another
    (`ancestorType`: a Variants element's variant, a carousel's track) is listed right after it, its icon drawn as a piece and "in
    Variants" under its name. A plugin says it the same way — `ancestorType` in its declaration,
    carried by `plitzi plugin pack` into its manifest. Every control the builder draws shows the pointer.
  - **A page server's HTML cache is keyed by the visitor's variants**, and a page that drew a visitor theirs is never
    kept: the next visitor with none is drawn their own.

  ## Server actions
  - **A single-flight key is taken with its lifetime in one write.** The run guards took it with `increment` and gave it
    its lifetime with an `expire` after: a store that failed the second — a Redis timing out through a rollout — kept the
    key for good, and every later run of that action with that input was refused as "already running" while nothing ran.
    A scheduled job came back to the queue every second or two for as long ("Waiting for the same run to finish"), with
    no run anywhere to wait for. The key is now written with `swap` — only where nothing holds it, with the run's lifetime,
    at once — and holds the run's id. `RunKeyStore` is `get`, `set`, `swap` and `delete` of `ActionKvAdapter`.

  - **A queue's jobs set aside are resumed at once.** `JobQueue.resumeWaiting({ spaceIds, kind?, name? })` puts every
    `paused` job of those spaces back in the queue — narrowed to actions or the functions' jobs, to one action or job — as
    `resume` puts one, each set aside after failing every attempt with every attempt again, and answers how many, with
    the functions' jobs among them. A group of a schedule's runs set aside (`listJobGroups`) was resumed a job at a time:
    the latest alone, while the row went on saying the rest. `createJobControl` offers it too, and tells whoever watches
    a job of the functions that it is back.

  ## To do when you upgrade
  - A server or a proxy that caches pages of its own in front of `@plitzi/sdk-server` keys them by the `plitzi_ab` and
    `plitzi_rollout` cookies as well (`…_<port>` on a port), and never keeps a response that sets one — or every visitor
    behind the first is shown the first one's variant of an A/B test, or their place in a rollout.

  - A key left without a lifetime by a version before this one is not freed by it: find the deployment's single-flight
    keys with no lifetime (`action:run:<space>:<action>:…`, in Redis `TTL` answers `-1`) and delete them.
  - A job store of your own (`JobQueue`) needs `resumeWaiting`: one statement that sets the matching `paused` jobs
    `pending`, as `resume` does one. The stores of `@plitzi/sdk-actions` (memory, file, SQLite, Mongo, MySQL) have it.

- Updated dependencies [2f5b44d]
  - @plitzi/sdk-authoring@0.39.12

## 0.39.11

### Patch Changes

- d0b5be6: A dedicated MCP server says what it is told to, where it is told to.

  ## Server
  - **The MCP server applies its `logLevel` and `logger`.** `createServer` of `@plitzi/sdk-mcp/server` never did: it kept
    the process's default — errors alone, on the console, in production — whatever it was given. Its log showed nothing
    as it started, and no refusal after. It now says what a page server and a worker say, at the level and to the sink
    of its config (`slowRunMs` too).

  ## Server actions
  - **A queue is read as groups.** `JobQueue.listJobGroups(query)` answers the jobs `listJobs` would list, one
    `JobGroup` per space, work (`target.kind` and `target.name`) and status — its `latest` job (without the `state` a
    job of the functions saved), how many it holds (`count`) and the earliest and latest `dueAt` among them — the group
    of the most recently touched job first, paged by groups, with `total` counting them and `jobs` the jobs they hold. A screen that folded alike
    jobs within a page of `listJobs` said "25 like it" of a schedule with 995 set aside, and its pager counted the 995
    as 40 pages of the same row. A group is what `cancelWaiting` drops when narrowed to it.

  ## To do when you upgrade
  - A job store of your own (`JobQueue`) needs `listJobGroups`. The stores of `@plitzi/sdk-actions` (memory, file,
    SQLite, Mongo, MySQL) have it.

- Updated dependencies [d0b5be6]
  - @plitzi/sdk-authoring@0.39.11

## 0.39.10

### Patch Changes

- 97d3b64: A process's stats and the queue's summary count by the environment of the spaces too, for a view narrowed to one.

  ## Server
  - **Work is counted by environment.** A process's `/_stats` says, beside each minute's own figures, what of them was
    for each environment of the spaces (`series[].environments`: runs, failed, limited, refused) and how much of what it
    holds in flight each environment's is (`load.slots[…].environments`) — a worker's calls, renders and jobs, a
    runner's invocations. `JobQueue.summarize` answers the jobs by status for each environment
    (`environments`), the one with the most first, and `listAcross` lists one environment's jobs alone when asked
    (`environment`). Production's work reads apart from a builder's rehearsals in `main`.
    What nobody named an environment for is in the totals alone: the parts never add up to more than them.

  ## To do when you upgrade
  - A job store of your own (`JobQueue`): `summarize` answers `environments` — the count by status for each environment
    — beside `byStatus`. `statusCounts` (`@plitzi/sdk-actions`) folds a store's own grouping by status and environment
    into both — and `listAcross` takes an `environment` to list one's jobs alone. The stores of `@plitzi/sdk-actions`
    do both.
  - A recorder of your own, or code that calls one: `run`'s label takes `environment`, `refuse` a second argument, and
    `slot` an `environments` reader. All optional: what says none is counted as before.

- Updated dependencies [97d3b64]
  - @plitzi/sdk-authoring@0.39.10

## 0.39.9

### Patch Changes

- f04c646: A page is no longer drawn twice as it loads: its server elements hydrate in place, and every proxy on its way is told
  to leave its HTML as it was sent.

  ## Page server
  - **A page's HTML reaches the browser as it was sent.** A page hydrates over the server's HTML node for node, and a
    proxy that rewrote it on the way — Cloudflare's Email Address Obfuscation replacing an address in the copy and
    injecting its script — made React throw the server's page away and draw it again (`Minified React error #418`): every
    animation started twice, every font was asked for again, and the page flickered on each load. Every page now says
    `Cache-Control: no-transform`, HTTP's own word for it, which the proxies honour. It is still compressed by the server
    itself: `res.send(body, { ownEncoding: true })` is how a stage says `no-transform` to the proxies after it and not to
    this server, where the header otherwise stops compression too (as a response carrying a credential needs).

  ## SDK
  - **A server element hydrates over the server's markup, instead of being frozen and built again.** An element with
    `runtime: 'server'` — a provider with a server query, above all — was drawn during hydration as a frozen copy of the
    server's HTML and swapped for itself on the render right after. The same nodes to the eye, but new ones: every CSS
    animation under a provider started twice on every load (17 of a home's 23), every card of a list it fed faded in
    twice, every image in it was decoded again. It is now drawn by the browser from the start, from the payload the
    server drew it with, and React hydrates it in place. Only an element the browser has no component for — a plugin
    registered on the server alone — stays frozen, for the life of the page. A container holding one no longer renders a
    second time once hydration is over.

  ## To do when you upgrade
  - A proxy or CDN rule that overwrites `Cache-Control` on HTML must keep `no-transform`, or turn off whatever rewrites
    the markup (email obfuscation, HTML minification, script injection) for the site's hosts.

- Updated dependencies [f04c646]
  - @plitzi/sdk-authoring@0.39.9

## 0.39.8

### Patch Changes

- fd14ce2: A queue's jobs that have not started are dropped at once, rather than a job at a time; a schedule never stacks jobs
  set aside.

  ## Server actions
  - **A queue is emptied in one go.** `JobQueue.cancelWaiting({ spaceIds, status?, kind?, name? })` drops every job of
    those spaces that has not started — waiting to run (`pending`) or set aside (`paused`), narrowed to one of the two, to
    actions or the functions' jobs, to one action or job — and answers how many, with the functions' jobs among them. A
    schedule whose every run was set aside left a job a minute, and the only way out was `cancel`, a job at a time. A
    running job is left: only the worker holding it can stop it, so it is still cancelled by itself. `createJobControl`
    offers it too, and tells whoever watches a job of the functions that it was cancelled.

  - **A schedule never stacks jobs set aside.** A schedule already waited on a run stopped at a limit of its code's
    (memory, CPU, calls…); it now waits too on one refused because its plan's allowance for the period is spent (`quota`)
    — asking again by itself an hour apart, where it was a job set aside a fire for the rest of the period — and on one
    no worker of the deployment may hold. And when it does fire while the job of its fire before is still set aside (the
    wait is up, or that job failed every attempt), the new fire takes its place: the one before is cancelled
    (`SweepResult.superseded`). A schedule has one job set aside at most, where each used to stay for ever.
    `heldAtLimit` and `HOLDS_SCHEDULE` are `scheduleHold`.

  ## To do when you upgrade
  - A job store of your own (`JobQueue`) needs `cancelWaiting`: one statement that sets the matching `pending` and
    `paused` jobs `cancelled`, as `cancel` does one. The stores of `@plitzi/sdk-actions` (memory, file, SQLite, Mongo,
    MySQL) have it.

- Updated dependencies [fd14ce2]
  - @plitzi/sdk-authoring@0.39.8

## 0.39.7

### Patch Changes

- 081d94e: A schedule waits on a run set aside at a limit, instead of firing into it again every minute; an answer too large
  for a function's memory stops that function, not the runner.

  ## Server actions
  - **A schedule does not fire into a limit again.** A scheduled run stopped at a limit its plan sets — its memory, its
    CPU, its calls — was set aside at once, and the next fire made another: one job set aside a minute. The schedule now
    waits on that one job (`SweepResult.held`), fires again once it is resumed or cancelled, and tries one by itself a
    day later. An allowance spent (`quota`) does not hold it. A job's attempt says the limit it was stopped at
    (`JobAttempt.limit`).

  ## Functions
  - **An answer a function has no room for stops that function, not the runner.** What the platform answers a call with
    — a value of `ctx.kv`, a `ctx.fetch` body — is copied into the function's isolate, and one larger than the memory it
    had left ended the runner's whole process (`ivm::FatalRuntimeError`, exit 133/134), with every other space's run in
    it: a task reading megabytes into a `small` took a runner down again and again. The answer is now handed over by a
    call into the isolate, which stops at its memory like any of its own code: that run ends saying it went over its
    memory (`Went over its 32 MB of memory…`), and the runs beside it go on.

  ## To do when you upgrade
  - A job store of your own (`JobQueue`): `advanceSchedule` takes `held` — when set, leave `lastFireAt` as it is. The
    stores of `@plitzi/sdk-actions` (memory, file, SQLite, Mongo, MySQL) do.

- Updated dependencies [081d94e]
  - @plitzi/sdk-authoring@0.39.7

## 0.39.6

### Patch Changes

- f08383e: `@plitzi/sdk-server` and `@plitzi/sdk-shared` install what they use: no optional peers to add beside them.

  ## Packages
  - `@plitzi/sdk-server` depends on `@plitzi/sdk-actions`, and `@plitzi/sdk-shared` on `@plitzi/nexus`: no longer optional
    peers to install beside them. A page server installs the actions engine and never loads it (an import test holds
    it); every `@plitzi/*` is published at one version, so a project with its own `@plitzi/sdk-actions` holds one copy.

- @plitzi/sdk-authoring@0.39.6

## 0.39.5

### Patch Changes

- 4427674: A server action's call whose answer was lost on the way back runs once, not twice, and authoring says what a page
  weighs on a phone — and what of it a phone cannot hold.

  ## CLI
  - `plitzi space snapshot` prints the snapshot's preview address, to look at it before any domain serves it.
  - `plitzi space targets | deploy <domain> [--follow] [--redeploy] | deploys [domain] | download <deploy>`, and
    `space publish --deploy | --at <moment>`: where each domain's site is — Plitzi, or a copy on GitHub Pages,
    AWS, Cloudflare, Netlify, Vercel, FTP, a zip or a server of your own — a copy deployed again and followed to its end
    (exit 1 when it failed), its deploys, a kept one's site as a zip, a publish with its deploy or set for later.
  - `plitzi space snapshot`, `space publish <domain>`, `space rollback <domain> [--to production@9]` and `space releases
[domain]`: the builder's Snapshot and Publish for a terminal, a CI job or an agent — what each domain
    serves, what a rollback would put back, a domain's history — held on the platform to the same rules, `--json` for a
    tool.

  ## Page server
  - `wildcardSubdomain`'s `find` may answer a sub-domain's `credential`: a password its owner put on the address is asked
    by the basic-auth stage, as on a domain of its own. A space's address on the spaces' domain resolves by its sub-domain
    before any row is read, so a password set on it was never asked — the draft stayed open to everybody.

  - `@plitzi/sdk-server/deploy`: a space's site built and shipped wherever it is served. `buildSpaShell` — an
    `index.html` that names its environment and never a revision, with the SDK and React carried beside it under a folder
    named by their digest (no third-party CDN at run time) — and `buildStaticSite`, every page a page server draws, followed
    link by link, kept as HTML with the files it loads, a route with parameters no page reaches reported by name. Each
    build's fingerprint is said part by part (`fingerprintChanges`: the SDK, the fonts, the key…), and its versions
    (`buildVersions`). Uploaders: `s3Uploader` (AWS, R2 or any storage that speaks S3, signed with SigV4 — no AWS SDK —
    and switched in one step behind CloudFront by a prefix per deploy), `ftpUploader` (FTP and FTPS), `folderUploader`;
    `zipFiles` / `unzipFiles` for a site as one zip.
  - `renderGrant({ served })`: a page that names no revision is answered the one its own domain (`Origin`) is published at.
  - `createCloudAdapters({ domain })`: a server of your own serves the revision its domain is published at, says what it
    is (`x-plitzi-client: sdkServer/<version>`, judged as every client of the platform is), says once when Plitzi is
    newer, and logs the platform's own words when it is refused.
  - `snapshotPreview({ suffix, keyOf, find })` and `previewLabel(name, snapshot, key)` (`@plitzi/sdk-server/spaces`): a
    snapshot served at an address of its own, `<name>--r12-production-<space>-<key>.<suffix>`, its key the deployment's
    secret for that snapshot — a wrong one is the 404 of a space that does not exist. A resolution may say `noindex`:
    every page on it answers `X-Robots-Tag: noindex, nofollow`, and its `/robots.txt` disallows everything.

  ## MCP
  - `plitzi_publish { deploy }` deploys a copy a provider holds when the revision needs one (refused with why otherwise),
    answering the deploy it queued; `plitzi_releases` says where each domain's site is and what it asks.

  - `plitzi_releases`, `plitzi_publish` and `plitzi_rollback`: what each domain serves and its history, a publish and a
    rollback, for the member the agent acts for and held to that member's right to publish; a refusal is answered as
    `{ done: false, reason }`. A host offers them through the `releases` adapter (`@plitzi/sdk-kernel`); the tool listing's
    budget grew to 84.2k for them.

  ## SDK
  - A server action's call is sent with one key from its first try: a connection lost after a worker began the run — the
    request went out, the answer never came back — is kept for later under that same key, so the run it began answers
    for it (or refuses it while it still runs). Kept under a key of its own, it ran a second time. A key the call names
    is still its own.
  - A template that is a literal word alone — `{{ null }}`, `{{ false }}`, `{{ true }}` — is that value: read as a name
    nobody set, it reached a step param or a binding as an empty string, so a `json` setState given `{{ null }}` to empty
    a key failed to parse. Written as text, each reads as a variable holding it does (`false`, `true`, nothing).

  ## Authoring
  - A tab of a `tabContainer` takes `hash`: a link to the page ending in `#domains` opens on that tab, and choosing the
    tab writes it in the address — replaced, so Back leaves the page rather than the tab. A page the server drew opens on
    it before it paints, and hydrates there: no flash of the first tab.
  - `usePrePaint(name, script, enabled?)` (`@plitzi/sdk-shared/hooks`): an element that draws by what only the browser
    knows — the address's hash — asks the page to run its script as soon as it is parsed, before it paints. The server
    render collects what was asked (`SSRRenderResult.prePaint`, once per name) and the page server writes each under the
    page's nonce, whole or streamed; in the browser it asks nothing. A tab with a `hash` is its first user.
  - An attribute an element does not read, on an element that reads none, says so (`It reads no attribute: remove it.`)
    instead of an empty list.

  - `many-elements`, a suggestion: a page that builds more than 1,500 elements as it opens — its own, its layouts' and its
    components' once per instance — says how many and whose, and what a visit downloads for them (and 10,000 of them,
    before compression). What starts hidden with `loadStrategy` `lazy` or `visible` is not counted, and what starts hidden
    until a click (`visible: false`) and is built all the same is named, with the `lazy` that defers it. Generous on
    purpose: a rich page is a choice, said once and quieted with why (`quiet: ['many-elements']`).
  - `heavy-layout`, a suggestion: a layout whose own part of the document passes 250 KB, with how many pages are
    downloaded with it. `heavy-page` now says what 10,000 visits move for the page, too.
  - `desktop-only`, a suggestion: a page, layout or component styled for the desktop alone where a phone breaks — a width
    past 480 px no `max-width` holds, a grid whose fixed columns and gaps are wider than a phone or whose shared columns a
    phone squeezes under 120 px, type past 64 px — that no `mobile` rule sets again, by the class that says it. A layout
    fluid on its own, a row whose one column grows, a dense widget's thin columns, what a `mobile` rule hides or scales
    down whole, a grid a `mobile` rule lays out otherwise (a table's row stacked with `display: flex`), a width inside a
    box that clips or scrolls it sideways (`overflow-x: auto` round a table, `hidden` round a hero's glow), and a space
    written mobile first are never named.

  ## Authoring and the builder say the same
  - Authoring is the one source of what a space is warned of: the checks it made of a spec alone are now read off the
    documents, so `validateSpace` — and with it the builder's Space Issues and the MCP — says them too.
    `tablet-rule-skips-mobile` (which no longer names a grid's own properties on a phone that is not a grid there),
    `unknown-variant` (an element's own variant and one an `activeWhen` sets, with the plugin's or the hosted component's
    hint) and `transient-`, `kept-`, `painted-` and `browser-state-without-keep-state` were said by `authorSpace` alone.
  - `AUTHORING_ONLY_CODES`: the few codes only `authorSpace` can say, each with why in its row of
    `authoring-errors.md` (`plugin-attribute-reserved` reads the plugin's own declaration, `not-found-page` that the
    page was added, `class-overrides-class` the shorthand a rule was written with). Every other code is said the same by both — a consumer holds itself to it
    by comparing the two with these left out.
  - `pluginTypesOf(types)` (`@plitzi/sdk-authoring`): a space's installed plugins as the element types the linter reads,
    in both their spellings — what `authorSpace` passes, for a host that lints a stored space.
  - `pluginStylesheets(plugins)` (`@plitzi/sdk-mcp/server`): the stylesheets a space's installed plugins publish, cached,
    so a token only a plugin's CSS reads is not said unused (`unused-token`).
  - A suggestion is quieted on the one element every element it is about sits in, too: copies side by side said alike on
    purpose once, on their row (`quiet: ['repeated-shape']` on a plan picker's options), not on each copy. A quiet written
    there was read by nothing before.

  ## Builder
  - **Publish, for somebody who has never done it.** It opens on where the site is, in one list: the space's own address
    (always the latest saved edits, nothing to publish — who may see it beside it), then the domains, each saying what it
    shows now, and "Connect a domain you own". For the chosen one, in the order anybody decides it: the **environment**
    (Draft — every save — or one whose versions it shows, each said for what it is for), the **version** (**Latest**,
    which it follows, or **a specific version** from the environment's list, with its preview), and for Latest whether
    to **keep the editor's changes as a new version first**. Who may see it is beside it, and one block says what the
    domain will show instead of what and what visitors will see change. The actions stay at the bottom while the content
    scrolls. The history lists every version kept, in one list, each to preview or publish. Versions are said as `v4` /
    `version 4`, never `production r4`. Publish opens the sheet on every plan — it sent a free space to the plans
    although its site was already live.
  - **A publish with no revision follows the environment's latest** (the API, `plitzi space publish`, `plitzi_publish`):
    each version kept there afterwards shows on the domain. It kept the revision the domain was pinned to before, so
    "the latest" meant whatever was pinned — publish with a revision to stay on one.
  - **A credential starts with what it signs in to.** A new one is chosen from cards — APIs and content, storage, deploys,
    email, site access — each saying what it is for; then that provider's own fields, named as the provider names them,
    with where it issues one and with what permissions beside them, and a link to that page. A secret is typed unseen and
    can be shown to check a paste; a value of the wrong shape (an R2 key that is not 32 hexadecimal characters, a signed
    token pasted as a key) is said at its field, by the same rule the platform refuses a save with. An API's or a CMS's
    credential is a list of named values instead of JSON. The list labels every kind, deploy credentials too, and a
    domain's password is called a **Site password**. The kinds are one list in `@plitzi/sdk-shared/credentials`.
  - **Snapshot is called Save version in the builder** — the header's button, its dialog ("Save a version", "Save and
    publish…"), the draft's panel and status ("no versions yet"), the plan's pruning notice — as Framer and Figma say it:
    a person keeps versions. The API, the CLI and the MCP keep the word snapshot. Every view of the publish sheet keeps its
    actions at the bottom.
  - **A Site password is a user and a password, and one that cannot be checked keeps the site closed.** Its "A token"
    type was checked by nothing, and the kernel let every visitor through a domain behind one; it is gone (with the
    conditional fields only it used), and `basicAuthMiddleware` asks for any Site password without both values instead of
    passing. A version's preview address asks for the Site passwords its space's addresses ask — any one opens it, and
    with none it is open as the site is — as Vercel's and Netlify's previews are behind the site's protection.
  - `PluginManager` is exported as a class from `@plitzi/sdk-server/ssr` (it was its type alone): `buildBody` and a
    preview are handed one, and whoever builds a page itself makes theirs — `new PluginManager({})` loads none.
  - **`SSRSpaceDeployment.credentials` replaces `credential`** (`@plitzi/sdk-kernel`, `@plitzi/sdk-server`): a list of
    Site passwords, any one of which opens the host. A `getSpaceDeployment` adapter of your own returns
    `credentials: [credential]` instead of `credential`; `verifiedDomain`'s and `wildcardSubdomain`'s `find` still return
    a row's one `credential`, and `snapshotPreview`'s `find` returns `credentials`. The resolution cache is keyed
    `space:resolution:v2:` so no entry of the old shape is read.

  - The draft's status and **Snapshot** are one control, as **Publish** and its menu are; the account group's parts sit
    evenly inside it (3 px all round), so a hovered one no longer leans to a side. **Domains and targets** opens the
    console on the space's Domains tab.

  - **Where a domain's site is, and its deploys**. The publish sheet lists every domain as a target —
    Plitzi, or a copy on a provider as a single-page app, prerendered or a server of your own — with what it serves and what
    it asks (a deploy that failed, newer versions out, a plan that dropped it). It says what a publish will do before it
    does — whether the copy needs a deploy and why, what runs on Plitzi — and its button becomes the deploy too; pressed, it
    follows the deploy's steps and log, and a deploy can be stopped. A target's settings choose its mode and provider from
    the platform's list, sign in with a credential of the space (GitHub, Cloudflare, Netlify, Vercel, FTP, now kinds of
    the credential form) or a bucket of its CDN, protect it — only whoever manages the space moves it — and make its deploy
    hook. A publish can be set for later, in your own time.
  - **The draft has a panel of its own.** Its chip opens what it is against the last snapshot and what changed, where it is
    live as it is saved and what the targets ask, with Snapshot as its next step — no longer a second way into Publish,
    which is a split button whose menu rolls each domain back, opens the history, and the console's domains.
  - **A snapshot's preview**: each version in the publish sheet's history has **Preview** beside it — the snapshot
    at an address of its own, as a visitor would see it, before any domain serves it. Only whoever has the link opens it,
    and it is never indexed.
  - **Releases and rollback**. Every publish and rollback of a domain is recorded — what it serves from
    then on, what it served before, who — and the publish sheet lists a domain's history, with **Serve this again** on
    each release and **Roll back to rN** at its foot and beside the outcome: a rollback asks first, naming what it puts
    back and what it does not undo (feature flags, the space's data), and is never refused by plan.
  - **Snapshot and Publish, redrawn**. The header's end is one release cluster: a chip that says how far
    the draft has moved since the last snapshot ("4 changes since production r12"), **Snapshot**, and **Publish** — its
    one primary; the logo's chevron is a real menu — back to the spaces, **Export**, the theme — and the quota, plan and role read as one group.
    **Make a snapshot** chooses its environment on a segmented control (each with its latest revision; a locked one
    outlined with its plan, never a bright tile), says what changes against that environment's latest, asks what it is
    for, shows only the notices that apply, and offers **Snapshot and publish…**. **Publish** opens beside the page:
    the domains, each with what it serves now; the environment and the revision, each snapshot with its words, who
    made it and where it is live; what changes on that domain; then one action, and the outcome in the sheet itself.
    Cancel no longer weighs what the action does.
  - The page tree marks what a visitor may not open: a lock beside a page only for signed-in visitors or for some
    permissions, saying which (and when it answers everyone else with a 404), and beside a folder all of whose pages are —
    fainter, with how many, when only some are. Read by the rule the server withholds pages with (`protectedAccessOf`,
    `@plitzi/sdk-shared/schema`), so the lock and what a visitor is sent never disagree.
  - A page's settings are four sections — **Page** open, **Access**, **Scroll** and **Search & sharing** closed, each
    header saying what it holds (`Signed-in visitors · 404 to others`, `Locked`, the SEO title), a restricted page's in
    the accent — where they were one column of every field with a notice under each, longer than the panel. Every field
    is where it was, one click away; each section's notices are one line about the state it is in, and the search and
    share previews sit in a section of their own. The sections are `SettingsSection`, for other elements' settings too.
  - The 404 page is said and set in the builder: the Pages tree marks the page of every address no other page answers
    (`slug: '*'`) with an icon of its own, as the home page has — of the space, or of its folder, said in its title —,
    and the page menu's **Use as 404 page** makes another page it, giving the old one a slug of its name back (both said before and after). One per place — the space,
    or one folder: typing `*` in a page's slug, moving a 404 page into a folder, or dragging it there in the sitemap where
    one already is, is refused, saying which page it is and how to swap them. Its settings say what it is, on the Page
    section's header too.

  - **Space check** (the issues button's list) reads in tabs — Errors, Warnings, Suggestions, each counted — and, in each,
    a line per code, folded, with how many and what they save: the fix is said once per code, a long message is cut to
    three lines until asked for, and its code is set apart. Only the list scrolls; the tabs and _Fix automatically_ stay.
    The modal is wider on a desktop.
  - The **Components** area: a component unfolds to a preview of it — drawn as its first instance shows it, fitted to its
    size — and every place it is used, by page, each a link to the instance (a page of many folds them; the **Usages**
    panel's pages fold too). The one open in the canvas is marked **Editing**.
  - A component edited on its own is drawn as one of its instances shows it: that instance's props over the defaults,
    on the ground it sits on (the nearest background and text colour around it, the page's layout's included). **Shown
    as** in the banner picks the instance. A component made for a dark band no longer opens on a blank white canvas.
  - The **Style Manager**: a search and **New** on one line; **All**, **Classes**, **Elements** and **Unused** with their
    counts; the element types' defaults and the classes in sections; a row per selector — its kind, its name, how many
    elements wear it or that none does —, its box shown while several are checked; **Select all** among the unused to
    delete them at once. The selector picked is named over the inspector with what it dresses and the breakpoint edited.
    A long list is grouped by the prefix its classes share (`adm-…`, `lp-…`, the rest under **Other**), each folded until
    opened, and drawn by what is in view: 1,900 selectors list, pick and check at once.
  - The space's issues are asked for once the save queue has stayed drained a moment (1.5 s), not after every save of an
    edit, and the server reads a big space's in half the time (`authorSpace`, `validateSpace` and `suggestSpace` too:
    the website's checks went from 720 ms to 350).
  - An element's **classes** are a field: the type's defaults first, the classes after, **Add class…** always there,
    the Style Manager at its end. Focused, it lists the space's classes — **Create class** first for a new name — and the
    arrow keys move through them, Enter adding the one marked.

  - The builder's colours are one system, in both schemes: every panel, window, modal, menu and field is painted with
    plitzi-ui's semantic tokens — the backdrop, the panels, what is raised, what floats above them, the fields, two
    lines and three levels of text, each readable (4.5:1 or more) on every ground. The dark scheme's panels, floating
    windows and modals were one colour, so nothing read as above anything; the light scheme's lists took their text
    colour from the page the builder was mounted in. Needs `@plitzi/plitzi-ui` with the `ui-*` tokens.

  - The views that take the canvas' place — Server, Settings — use a wide screen: past 1,536 px the page is 1,280 wide,
    and each section's name stands in a column of its own beside what it holds, as a settings page reads.
  - Assets' folders are rows of the panel, as Pages' are — no card each, their count in words' colour, an empty one
    marked in amber, the one a file is dragged over in the accent.

  - The **State Manager** is the page's context, where it was a JSON box: **State** lists every key the space reads or
    writes — set or not yet — each edited as what it is (a toggle, a number, words, JSON), with how the settings keep it
    (kept, painted, browser, not kept) and the elements that read and write it, each a link; the keys the page holds
    that nothing names apart; the changes as the canvas runs, newest first; the whole as JSON still. **Visitor** shows
    the page to your session, a guest or one of the space's test accounts, and what the page reads of its visitor.
    **Address** is the URL the page is tried on. **Computed** lists the space's computed values and what each gives
    now. A case is saved by name — the state, the visitor and the address — and applied again in one choice; kept in
    the browser, never in the space.
  - The **Usages** panel read only a bare token's sources: `{{ state.open ? 'a' : 'b' }}` read nothing. It reads every
    template's.

  ## Authoring and the 404 page
  - `not-found-twice`, refused: two pages answering every address nothing else does (`slug: '*'`) in the same place — the
    space, or one folder —, which left the router to pick one. A folder's answers its own addresses, the space's the rest.
    `@plitzi/sdk-shared/navigation` says which page is a place's 404 (`notFoundPageIn`, `isNotFoundPage`) and a free slug
    for one that stops being it (`freeSlugFor`).

- Updated dependencies [4427674]
  - @plitzi/sdk-authoring@0.39.5

## 0.39.4

### Patch Changes

- 176d9f8: An authored request connects to the address its name was judged to, and the advised dependencies are moved off.

  ## Kernel
  - `GET /_stats/metrics` answers a process's stats as Prometheus metrics, behind the same stats secret as `/_stats`:
    its work over the last minute, quarter and hour (`plitzi_process_runs`, `_run_failures`, `_run_limits`,
    `_refusals`, `_run_p95_seconds`, by `window`), its slots, CPU, memory and event-loop lag, and its health — labelled
    by `pool` and `process` (not `instance`, which a scraper keeps for the address). Every server built on the kernel
    answers it, the functions runner too. `stats.gauges` adds a deployment's own figures after them, read when a scraper
    asks; one that rejects or names what Prometheus refuses is said in the log and as `plitzi_stats_gauges_failed`, and
    the process's figures are answered all the same.
  - `fetchOutbound` closes DNS rebinding: every hop's socket connects to the addresses the guard judged the name to, and
    never resolves it again — a name whose DNS answered a public address to the guard and a private one a moment later
    reached the private one. A name the guard could not resolve is not found when the socket opens, rather than resolved
    then. The deployment's own origins (`privateOrigins`) are reached as before. `undici` is still loaded only when the
    first guarded request is sent.
  - A server stopping (`watchConnections().drain`) no longer throws on an upgrade it refused: a socket answered `401`
    with `socket.end` and held open by its client was told "going away" after its end — a `write after end` nobody
    listened to, an uncaught exception in the middle of the shutdown — and held the shutdown for the whole grace. It is
    closed once its refusal is out. The functions runner and every server that refuses an upgrade without the secret met
    it.

  ## Tracing
  - One trace for a run, across every process it crosses (`@plitzi/sdk-kernel/trace`): a request takes its caller's W3C
    `traceparent` — or starts a trace — and answers with its own span of it; every log event carries `traceId` and
    every line ends `trace=…`; the worker opens the runner's socket with it, the runner runs the invocation in it and
    says one line of each (`debug` when it answered, `warn` when it broke); a run's record names it (`traceId`). No
    vendor and no exporter: a deployment that wants spans reads them off the log events.

  ## Runtime
  - A runtime's functions answer as the protocol says every runner does (`createRuntimeRunner`): a task that throws ends
    as `error` with its words, where it rejected with the bare error; aborted, an invocation ends whatever its code
    waits on, where it waited on; and what it spent is said before it settles (its time and calls — a runtime is paid
    by its size, so no CPU of its own). One contract holds the sandbox, the runner service and a runtime to it
    (`runnerContract.ts` in `@plitzi/sdk-actions`'s tests).
  - The functions runner's own tests are in `@plitzi/sdk-runtime`: its limits, its threads, what the code finds in an
    isolate, what the runner keeps, the guest's `fetch` and `crypto`, the driver, the service's admission, queue and stop
    — and a suite of what a guest tries against the sandbox (constructors, ctx's methods, module loading, the network,
    CPU, memory, timers, calls, a second invocation, the top level). A limit broken in the runner fails this package's
    suite, with no engine built.

  ## Server
  - `paintedDefaults`: what a painted key (`settings.paintedState`) starts as for a signed-in visitor whose cookie holds
    none of it — the first visit after signing in, or after another account signed in on the browser, whose values are
    never drawn for this one. The page is drawn with it, its server providers ask with it and the browser starts from
    it; asked once a request, for an account the request proved and the keys it lacks, never for a guest. A dashboard
    knows its workspace on the first visit instead of learning it once the browser runs.
  - A page's document of the space in parts names its page (`/_plitzi/space/<hash>.json?page=<id>`): a process that did
    not draw the page — another replica, one restarted — answered the whole space instead, and a visitor whose page and
    document reached two processes downloaded every page.
  - The account mails — the address to confirm, a reset, a new address, a code — go out without the answer waiting for
    them: a failed send was already reported and never failed the change, so waiting only added the provider's round trip
    to every sign-up, and made a reset answer slower for an address with an account than for one without, which told a
    stranger which addresses have one.
  - A page is sent the space in parts: its document (`/_plitzi/space/<hash>.json`) is a shell — the definition, settings,
    variables and every page and layout element itself — with that page's own elements and its layouts'; `schema.parts`
    names the rest, a part per page and per layout at `/_plitzi/space/part/<name>.json`, named by its content and kept for
    good. The website's `/terms` was sent 130 KB of the space, compressed; it is sent 24 KB. A part is answered from the
    space as the visitor may be sent it: a page they may not see has none, and a layout only such pages use is named
    `''`, the server's to draw. Whole, as before, for a draft, a page named by a token, a `templateFn`, a URL that is no
    page, a space with one page, and `settings.wholeDocument`. The SDK alone, the builder, the MCP and a static deploy
    read the whole document as they did.
  - A page's head reads `navigation.origin` on the server too: its JSON-LD, title, description and picture are templates
    over the page's context, which had the route and query but not the origin — a JSON-LD `url` of
    `{{ navigation.origin }}/` arrived as `/`, which no search engine takes as an address. It is the request's origin,
    as the browser's `navigation.origin` says it. `SSRTemplateProps` declares the `structuredData` the template writes.
  - A page's writes to the deployment's own APIs echo the CSRF token they ask for. Given `rsc.visitorCredentials.csrfPath`
    (where each API hands one out, `'/auth/csrf'`), the pages of the spaces trusted with their visitors' sessions are
    told those APIs and the cookie each keeps the token in (`<meta name="plitzi-csrf">`), and every write they send there
    with the session — a `webHook` step, a provider's request or write, the builder's calls — carries `x-csrf-token`
    (`csrfFetch`, `@plitzi/sdk-shared/csrf`); refused for the token (it ran out at twelve hours, the session changed),
    the page asks for a new one and sends the write once more. Nothing else is sent the token. The kernel exports
    `csrfCookieName(hostname, cookie)`.
  - A page fetches the icons its space names, not the whole font: the head declares them as faces of their own after Font
    Awesome's (`/_plitzi/icons/<hash>-<face>.woff2`, with their `unicode-range`), cut from the font on the first request
    for them and kept for good. Plitzi's website names 110 glyphs: 9 KB, where the solid face is 119 KB. An icon named
    only by data read at run time is drawn from the whole font, declared before them, as it was. A deployment that
    bundles the server keeps `subset-font` out of the bundle (it reads its WebAssembly beside itself).
  - Realtime over Server-Sent Events works behind a balancer with no affinity. A page publishes with `POST /_realtime`
    and its stream's token, which only the replica holding the stream knew: one that reached another replica was
    answered `401 not_connected`. It is relayed over the shared `pubsub` to the replica holding the stream and answered
    as that one answers its own — its rate and presence there; with no replica answering, `401` as before.
  - The sign-in throttle's counts are a store a deployment chooses: `createRateLimit({ counts })` holds the policy (the
    account from an address, the address over accounts, the account's ceiling, what a success gives back), and its
    counts are this process's memory (`memoryThrottleCounts`, the default) or a Redis the replicas share
    (`redisThrottleCounts(redis, { prefix })`) — each attempt one Lua script over its counts, so a burst sent at once
    cannot read an empty window together. **Rename:** `createMemoryRateLimit()` is `createRateLimit()`.
  - Signing in is throttled by the address as well as the account: ten failures from one address refuse that address on
    that account, not its owner signing in from theirs; one address is slowed past 30 failures over any accounts (a
    password sprayed over usernames); and an account holds a ceiling of 100 from anywhere, so an `X-Forwarded-For` the
    client spells cannot buy unlimited tries. The address is what a session's device records (`req.ip`, then
    `X-Forwarded-For` and the headers an edge sets); with none, the account alone, as before.
  - A page renders in the CPU it took before the server was split (1.53–1.78 ms a page in the render bench, from
    1.86–2.15): the SDK's folder is found once a process, not on every render.

  ## SDK
  - A plugin a host hands over in its own code (`localCustomComponents`, a `<PlitziSdk.Plugin>`) is drawn with its
    stylesheets: they were read off the registry's box instead of its contents, and every such plugin rendered without
    its CSS — in the SDK and in the builder. `getLocalCustomStyle` (`@plitzi/sdk-plugins`) reads them, beside `getStyle`,
    which reads a registered component's assets too now (a function, which a path reader did not walk).
  - A page whose sessions the page server holds (`userProvider: 'server'`) keeps the painted state it was drawn with
    when the cookie was another account's: the server proved this account and drew its own values, or its defaults
    (`paintedDefaults`) — which may equal the last account's, a workspace both belong to. Dropped as the other's, a
    dashboard lost its workspace after a change of account. A space that signs in in the browser still drops them.
  - A navigation fetches the parts of the space its page needs before it goes (a link fetches them ahead, idle, once it is
    on screen), and a part that does not come loads the address from the server, said in the dev tools — never a page
    drawn without its elements. A document with no `parts` — the SDK alone — takes none of this path.
  - A link to a page whose address another page shares for another visitor — the signed-in home beside the guest's —
    is followed in the browser: the page withheld from this visitor no longer counts among what it needs, and every
    guest's link to the home loaded it from the server, the whole page again.
  - Signing in or out on a page no longer leaves it showing what its document was sent for the visitor before: a page
    that document withheld — a member's page, after signing in — is loaded from the server for the visitor now
    (`sessionChangedHere` on the auth context says the session changed on this page). Since signed-in pages were
    withheld from the signed out, an in-page sign-in drew "Sign in to see this page" on the page it had just opened.
  - A server-rendered page carries the space's variables alone inline: its custom CSS goes in the stylesheet it links
    (`/_plitzi/style/<hash>.css`) after the compiled rules, as the page drew them, and the browser keeps it with them.
    It was most of every page's HTML — Plitzi's website carried 44.7 KB of it on each, and `/terms` is 89 → 45 KB.
    A page that cannot link its stylesheet (a draft, a space named by a token) carries both as before.
  - The build writes `dist/build.json` with the mode it was made in (`{ "mode": "production" }`): what packs the `dist` —
    a server image — reads it rather than guessing a development build by its size.
  - A selector's colour variable given as one value (`'#05f'`, not `{ light, dark, default }`) is written as that value,
    and a theme value with no `default` writes its schemes alone: both were written `--name:undefined;`, a variable no
    rule could use.
  - A colour with a fractional or percentage alpha — `rgba(0, 0, 0, .5)`, `rgba(0, 0, 0, 50%)` — is a colour to the
    space's variables, written as it is: it was quoted, `--shade:"rgba(0, 0, 0, .5)";`, a string no `color` reads.

  ## CLI
  - The `plitzi-cli` skill's description fits the 1,024 characters the skills format allows (it was 1,221), held by a
    test; `plugins.md` names `plugin add`, not the `add plugin` that no longer exists.
  - Every command starts ~13 % sooner (`plitzi --version` 95 → 82 ms, median of ten): the bundle carried a second copy of
    `@plitzi/sdk-authoring` — its `node` entry and the chunks it shares with the root, 1 MB compiled again on every start
    beside the one loaded from `node_modules`. Only the package's root was marked external; its subpaths are too now.
  - A command of one agent no longer loads the multi-agent harness: `plitzi run`, `plitzi task`, `space overview` and
    `space impact` load it when one of them runs, from a chunk of its own. What a start reads went from 3.9 MB to 1.7 MB
    — `plitzi --version` 95 → 79 ms and `plitzi explain` 92 → 79 ms with the change above; a run's commands start as
    before. No command's output or options changed.
  - Every refusal of a command says its code and the step to take, on a line under the problem — `Next (exists): choose
another name or place…` — from one list the MCP shares (`@plitzi/sdk-shared/refusals`, `docs/en/refusals.md`),
    which `plitzi explain <code>` answers along with a run's refusal codes. A command that could not answer because
    nothing did (`unanswered`) exits 2 wherever it is raised: `page shot` with no server exited 1, as if the page were
    wrong.
  - A CLI out of step with the platform is told: one a minor behind is answered and told once for each version of the
    platform (and `plitzi doctor` says it again, `cli-behind-platform`); one older than the platform takes is refused
    (`outdated`) with the step that upgrades it. The CLI says its version on every request (`x-plitzi-client`).
  - `plitzi verify` on a project nothing serves serves it for its page checks and stops it after, and says so: on a fresh
    `create` it passed every check but the last until `npm start` was run by hand.
  - A new project installs with no advisory: the scaffold moves `minimatch` past its advisory (`overrides` for npm,
    `resolutions` for Yarn, `overrides` in pnpm's `pnpm-workspace.yaml`) — `create` ended on "10 moderate severity
    vulnerabilities", one advisory of eslint's counted ten times. A test holds every `plitzi …` command the skills write
    to one the CLI has.

  ## MCP
  - Every field of every tool says what it is: `plitzi_search`'s `filters`, `plitzi_try_function`'s `params` and `dryRun`
    and `plitzi_activity`'s `limit` said nothing to the agent.
  - `patchSettings` takes `wholeDocument`: every page sent the whole space rather than its own part.
  - A write sent again — a client that timed out and retried, an agent that lost the answer — changes nothing and writes
    nothing: a store a batch left as it was is no longer saved. Every write the MCP sent was saved even when it changed
    nothing, so a retried `plitzi_set_attributes`, `plitzi_apply` or `plitzi_add_page` added a second entry to the space's
    history (two, with a class in it) for an edit nobody made. The answer says `Nothing changed`, as it did.
  - Every error of a refused batch carries a `code` from the list the CLI shares, beside its `path` and `hint`, and a
    tool that cannot act answers with one of the same codes: `UNKNOWN_OPERATION` is `missing`, `REPEATED_BATCH`
    `repeated`, `PREVIEW_UNAVAILABLE` `not-allowed`, a resource's `NOT_FOUND` and `MALFORMED_URI` `missing` and
    `bad-value`, the preview's `NO_DATA` and `INVALID_OPERATIONS` `missing` and `bad-value`.
  - A delete of what the space does not have is refused (`missing`) for every kind: a variable, a class, a global or id
    style, a token and a font answered `Nothing changed` and counted it deleted, so a mistyped name read as done. Hints
    that named no step (`Nothing to delete`, an empty one for an invalid action) name one.
  - An id style is checked as a class is — an unknown CSS property is refused with the nearest one — and a token's name
    must be one `var()` can read: `upsertIdStyle` wrote any property, and `upsertStyleVariable { name: "brand primary" }`
    wrote `--brand primary`.
  - What each answer costs an agent is a table the package exports (`ANSWER_BUDGETS`, `HOST_ANSWERS`): the answers made
    from the space alone are held to it here, and a host holds the ones its adapters make — Plitzi's activity is.
  - A page wears classes of its own: `upsertPage { style: { base: [...] } }` gives its root what a class says (its
    background, its padding), checked as an element's classes are. There was no way to over the MCP. The element tools
    named on a page point at it, and their refusals carry a code like every other tool's.
  - `plitzi_look` takes its picture where it can: the browser presents the space's credential (a host's
    `getRenderCredential`) — the renderer's address names no space, a draft is served only where its space is named,
    and in a cluster every look was the renderer's 404 and answered the HTML instead. And the HTML a look answers is the
    markup, without the hydration payload, scripts and stylesheets, cut at 100 KB saying where: a look at Plitzi's
    pricing page answered 3 MB — 923,000 tokens.
  - `plitzi_apply` takes an element tree written as the authoring skill writes one — `addSpec { pageRef, parentRef,
spec, classes }`, the JSON `container({ … })` returns and the classes it names — checked by authoring itself, so its
    refusals and warnings are the ones a project's `plitzi doctor` gives. An agent writes one vocabulary in a project and
    over the MCP; a name the space already has is refused (`exists`). With `replaces: ref` in place of `parentRef` the
    tree takes that element's place, and it and all under it go — the spec may name their ids again, so an element is
    rewritten in the words it was written in. The MCP's own element operations are unchanged.
  - A look or a preview at a page the space does not have is refused (`missing`, with the nearest page) instead of
    drawing its home: `plitzi_look { pageRef: "dashboard" }` on a space without one answered the home as that page, and a
    thumbnail of a page since removed was the home's.
  - A look opens a page where a link to it goes — its folders' slugs before its own — and takes the values of its route
    parameters (`routeParams: { spaceId: "42" }`, on `plitzi_look` and `plitzi_apply`'s `look`); a parameter not given
    is refused naming it. A page in a folder, or at `:spaceId`, was opened at its bare slug, and every look at it was the
    space's 404 — said as the browser service being down. A page that answers an error now says it is the page. A look
    at a page for signed-in visitors says it is signed out: what it shows is where they are sent.
  - The element tools named on a page or a layout say so — `"home" is a page, not an element on one` — and where to
    edit it, instead of `There is no element "home" — did you mean "home"?`. A ref nobody has is offered the nearest
    element, never a page.

  ## Authoring
  - A page takes `quiet` as an element does: `quiet: ['heavy-page']` on an app's page heavy for how many elements it has,
    not for a shape written again — validated (`quiet-unknown`), kept in the document and read back by `specFromSpace`.
  - A new suggestion, `repeated-expression`: the same long expression — its numbers and words aside — written into many
    bindings, steps or attributes (8 copies, 8 KB in all at least), named with what it weighs and where it starts. What the
    copies share belongs in a computed value worked out once (`null` off the page that reads it), and copies side by side
    in one `list` whose rows carry what differs — how Plitzi's pricing page went from 708 KB to 189.
  - A page whose part of the document passes 250 KB is suggested (`heavy-page`) — every visitor downloads it before the
    page is theirs — naming the three shapes written again most inside it, by what they weigh: the rows to make one
    `list`, the blocks written per state to make one element.
  - A page that draws no `main` — neither it nor its layouts — is suggested (`page-without-main`): the landmark a screen
    reader's "skip to the content" and a browser agent go to. A container or a provider drawn as one counts
    (`subType: 'main'`), in the page, its layout's slot or a component it places; a page of raw HTML or a plugin's element
    is not judged. The page authoring adds for an unknown address draws its content as `main` when it has no layout, and
    the skill's recipes draw theirs.

  ## Builder
  - General settings → **Loading pages**: "Send every page with the first one" (`settings.wholeDocument`), for a space
    whose pages read each other's elements while they run — the builder kept the setting, and nothing let a person set it.
  - A builder that cannot open its space says why and where to go — a session that ended (sign in again), a space out of
    reach (back to your spaces), a platform that does not answer (try again) — where it drew the bare words of the error
    on an empty page.
  - The top bar fits from 1280 px: Snapshot and Publish were past the window's right edge at 1440 (the bar needed 1,564
    px). Under 1,536 px the search and Export are their icons (their names kept as title and accessible name), the
    element count its figure, the canvas's width reading left out; the actions never shrink, and where the window is still
    too narrow the left side scrolls inside itself. Nothing is taken out of the bar (`e2e/tests/builder/bar.spec.ts`).
  - A builder left open across a release says so: a toast once when the platform is newer, and a **Reload** screen
    when it is older than the platform takes — where its requests would have failed one by one. It says its version as
    `x-plitzi-client` on every call — GraphQL and the API's own — in place of the `sdk-version` header nothing read.
  - Deleting a class in the Style Manager takes it out of every element that wears it and keeps the element's other
    classes: an element on `card primary` kept `primary` when `primary` was deleted — a class the space no longer had —
    and only an element on `primary` alone lost it.
  - A click on the left rail shows its panel, its button pressed; the rail's entries are named buttons
    (`@plitzi/plitzi-ui` 1.6.39).
  - A connector's collapsed header says its response is mapped by hand whichever path holds the mapping: a cleared items
    path hid a total path that was set, and the header said the response was not customized.

  ## Space document
  - A page for signed-in visitors (`accessLevel: 'authenticated'`) is withheld from the signed out — sent empty, its
    redirect kept — as a page for some permissions already was. Only the ones answering as if they did not exist were:
    a visitor of a public page downloaded every page of a dashboard its own visit redirects away from (Plitzi's website:
    151 → 99 KB compressed for a guest).

  ## AI crawlers, by kind
  - `settings.blockAiCrawlers` is the list of the kinds of AI crawler a space keeps out — `training`, `assistants`
    (fetching a page for a person), `search` — each its owner's to decide, in the builder (**Settings → Sharing**), in
    code and through the MCP (`AI_CRAWLERS`, `@plitzi/sdk-shared/schema`). One switch kept them all out.

  ## security.txt
  - A space says its `/.well-known/security.txt` (RFC 9116) in `settings.securityTxt` — the builder's Sharing settings,
    code or the MCP — and the page server answers it as written; a space that says nothing answers 404 there.

  ## llms.txt
  - A space answers `/llms.txt` (llmstxt.org), the index an assistant reads: its name, the home page's description, and
    a link to each page the sitemap lists with its SEO title and description. `settings.llmsTxt` — the builder's
    Sharing settings, code or the MCP — is the space's own instead; a space that keeps `assistants` out
    (`blockAiCrawlers`) answers 404 there. `sitemapPages` (`@plitzi/sdk-shared/navigation`) is the sitemap's pages with
    their ids, which both read.

  ## Elements
  - A link on screen fetches what following it will need ahead (`navigation.prefetch`), when the browser is idle: with a
    space sent in parts, its page's part. One observer for all the page's links.
  - A chart's line key is a pill, its ends rounded, rather than a 1 px corner of its own.
  - A link to a section of the page it is on — `href: '#main-content'`, a skip link's — goes to that section, followed by
    the browser: in page mode it was read as a page of that name and led to the home (`/#main-content`), from every page.
  - A form control's `autoComplete` takes what the field holds — `username`, `current-password`, `new-password`,
    `one-time-code`, `email`… (`AUTOFILL_FIELDS`) — beside `true` and `false`. A password field said `off` on every space,
    so no password manager filled a sign-in or offered to save a new password: left on `true` it is now the account's
    `current-password`. Nothing is filled in the builder's canvas.
  - sdk-authoring takes those tokens: an attribute whose default is a flag and that declares named values is either, and
    its refusal says both. Before, `formControl({ autoComplete: 'current-password' })` was refused as text where a boolean
    was read. The type is `AutofillField`, from `@plitzi/sdk-elements/elements/form/FormControl`.
  - A link that carries a click flow is still followed: the flow's trigger cancelled the browser's default, so a link to
    another site with a flow on it went nowhere. A link with an `href` settles its own click; one that leads nowhere
    (`#`, empty) is cancelled as before.
  - A Markdown table's body cells carry their column's heading as `data-label`, so a space's style can lay a row out as
    label and value where its columns do not fit (`td::before { content: attr(data-label) }`); nothing changes until a
    style reads it.

  ## Dependencies
  - `body-parser` 2.4, `qs` 6.17, `fast-uri` 3.1.9, `ip-address` 10.7.6, `zod` 4.6.7 and `launch-editor` 2.14.2 in the
    tree: no high or critical advisory is left, and CI's `audit` job holds it there.

  ## Clients and versions
  - The platform judges the CLI and the builder by the version they say (`@plitzi/sdk-shared/clients`: `judgeClient`,
    `CLIENT_HEADER`, `CURRENT_HEADER`): `426 outdated` below the oldest a surface takes, `x-plitzi-current` on an answer
    to one behind. A deployment names each floor; Plitzi's default is the minor before its own
    (`CLIENT_OLDEST_CLI`, `CLIENT_OLDEST_BUILDER`).

  ## To do when you upgrade
  - A client that read the MCP's error names reads the codes of `@plitzi/sdk-shared/refusals` (above); a host that builds
    a `ValidationError` or a `PreviewResult` gives it a `code` (`RefusalCode`). The CLI's `fail(problem)` is
    `fail(code, problem, next?)`.

  - `createMemoryRateLimit()` → `createRateLimit()`. A deployment of several replicas passes
    `api.rateLimit: createRateLimit({ counts: redisThrottleCounts(redis, { prefix: '{auth-throttle}:' }) })`.

  - A space that said `blockAiCrawlers: true` says which kinds now — `['training']` for what it kept out before —
    and `false` is left out. A `true` keeps nobody out any more.

  - A caller of `fetchOutbound` whose `base` builds its own request hands `init` on to Node's `fetch` as it got it: the
    `dispatcher` in it is what connects each hop to what was judged.

- Updated dependencies [35415a1]
  - @plitzi/sdk-authoring@0.39.4

## 0.39.3

### Patch Changes

- bcb18d8: A space's credentials stored under a key pair the deployment no longer holds are re-minted where they are read.

  ## Kernel
  - `needsRotation` is true for a JWT that none of this deployment's keys checks — another `kid`, or the shared secret
    that came before the pair — as it was for an expired, pre-registered-claims or foreign-issuer one. After a deployment
    changed its key pair, every stored public credential read as `malformed` and was never re-minted: the space token
    endpoint (`createSpaceTokenApi().read`) now rotates it in place. A value that is not a JWT at all is still not
    re-minted.

  ## To do when you upgrade
  - Nothing to change. A host that reads a space's public credential off its own store for its own use (a thumbnail, an
    analytics key, a publish) reads it through `createSpaceTokenApi().read` to get one that verifies.

- @plitzi/sdk-authoring@0.39.3

## 0.39.2

### Patch Changes

- fad1264: Pages served faster and kept in step across replicas: the render cache keeps pages compressed and bounded by bytes,
  renders a page once however many ask for it, serves it while it is rendered again, and — given a bus and a store —
  shares pages and invalidations between every replica of a deployment. A component instance no longer copies the whole
  space while it hydrates.

  ## To do when you upgrade
  - **Several replicas of a page server** give it `cache: { bus, store }` — `createRedisPubSub` for the bus,
    `createRedisPageStore` for the store — or each serves what a write made untrue until its copy expires; the server
    says at boot which it has. A process that writes spaces without serving them says the invalidation with
    `createCacheInvalidator({ bus, store })`.
  - **A custom template** (`templateFn`) or code reading the page's runtime `<style>` for the space's rules: they are in
    the linked `/_plitzi/style/<hash>.css` now (`style.cacheHref`).
  - **`templatePaths`** answers a `readonly string[]` and **`pageElementTypes`** a `ReadonlySet`: they are shared now;
    copy one before changing it.
  - **`X-Cache`** answers `STALE` too: a page served past its TTL while it is rendered again.
  - **A `runtime: 'server'` provider with `credentials: 'include'`** is no longer refused by authoring: it is asked with
    the visitor's cookies where the server names that API (`rsc.visitorCredentials`), and is the provider's error, naming
    the setting, anywhere else. `ServerQuery`'s `url` kind carries `asVisitor`.
  - **`ServerTemplateData`** carries `paintedKeys` and `state`, and `serverQueryProblem` takes the painted keys: a resolver
    that builds one passes both (`requestPaintedState`).
  - **`usePlitzi().settings`** no longer carries `isHydrating` nor `theme`: read `useRenderSettings().isHydrating` and
    `useTheme().resolvedTheme`. Every element reads that context, so a value that changed there drew every element again.
  - **The plugins' stylesheets** are in a context of their own: `use(PluginAssetsContext).assets`, not
    `use(PluginsContext).assets`.
  - **A page's Google families** are asked of the page server's own origin (`/_plitzi/fonts/google/…`): a proxy or CDN in
    front of it passes that path through as it does `/_plitzi/style/`. `fonts: { google: false }` links Google itself.
    `fontsToHead` takes the mirror's address as a third argument, and `googleCss2Url` a base.
  - **A link's analytics parameters** (`utm_*`, `fbclid`, `gclid`…) are no longer seen by a published page's server
    render, and a page is kept without them; the browser still reads them. `cache.ignoredQueryParams: []` keeps the old
    behaviour.

  - **A deployment's own `getUser`** (`SSRAdapters`, `RequestIdentity`) is handed the response as a second argument: one
    that finds the request's session cookie over for good clears it there (`createSessionCookies(...).clear`), its hint
    with it, as `createAuth`'s does now.

  - **`SSRActionJobsConfig` is `ActionJobsConfig`**, one type for both entries (`@plitzi/sdk-actions/types` and the root):
    rename the import.
  - **A MySQL job queue** made before this release needs two columns:
    `ALTER TABLE action_jobs ADD holder_memory_mb INT NULL, ADD needs_memory_mb INT NULL, ADD near_memory_limit
TINYINT(1) NOT NULL DEFAULT 0` (with its `tablePrefix`); the tables made from now on have them. A store of its own
    implementing `JobQueue` keeps the new `claim` and `heartbeat` rules (`memory`, `nearMemoryLimit`, below), answers
    `needingMemory` from `summarize`, and answers `countDue`.

  - **`@plitzi/sdk-kernel`** is new: what every server process is built on. `@plitzi/sdk-server/kernel` is gone, and
    the page server no longer re-exports it — import from the kernel's entries: `closeOnSignals`, `unusedPort`,
    `parseRequest`, `createHttpServer`, `makeHandler`, the stages' types and health from `@plitzi/sdk-kernel/http`;
    `serverLog` and `consoleLogger` from `./log`; `createTokens` and `generateTokenKeys` from `./tokens`; the session
    cookies, CSRF, `createIdentity`, the RBAC checks and the scopes from `./identity`; `esbuildBuild` from `./build`;
    `assertOutboundAllowed` from `./outbound`. `@plitzi/sdk-server/auth` keeps signing in (`createAuth`, the flows).
  - **`@plitzi/sdk-runtime`** is new: the contract a space's own code is written against, and what runs it. A space's
    functions import `defineFunctions`, `ActionRefusal` and the `ctx` types from `@plitzi/sdk-runtime`, and a runtime
    `defineRuntime` — the build refuses `@plitzi/sdk-server/functions`, naming the new one, and `plitzi upgrade` rewrites
    a project's imports and adds the package. The runner and its isolates are `@plitzi/sdk-runtime/runner`'s
    (`startFunctionsRunnerService`, `createIsolateRunner`), the runtime's host `./host`'s; `createLocalFunctions` is
    handed its runner (`{ runner: createIsolateRunner({ concurrency: 1 }) }`). A runner installs `isolated-vm` alone: the
    web APIs' prelude ships built, so core-js is no longer needed. `reachOwnServer` and `reachSpaceInside` are
    `@plitzi/sdk-kernel/outbound`'s; `endpointFor`, `endpointProblem` and `RUNTIME_DESCRIBE_PATH`
    `@plitzi/sdk-shared/functions`'.
  - **`@plitzi/sdk-actions`** is new: the actions engine and its worker. `createServer` serves pages and refuses
    `action`, `functions`, `connectors` and `realtime`: one process serving both is `createPlatform`
    (`@plitzi/sdk-server/platform`), and a worker of its own `createWorker` (`@plitzi/sdk-actions/worker`), with
    `identity: auth.ssrIdentityAdapters`. `@plitzi/sdk-server`'s `./actions`, `./functions`, `./functions-runner`,
    `./runtime`, `./mysql`, `./mongo` and `./sqlite` are gone: the engine's are `@plitzi/sdk-actions` and its entries, the
    account store is `@plitzi/sdk-kernel/mysql`, and the pub/sub adapters `@plitzi/sdk-kernel/pubsub`. `plitzi upgrade`
    rewrites a project's imports and its server file (`movedExports`, `platformServer`).
  - **A worker may serve the actions on an origin of its own.** `action.origin` (`https://actions.example.com`) tells the
    pages where to call, and `action.pageOrigins` tells the worker which pages do: it answers them with CORS and
    credentials, takes them as its own in the cross-site check, and refuses to start with the first and not the second.
    The page's action calls and a provider's writes now send the visitor's cookies (`credentials: 'include'`), which on
    the page's own origin is what they did; a provider's writes go where the server says (`actions.endpoint`) instead of
    a fixed `/_action`, so a custom `action.path` reaches them too. Example: `examples/self-hosting/11-actions-on-a-worker`.
  - **A page server may run no action at all.** `engineOnWorker({ render: { url, secret } })` asks the worker for each
    server element that names an action or a connector (`POST /_render`, behind the worker's `render.secret`, versioned
    `RENDER_PROTOCOL` `1.0`): its data, or its error state, and the runs that fed it.
  - **Every process says how it is doing.** `stats: { secret, pool }` on a page server, a worker or an MCP server answers
    `GET /_stats` behind that secret: its load against its slots, CPU, memory, event-loop lag, its runs' failures and
    refusals by reason over 1, 15 and 60 minutes, its last hour minute by minute (`series`: runs, failures, refusals,
    p95, and its load sampled every ten seconds), and `healthy` or `degraded` with why; a functions runner answers the
    same behind its protocol secret, and a space's runtime under the pool `runtime`. `readPools` (`@plitzi/sdk-kernel/stats`)
    reads every instance at once, a missing one `down` — or one its orchestrator says is (`unreachable`), without asking
    it. An instance has its whole life as a status: `starting`, `healthy`, `degraded`, `restarting`, `stopping`,
    `stopped`, `failed` and `down` — its orchestrator says the phase (`orchestrator.phase`: one stopping is never `down`
    while it drains), and a scaler may stop or restart one (`PoolScaler.stopInstance`, `restartInstance`). Each minute
    of `series` names its slowest runs and failures (`runsOf`) and the actions and functions that took the most of it
    (`names`): a run is recorded with what it was (`RunLabel`: space, kind, name). A scaler may hold what a pool's
    instances run with for a while (`PoolScaler.resources`: knobs, each instance restarting with them in turn), and the
    remote functions runner asks where to run with the space an invocation is for (`url(spaceId)`), so a deployment can
    give a space its own runners; a worker hands a space's requests to the worker that serves it (`createWorker`'s
    `forward`, once, streamed, a 502 when it does not answer), and takes only the jobs of the spaces it is given
    (`jobs.claims`, every queue's `claim({ spaces })`) — from a pool source (`createLocalPoolSource`, or a deployment's own). A run record carries `reason` when a
    ceiling ended it.
  - **A deployment decides which spaces may have scheduled runs**: `jobs.admitSchedules(spaceId)` answers why not, or
    nothing. A refused space's schedules are taken out of the queue — none is swept, the reason said once — and come back
    when it answers nothing again. Absent, every space may, as before.
  - **The badge leads where the deployment says.** `SSRMeterDecision.badge` (and `render.badge`) is `BadgeLinks` —
    `{ madeWith, report }` — instead of `true`: a site served by a test tier reports to that tier, not to plitzi.com. A
    metering adapter that answered `badge: true` answers the two addresses.
  - **`@plitzi/sdk-server/spaces` and `@plitzi/sdk-server/cache`**: which space a request is for (`createSpaceAdapters`,
    the resolvers, `createMemoryCache`) and the pages replicas share (`createRedisPageStore`, `createCacheInvalidator`),
    apart from the renderer. A process that serves no pages — a worker — imports them rather than the package's root,
    and loads nothing of React or the SDK (measured: 36 MB less at rest). The helpers and adapters are a chunk of their
    own, never the renderer's.
  - **Every job queue sums itself up** (`JobQueue.summarize({ spaces })` → `JobQueueSummary`): its jobs by status, what
    waits by what it is (kept calls, schedules, later, function jobs), the oldest wait and the spaces waiting most with
    what their last job said — in the in-process, file, SQLite, Mongo and MySQL queues alike. A queue of a deployment's
    own adds it. `KEPT_CALLS_PER_SPACE` and `KEPT_CALL_MS` are exported.
  - **The functions runner and a space runtime report a version** (`startFunctionsRunnerService({ version })`,
    `startSpaceRuntime({ version })`), as page servers and workers do: a rolling deploy reads the same on every pool.
  - **A call nothing can run is kept, not lost.** A runner that cannot be reached is tried again (0.5, 1, 2 s) and then
    said away for 15 s (`FunctionRunner.reachable`, reason `unreachable`); a call whose action runs the space's code is
    then kept in the job queue as its caller's (`ActionJobTarget.user`, `callerId`, `idempotencyKey`, `at`, `origin`,
    `ticket`) and answered `202 queued` — and a page that reaches no worker (network error, 502, 503) hands it to the page
    server, `POST /_plitzi/queued` (`createQueuedCallsStage`, mounted wherever the engine has a queue). The page waits,
    says so (`QueuedNotice`, the run `queued`) and reads it at `GET /_plitzi/queued/<job>` with its ticket. Jobs of the
    space's code wait the same way rather than start (`ActionsModule.codeAway`). `ActionRunRequest.user` and the
    precheck take a `RunUser`.
  - **A runtime size says how many the space bought and its price.** `SpaceRuntimeSizeOption` gives `bought` (each runs
    one environment; `null` where it is not bounded) and `displayAmount` (euro cents a month) in place of `included`, and
    the builder's size picker says a size bought none of with its price.
  - **CPU and memory are said as the clouds say them.** `@plitzi/sdk-shared/helpers` holds one scale of each —
    `VCPU_STEPS` (0.125 to 4 vCPU, in millicores) and `MEMORY_STEPS` (128 MiB to 8 GiB) — and their words: `vcpuWords`,
    `memoryWords`, `sizeWords` (`0.25 vCPU · 512 MiB`), and `millicoresOf`, `mibOf`, `quantityWords` to read Kubernetes'
    quantities (`250m`, `1Gi`). A pool's knob may be a size from a scale (`PoolKnob.options`) and says its value in words
    (`valueLabel`). The builder's runtime sizes read `Small — 0.25 vCPU · 256 MiB`.
  - **Only what broke is a failure.** A run ends one of three ways when it does not simply answer (`RunEnd`, sdk-kernel):
    it failed, it was stopped at a limit — its deadline, its steps or requests, its code's CPU, time, memory, answer or
    platform calls, its account's CPU budget — or its code refused. `StatsRecorder.run(durationMs, end?, label?)` takes
    that end in place of a failure's name; `StatsWindow.limits`, `StatsMinute.limited`, `NamedWork.limited` and
    `SlowRun.limit`/`refused` count the two that are not faults apart, and an instance's error rate — what turns it
    `degraded` — counts failures alone: a space asking for more than its plan gives, or refusing its visitors, no longer
    degrades the runner or the worker that ran it. The engine names the limit where it is thrown
    (`ActionRunRecord.limit`, `ActionRunLimit`; `ActionRunError`'s third argument, `RunLimitReached`, `limitOf`).
  - **A run's record says when its code refused** (`ActionRunRecord.refused`): the error it carries is then the answer
    the space wrote for whoever asked (`refuse(…)`), not a fault — what lets a history or a back-office tell a space
    answering on purpose from one that broke.
  - **Every process keeps its last thousand log lines**, every level, whatever its console says, and answers them at
    `GET /_stats/logs?since&level&limit&q` behind the same secret (`readLogTail`; a deployment's own logger adds its
    lines with `keepLogLine`). So one instance's whole log is read from a back-office without a log shipper.
  - **A deploy cuts nothing.** `shutdown: { announceMs, graceMs }` on a server, a worker and the functions runner: told
    to stop, it serves for `announceMs` with `/health` at 503 and `/_stats` saying `stopping`, then gives what it runs
    `graceMs` (10 s by default, which was fixed) to finish. A stopping runner answers new invocations `busy`, which the
    platform takes to another runner, and waits for those it runs — it used to cut them at once.
  - **A console says what is worth reading.** A probe answered (`/_stats`, `/health`) and a run that worked are `debug`;
    a run of a second or more is a `warn`, marked `SLOW` with its steps (`slowRunMs` on the server's config raises it); a
    refused or failing probe is still said. A worker now holds what it says to its own `logLevel`, as a page server does.
  - **`@plitzi/sdk-shared` no longer depends on plitzi-ui**, and React, React DOM and nexus are optional peers: a server,
    a worker or a runner installs neither, and a page server loads neither nexus, plitzi-ui nor zod at start. A package
    that draws or holds a store declares them itself. What moved, all rewritten by `plitzi upgrade` (`movedExports`):
    `sharedContext`, `EnclosingSpaceContext` and `generateFacade` (named now) to `@plitzi/sdk-shared/react`; a condition's
    types and `evaluateRuleGroup`, `ruleValuesOf` to `@plitzi/sdk-shared/conditions`, the rule evaluator the builder's
    preview, the SDK and the server all read (plitzi-ui keeps its own copy; the workspace's ESLint refuses it); the theme's provider, hooks and store to `./theme/react` and
    the network contexts to `./network/react`; `runtimeStatePersist` to `./store`; `TRUSTED_TYPES_POLICIES` to
    `./helpers`. `evaluateRuleGroup` takes `{ whenMissing }`, what a rule whose field is missing answers.
  - **The server's types left `@plitzi/sdk-shared`**, each to the package that owns it: the request pipeline, the
    adapters, `ServerBaseConfig`, the log's events and OAuth's are `@plitzi/sdk-kernel/types`; the job queue and the
    engine's configuration (`EngineOptions`, `EngineConfig`, `SSRActionConfig`) `@plitzi/sdk-actions/types`; the page
    server's (`SSRServerConfig`, `SSRServer`, `SSRTemplateFn`, `CacheManager`) `@plitzi/sdk-server`. `sdk-shared` keeps
    what the browser reads too (`SSRUser`, `PluginSource`, `SSRRscData`, a job's record) and `ServerFlags`. `plitzi
upgrade` rewrites the imports (`movedExports`).
  - **Credentials are signed with ES256.** `createAuth({ tokens })` and `createTokens` take `keys` — a key pair
    `generateTokenKeys()` makes once, kept as a secret — instead of `secret`, and `createAuth` takes `secret` (32
    characters or more) for its CSRF tokens. A process that only checks credentials is given the public key alone.
    Every session and token signed before is refused: its holders sign in again.
  - **The functions runner and the platform speak protocol `1.1`**, and refuse each other across a major version: deploy
    them together, the runner first. `FUNCTIONS_PROTOCOL` and the `ctx` vocabulary are in `@plitzi/sdk-shared/functions`.
    1.1 adds `busy`: a runner past `memoryShare` (85% of its memory limit) starts no invocation, and the run is
    `over_capacity`, with a retry. `protocolRefusal` takes the names of its sides.
  - **An invocation has 32 MB of memory by default**, from 64: a plan that parses large answers raises it (`limitsFor`).
    A runner keeps 32 MB of compiled bundles (`cacheBytes`), from 64.
  - **A run is held to `maxRunBytes`** (10 MB) across every answer its steps read, beside `maxResponseBytes`, and a server
    short of memory (`concurrency.memoryShare`, 85% of its limit) refuses a new run as `over_capacity`.
  - **`createHttpServer`** answers `{ listen, close, channel }`; its parts no longer take `cache` or `plugins`.

  ## The server (`@plitzi/sdk-server`)
  - **A page can answer whoever it is not for as if it did not exist.** `unauthorizedBehaviour: 'notFound'` (the builder's
    Unauthorized Behaviour → Not found; authoring's `whenRefused: 'notFound'`), with `access` or `accessLevel:
'authenticated'`: the space's 404, and nothing of it sent — not its name nor its path (`withholdPages`), where a
    401/403 told whoever probed the path that something was there. For a back-office.

  - **"Sign in with Plitzi" no longer answers "Unknown client" after the authorization server loses a registration.**
    The page server kept the client id it registered a host under for as long as the process lived, while the
    authorization server keeps a registration 90 days from the last time it was asked — and it was never asked again. A
    store emptied or restored, or 90 days without a restart, and every sign-in on that host failed until the process
    restarted. A page server now registers again (idempotent) at most every ten minutes: a lost registration is replaced
    and a kept one renewed.

  - **A session that ended on the server no longer sends the browser round the sign-in for ever.** Signed out everywhere,
    revoked, or the database restored, the browser kept its cookie, the readable hint and the token it stored: it took
    itself for signed in, a sign-in for signed-out visitors sent it on, and the page server sent it straight back — 271
    page loads in ten seconds, until the tab was closed. The page server now clears a session cookie it finds over for
    good (revoked, outdated, an account that may not sign in, never a token at all), the hint with it — never one the
    refresh may still renew. And the browser (`@plitzi/sdk-auth`), on a page whose server found nobody while a hint says
    otherwise, asks before restoring the token it kept, and ends it on a refusal; a space with no hint restores as before.

  - The render cache keeps a page in the encoding the server prefers — a 1 MB page as the ~90 KB a browser is sent — and
    is bounded by bytes. It dropped the page stored first, the site's home page among them, and held up to 500 pages of
    any size.
  - The caches are a segmented LRU: a page starts on probation and is protected once it is served again, and probation
    gives way first. A page of a space barely visited, or every URL a crawler makes up, no longer pushes out the pages
    asked for all the time — on a server of many spaces, one that just got busy takes the room of the ones gone quiet.
  - `cache.maxBytes` defaults to `SDK_SERVER_CACHE_MAX_BYTES`, else 128 MB a process; the Redis store to
    `SDK_SERVER_CACHE_STORE_MAX_BYTES`, else 128 MB, under its own budget — never Redis's eviction, which would reach the
    job queues beside it.
  - A published space is kept as the object it was read as: kept as text, every render parsed it again, and serialised and
    hashed it again for the page's payload.
  - The requests for a page that arrive while it renders wait for that render: a page a publish invalidated was rendered
    once per visitor who asked for it in the meantime.
  - A page past its TTL is served for `cache.staleMs` (60 s) while one request renders it again behind it.
  - `cache.bus` carries an invalidation to every replica; `cache.store` keeps the pages rendered for nobody in particular
    where every replica reads them, so a replica that never rendered a page — a new one, after a scale-up — serves it
    warm. A store that cannot answer is a miss, said in the log.
  - The query string is keyed in one order, without the parameters `cache.ignoredQueryParams` names.
  - The RSC answers and the schema data are bounded by bytes too.
  - **A space's plan bounds its actions**: `action.limitsFor(spaceId)` answers what one run of that space may spend —
    each limit at most the deployment's `action.limits`, and a document's `limits` tighter still. A deployment selling
    more to some spaces than to others sets `action.limits` to its largest plan's. `ActionsModule.limitsFor` takes the
    space and answers a promise: `await limitsFor(spaceId, document)`.

  ## The functions runners (`@plitzi/sdk-runtime`, `@plitzi/sdk-actions`)
  - **A job set aside is not waiting for the queue** (`summarize`): counted with what waits, 32 jobs set aside at their
    limits read as a queue falling behind for minutes, the oldest of them its wait, with nothing left to run. They are said
    apart (`byStatus.paused`); a job a worker died running still counts while it needs a larger one, set aside or not.

  - **A job says whether it runs the space's code** (`target.code`, set as it is queued from its action's document), and a
    worker shares its room between kinds of work (`claim({ takes })`: `light`, `codeActions`, `functionJobs`, in every
    store's queue): every job that needs no runner as its slots allow, and the room its runs waiting for a runner leave
    shared by turns between actions that run code and the functions' jobs — half each, what one leaves the other takes.
    Held back from every claim, a burst's 20 ms actions waited 105 s behind the jobs that needed a runner; taken in the
    queue's order, its actions held 100 minute-long jobs back for two and a half minutes. **To redo:** a `JobQueue` of
    one's own honours `takes` in `claim`.

  - **A worker claims no more while its runs wait for a functions runner with room** (`FunctionRunner.waitingForRoom`,
    ten at most). Two workers held 430 runs as running while their two runners ran 26 — each claimed only to wait beside
    the others, past the queue's order, and the whole took twice its estimate. What waits now waits in the queue, where
    every worker sees it and a screen shows it as waiting; a worker takes more as soon as a runner takes one of its own.

  - **A space's share of a worker is a share, not a cap** (`concurrency.perSpace`). A worker ran at most that many of one
    space's runs however idle it was: under load a space's 20 ms actions waited 37 s behind its own runs that waited for a
    runner, while slots stood empty. A worker now claims every space's work up to its share first, then — in the slots no
    other space's work waits for — more of the spaces at their share, keeping a share's worth free for the next space that
    comes (`room().spare`, `begin({ spare })`); the process's ceiling (`perProcess`) still holds.

  - **A job due now is taken as it is enqueued** (`jobs.wake`, `JobWake`): a worker found new jobs only by looking every
    `pollMs`, so an idle server started a scheduled or later run half a second late on average. Given a pub/sub — `notify`
    as a job due now is enqueued or handed back, `listen` on every worker — it looks at once. Absent, as before.

  - **A light invocation is never stopped for CPU the runner's main thread took.** Under a thousand calls at once, the
    main thread took the core from the isolate whose turn it was, V8 measured that isolate as if it ran, and the meter's
    bound — the machine's cores — let it through: a 5 ms route was stopped after "100 ms of CPU". The meter is now bound by
    the container's quota (`cpuLimitCores`) less what the main thread took of it.

  - **A task no runner could ever hold fails at once, naming what it needs** (protocol 1.4, `too_large`). A runner whose
    share of its memory could not hold an invocation's size even with nothing else running said `busy`, like a full one,
    and the platform kept the invocation in its queue for room that would never come — at the head of the queue, holding
    up every one behind it. It now says so at once; the platform gives it to another runner (a larger class) and, when
    none could hold it, fails it with the size it needs. **To redo:** deploy the runners first — a 1.4 runner says `busy`
    to an older platform.

  - **What an invocation spent says the memory it ran with and the build it ran** (`FunctionUsageRecord.memoryMb` and
    `environment`, beside `usage`): a deployment bills compute as memory over the time it was held, as Lambda does, and
    files it under that build. **To redo:** a `functions.onUsage` that builds records by hand adds both.

  - **A visitor's request never waits behind work nobody waits on.** Under load, minute-long job slices and scheduled
    actions filled every runner, and visitors' calls waited behind them in the same queue past their own timeout (129 of
    1000). A runner now takes work nobody waits on — a `schedule` or `later` run, a job's slice — up to three quarters of
    its room, keeping the rest for requests someone waits on (a route, a call, a render, a webhook), and lets those in
    first from its queue (`invocationUrgency`, `@plitzi/sdk-shared/functions`). An empty runner still takes background
    work against its whole room.

  - **A function runs at the size it asks for — small, medium or large — and the plan says which it may.** Every
    invocation was given its plan's memory, asked for or not, and the runner keeps an invocation's memory whole while it
    runs: under load a 1 GB runner held two invocations at once and the rest waited (calls past a minute, actions over
    three). An invocation now runs small (32 MB) unless its task asks for `medium` (128 MB) or `large` (256 MB) —
    `limits: { cpuMs, wallMs, size }`, on a task or on `defineFunctions({ limits })` (`FUNCTION_SIZES`,
    `@plitzi/sdk-shared/functions`). A size past the server's ceiling is a problem when the functions are saved; one the
    space's plan leaves out is refused when the task runs, naming the size that fits, and the builder shows it locked
    (`FunctionsDraft.sizes`). Past its memory, a run says the size to ask for. **To redo:** a function that holds more
    than 32 MB asks for a size; a deployment's `functions.limits.memoryMb` is now the largest size it allows (256 by
    default, was 32); `FunctionTimeLimits` is `FunctionAskedLimits` and `DEFAULT_FUNCTION_TIME_LIMITS` is
    `DEFAULT_FUNCTION_ASKED_LIMITS` (with `size: 'small'`); a server answering `SpaceFunctions` adds `sizes`.

  - **A run's time is its execution alone.** Its wait for a runner with room — every attempt at placing it, the pauses
    between, a runner's queue — was told to its time limit only once a runner took it: a wait longer than what the run had
    left ended it as over its budget before it had run at all (`Action exceeded its 10000ms budget`). It is told as it
    lasts, every 250 ms, and the run's limit moves with it.

  - **A runner reserves each invocation what it may hold, whole, and is never killed with all of them for it.** It took
    an invocation while a quarter of what it may grow to fitted, since most hold a few MB; those it took grew together
    past its container's limit, and the kernel killed it — every invocation in it with it (`closed with 1006`, 150 calls
    of one load round). Each is now reserved its footprint whole (`invocationFootprintMb`: its limit, what isolated-vm
    lets an isolate grow past it, and the isolate's own — 256 MB holds ~262) from the moment it is taken until it ends,
    as a Lambda's memory is its own; one with no room waits for it. Past 92% of its memory anyway it gives back the one
    holding the most (`IsolateRunner.shed`, `createMemoryGuard`): stopped at its own limit when past it, else `busy`.
    The platform's sizing reckons a runner's tasks by the same footprint (`tasksAtWorst`).
  - **A runner that goes away mid-invocation says so: `lost`** (`FunctionFailureReason`), the platform's and never the
    code's — it may have run in part, so it is not sent again for it — and a route answers 502 saying it. It was an
    `error`, a 500 that read as the route's own failure. A runner that turns the platform away (its secret) says that.
  - **A limit holds under load too, and never stops code for the runner's load.** V8 measures an isolate's CPU as the
    time it spent running JavaScript, on a core or waiting for one, so beside more threads than cores each was measured
    as if it had a core of its own: a 5 ms route was stopped at its 100 ms limit, and growing the limit for it let code
    spin for five seconds. The runner now charges each isolate its share of the process's own CPU, as the system counts
    it (`createCpuMeter`, its threads' CPU less the main thread's, and never more than the machine's cores held for the
    time — V8's collector takes CPU nobody is measured at — shared in proportion to what each ran, over a quarter second
    so the system's lumpy count of a thread's CPU is charged whole): code that spins pays
    what it took, code beside it never the cores it waited for. An invocation's time is what it waited on that it asked
    for — calls, and a sleep for the time it asked, however late the runner woke it — and the CPU it took, never the
    clock: a turn, a place behind spinners in isolated-vm's threads, a
    core it did not get are the runner's, told the platform so its wait for the answer grows by them, and isolated-vm's
    own timeouts, which counted the clock, are gone. And a sleep (`setTimeout`) past the time it has left ends it there, by its time limit: it was cut short to fit, the code
    woke at the limit and finished as if it had slept.
  - **A function route stopped at a limit says which, and is not a 503.** It answered `503 This route ran out of what
it may spend` — a status that tells a caller to ask again, and a sentence that named nothing. A limit of its own is
    the code's to fix: `500 This route stopped at a limit its plan sets: Stopped after 100 ms of CPU`. A runner without
    room or out of reach is the platform's, and alone answers 503, with `Retry-After`. `isFunctionLimit`
    (`@plitzi/sdk-shared/functions`) is the one list of the stops that are limits.
  - **A plan's allowance for the period is a paywall a run is refused at** (`quota`: `ActionErrorReason`,
    `ActionRunLimit`). `admitRun(spaceId)` (actions config) answers why a space may start no more runs — refused before
    any step, **402** at `/_action`, a render never asked — and a function's `admit` refuses with `limit: 'quota'`: 402 at
    its route (429 stays a busy minute), a job so refused is set aside, not retried. **To redo:** `functions.admit`
    answers `FunctionRefusal` (`{ limit: 'cpuBudget' | 'quota', message }`), not a string.
  - **`flow.delay` says when it is capped.** It waits at most `FLOW_DELAY_MAX_MS` (5 s; `@plitzi/sdk-shared/actions`): a
    longer one written in the document is warned of (`validateActionDocument`) — a longer wait is a schedule — and any one
    past it waits the cap and says so on the step's log. A flow written to wait 15 s ran on after 5, without a word.

  - **A runner takes an invocation only with room for it, and turns the rest away (`busy`) at once** — an isolate free
    (`concurrency` is now the most at once, not a queue) and memory for it: what it holds and a quarter of what the
    invocation may grow to, under `memoryShare`. Memory decides how many run: one waiting on the network holds a few MB.
  - **The platform places each invocation on a runner with room.** `createRemoteRunner` resolves the runner's name to every
    runner behind it — a headless Service, a network alias — tries one at random and takes a busy one's to the next at
    once; it waits only while every runner is full (`waitForRunnerMs`, 10 s). An invocation's time starts once a runner
    takes it: protocol **1.2** adds `accepted`, which a runner sends a 1.2 platform alone. Deploy the runners first. A
    burst no longer spends invocations' wall time queued on one runner while others are idle (`503 … ran out of what it
may spend`).
  - **An invocation's CPU is its code's.** It is counted from the moment its isolate is ready — the guest and the bundle
    compiled — so the first invocation on a runner that never ran the bundle (a runner just started, mid-burst) no longer
    pays its compile from its own CPU limit (`Stopped after 100 ms of CPU`), and what it is billed is its code alone.
  - **A worker runs as many jobs as its memory and CPU hold, and takes a slot again as soon as a job ends.** `jobs.workers`
    is a ceiling: with `claimMemory` it claims no more at once than its memory has room for — what one more is reckoned to
    hold read off the ones it runs — and none near its memory (85%); near all of its CPU (90%, or its event loop 250 ms
    behind) it claims none either, saying so once a reason. A job waiting a minute on an API no longer holds the others
    up. It runs one job a worker died running (`needsMemoryMb`) at a time (`JobClaimMemory.takesNeeding`), and helps
    others (`jobs.helps`) with half its memory. A job that ends hands its slot to the next at once.
  - **A runner reserves each invocation it took in the last 250 ms its share** beside what it holds: a burst taken within
    one memory reading (every 100 ms) no longer all lands on the room one had — so `concurrency` can be a high ceiling.
  - **A runner manages the CPU it is given, and an invocation never fails for the runner's contention — it waits.**
    isolated-vm runs isolates on as many threads as the machine has cores, whatever the container's quota: on 1 vCPU of a
    12-core node, a route that spent 5 ms of its own was measured at 100–300 ms under a burst and stopped for CPU it
    never used. Isolates now take turns at running JavaScript — as many as the runner's cores (`turns`, its quota by
    default), given up while they wait on the platform and shared past a 20 ms slice so a long run holds nobody up. The
    CPU limit grows by how shared the CPU was while it ran, its time limit leaves out what it waited for a turn, and
    protocol **1.3** adds `waited`, by which the platform's wait for the answer grows too. **Nothing is refused for the
    runners' capacity**: a runner short of memory or isolates turns an invocation away for the platform to place on one
    with room, and with every one full the platform asks one to keep it (`queue`) — it says `queued`, and `accepted` once
    it starts, its time counted from then; it waits as long as its caller does. `readLoad` is gone from
    `startFunctionsRunnerService` and `waitForRunnerMs` from `createRemoteRunner`. Deploy the runners first.
  - **An action's time limit leaves out what its steps waited for the runners' capacity** — a runner's queue, its
    placement, a turn at its CPU: `ActionTaskContext.waited` moves the run's deadline, fed by the runner
    (`FunctionInvokeRequest.onWaited`). A burst queued on full runners no longer ends its actions "exceeded its budget".
  - **An invocation is stopped for CPU by its CPU alone.** isolated-vm's `timeout` is wall time while the isolate runs:
    given the CPU limit, a runner whose isolates shared its CPU stopped a 5 ms route as `Stopped after 100 ms of CPU`
    under load — blaming the space's code. It is given the time limit now; the CPU is the watchdog's (`cpuTime`).
  - **A runner past its CPU takes no invocation** (90% of its quota, or its event loop 250 ms behind): the platform places
    it on another, as for memory. `startFunctionsRunnerService({ readLoad })` for tests.
  - **`processLoad()`, `overloaded()`, `LOAD_LIMITS`, `cpuLimitCores()`** (`@plitzi/sdk-kernel/stats`): a process's CPU over
    the last two seconds against its container's quota (cgroup v1 or v2, else the machine's cores) and its event loop's
    delay — what a worker and a runner admit work by.
  - **A worker claims no job its guards would refuse, and one refused "not now" comes round in a second or two.** It skips
    the spaces at their `concurrency.perSpace` ceiling and claims no more than `perProcess` leaves room for
    (`RunGuards.room()`); a job refused `over_capacity` or `duplicate` was released with a failure's backoff — a burst's
    jobs each waited 30–60 s for a slot that freed in a second. `perProcess` defaults to 100 plus `jobs.workers`: a
    process's jobs are calls too, and a worker of 256 jobs at once stopped at 100.
  - **A job stopped at a limit its plan sets — CPU, memory, calls, output, steps, requests — is set aside at once**, saying
    so, for its owner to fix or its plan to allow more: the same code meets it on every attempt. One stopped at its time
    is still retried — a slow API answers the next attempt.
  - **A job whose account spent its functions' CPU for the minute goes back for the next one**, its attempt refunded — a
    budget over the minute is "not now", and a busy minute set healthy jobs aside after three. `ActionRunResult` says the
    limit that stopped a run (`limit`).
  - **`jobs.helps`**: whose jobs a worker takes besides its own while it has more than one slot free — a larger worker kept
    for the heavy jobs helps the others while idle, keeping a slot for its own.

  ## The job queue (`@plitzi/sdk-actions`)
  - **A job waiting says why in a few words**: `Waiting for a free slot`, `Waiting for the same run to finish`,
    `Waiting for a functions runner to answer` — not `not started yet: its space runs as many at once as this worker takes
of it (\`concurrency.perSpace\`)…`, read beside every waiting job of a burst. Which ceiling it is, is the docs' to say.

  - **A claim no longer writes to reap when nothing lapsed** (the Mongo queue). Every claim reaped lapsed leases, and set
    aside jobs too large for any worker, with a multi-document write — and a worker claims as each job ends, thirty
    times a second a replica under load. Those writes fought the heartbeats for the same documents (a load probe
    measured 333 ms each, 18 s of Mongo's time in 3 s) until leases lapsed, and live workers' jobs were reaped as lost
    and run again — 216 in one round. Each is now asked first by a read of one id, and written only when there is one.

  - **`JobQueue.listAcross({ statuses, limit, order })`**: the jobs of every space in some statuses, the longest due or
    the latest written first — an operator's view (a monitoring screen's lists of what waits, runs and just ended), never
    a space's own. A store of your own implements it.

  - **`JobQueue.flow({ from, to })`**: the queue minute by minute — what fell due, was started and ended, and the p95 of
    how long jobs waited for their first attempt — in every store (`JobFlowMinute`). A store of your own implements it;
    the Mongo and MySQL ones add an index on `dueAt` and `updatedAt` (MySQL's on a new table: add `action_jobs_due` and
    `action_jobs_updated` to one you created).

  - **A schedule's next fire starts where the last one had to go.** A fire whose job needed a larger worker
    (`needsMemoryMb`) hands that to the next fire of the same schedule, which starts on a worker that may hold it rather
    than taking a smaller one down first; `needsMemoryMb` may be given on enqueue.

  - **A job that fails every attempt is set aside, not dead.** Out of its attempts (3 by default) it is `paused`, its
    error saying how many failed and what the last said, and the worker says so in its log: somebody reads its runs, then
    resumes it once fixed — `resume` gives it every attempt again — or cancels it. `dead` is left for a job that can never
    run (its action gone or switched off, a kept call past a day). A watcher of a function job still reads only that it
    failed. The builder labels one **Needs a look**; `dead` reads **Gave up**.

  - **A slot that queues is full at work, not degraded.** `stats.slot(name, of, used, { queues: true })`: what comes past
    its size waits its turn — a worker's jobs (`jobs`, new), a runner's invocations (`isolates`) — so it degrades only
    while something waits past it, said as `isolates: 2 waiting past its 4`. A slot whose overflow is refused (a worker's
    `calls`, a page server's `renders`) still degrades past 90%. A micro runner running its one invocation, or a worker
    its one job, read as degraded.

  - **A job that takes its worker down runs next on a larger one.** `jobs.claimMemory: () => ({ mb, ceilingMb })` says
    what a worker may hold and the most any of the deployment's may. A worker that has it reads its memory every second
    while it holds jobs, and near it (85% of its container, or of V8's heap limit) marks them (`heartbeat`'s
    `nearMemoryLimit`) and says so in its log. Should it die, a job it marked — or one a second worker in a row died
    running — needs more than that worker could hold (`needsMemoryMb`; the `lost` attempt keeps `memoryMb` and
    `nearMemoryLimit`), is taken only by a worker that may hold it, whatever spaces that one is kept for, and is set aside
    (`paused`) when none may, its error saying what it needs and how to resume it. A worker that died for anything else —
    a node lost, a deploy past its grace — leaves its jobs to the next, as before. `summarize` counts what waits and what
    is set aside (`needingMemory`). Every store keeps the rule: memory, file, SQLite, Mongo and MySQL. Without
    `claimMemory` the queue is as it was.
  - **`countDue({ spaces, memoryMb })`** answers how many jobs a claim with those would take now: what an autoscaler adds to
    the work its workers hold, so a pool grows with a queue that grows behind a slow job, and comes down once it drains.

  ## The space's stylesheet
  - A server-rendered page links the space's compiled stylesheet as `/_plitzi/style/<hash>.css` instead of carrying it:
    the Plitzi dashboard's HTML went from 496 KB to 111 KB, and its render served ~60% more requests a second. The space
    document names it (`style.cacheHref`, an empty `cache`) and the template links it in the head (`styleSheetPath`); any
    replica answers it, kept for good under its name. A draft preview, a space named by `?access-token`, a deployment's
    own `templateFn` and a stylesheet with `{{ tokens }}` still carry it in the page; a client-side render receives it as
    before.
  - `styleCacheInDocument`, `markStyleCache`, `styleCacheFromDocument` and `styleCacheTravelsInDocument` are gone: the
    page no longer carries the stylesheet for the bootstrap to read back.

  ## Rendering, per request
  - A development server's `Server-Timing` names what a page spent before it was rendered — each middleware
    (`deployment`, `auth`, the deployment's own by name) and the metering (`meter`) — beside the render's own phases.
  - The route a page is matched by is compiled once (`matchPath`), the paths a template reads are read once per template
    (`templatePaths`, now `readonly string[]`), and a page's element types once per schema and page
    (`pageElementTypes`, now a `ReadonlySet`); every render — the server's and the browser's — did all three again.
  - The plugins a space's elements render are found once per version of the space, not on every render.

  ## What a page loads, sooner
  - The SDK's module is preloaded from the head (`modulepreload`), and with the SDK's stylesheets is said in a
    `103 Early Hints` before the page is rendered and again as its `Link` header (`earlyHints: false` turns both off): the
    browser had to parse the whole HTML to find the script.
  - **Server providers asked as the visitor** (`rsc.visitorCredentials`: the deployment's own API origins, where it
    reaches them, the cookies carried, the spaces trusted to ask). A signed-in page — an account's dashboard — arrives
    drawn with its visitor's data instead of empty until the browser has run and asked: the Plitzi dashboard's space page
    went from a dozen requests after hydration to two, and its largest paint on a 4G phone from 3.9 s to 1.3 s with the
    thumbnail below. A page or a `/_rsc` refresh read so is kept by no cache.
  - **Google Fonts from the page's own server**: the stylesheet and its files ride the page's connection — no lookup,
    handshake and connection to two more origins before the text is drawn — kept in the process (32 MB,
    `fonts.google.maxBytes`), and the visitor's address is not handed to Google. A server that cannot reach Google sends
    the browser there, and says so.
  - A page's uploaded fonts are addressed in the browser as the server addressed them (`Server.fontsBaseUrl` is set
    now): a deployment with `fonts.baseUrl` on a CDN had the SDK write them again under `/fonts`.
  - `@plitzi/sdk-mcp`'s screenshots take `format: 'webp'` and `quality`: a thumbnail is an eighth of its PNG.
  - **A `system` theme drawn as the machine asks** on the server: the page asks Chromium for `Sec-CH-Prefers-Color-Scheme`
    (`Accept-CH`), the SDK keeps the scheme in a `<theme cookie>-scheme` cookie, and `{{ theme.resolved }}` — a picture's
    address — is the same before and after hydration instead of the light one swapped for the dark. `ThemeProvider` and
    the SDK take `scheme`; the page cache is keyed by it where the theme defers to the machine.
  - **A server provider reads the state the space paints**: `{{ state.workspace.id }}` in a `runtime: 'server'` provider's
    `query`, for a key of `settings.paintedState`, is the value the page starts from — and the provider asks `/_rsc` again
    when the browser comes to write its address differently. A signed-in dashboard's workspace parts arrive drawn.
  - A painted key another account kept is dropped only while it still holds that account's value: what this account wrote
    before the check — a server provider's first answer — is its own.

  ## A page that answers sooner on a phone
  - A server-rendered page is drawn once as it hydrates, not three times: the component registry and the plugin registry
    were new objects right after hydration — the host's `<PlitziSdk.Plugin>` children read again, an empty plugin list
    replacing an empty one — and every container redraws from them. On a published page a container now follows only
    whether its own items' types are registered, so a plugin that arrives later redraws the container that draws it. The
    website's landing page on a slow phone (CPU 4×, mobile): 1838 element renders once instead of three times.
  - Hydration no longer draws every container again when it ends: only an element with a `runtime: 'client'` or
    `'server'` item follows the switch from the server's markup to the browser's.
  - **A server-rendered page hydrates as a transition**: React gives the main thread back between slices instead of one
    task as long as the page. The landing page's Total Blocking Time on a slow phone went to ~0.2 s, the dashboard's to
    ~0.2–0.27 s.
  - **A tap between a page's hydration and its effects is no longer lost**: the interactions manager keeps a trigger fired
    at an element whose flows are not wired yet, and runs it once they are (a few seconds, a few per element; said in the
    dev tools when nothing takes it up). With hydration as a transition that window was long enough for the cookie bar
    to ignore a click.
  - **A published page's containers follow the registries through `ElementRegistryContext`** (`@plitzi/sdk-shared/
plugins/react`), whose value never changes: a plugin arriving, the host's components handed over, redraw the
    containers whose items they concern instead of every container of the page.
  - The page's context carries only what holds for the life of the page (see above), and the plugins' stylesheets their
    own context: an element registering its styles as it mounts drew every container again.

  ## Elements (`@plitzi/sdk-elements`)
  - **`chart` draws several series, and reads them back as a monitoring screen does.** `series: [{ field, label }]` (or
    `field:label, …` from the builder) draws a line, an area or a bar a series, each in a colour of its own — eight
    hues in a fixed order, a step for light and one for dark, `--plitzi-chart-series-1`…`-8` to change them — with a
    legend of each one's last and highest value. A row without a series's value is a gap, not a point moved along; a
    record without its `valueField` is now a gap in one series too, where it was left out. Pointed at, or moved
    through with the arrow keys, a chart reads every series at that row (the `tooltip` part); `titleField` names each
    row there when the axis writes less (an empty label is not written, and the labels that are keep their room), and
    charts given the same `sync` point together. The axis draws a hairline at each time it names, and an area of
    several series fades towards it. A legend's click hides or shows that series — several, one after another — and ⌘ or
    Ctrl + click shows it alone (again, every one); what is hidden leaves the drawing, the scale and the readout.
    Both are kept by each series's `field`, not its place: data that comes again in another order, or with a series
    added or gone, leaves every series its colour and whether it is hidden — a screen refreshed every few seconds kept
    repainting and unhiding its lines.

  - **A field shows a number bound to it.** A `formControl`'s `defaultValue` bound to a number — a count or a price from
    a provider — drew an empty field: the control read its value as text alone. It shows the number's digits now, and a
    `0` goes into the form as any other default does (only an empty one is left out); the form sends the number as it
    is. `defaultValue` is declared `string | number`.

  - **`chart` draws.** It was declared and authored, and missing from the elements the runtime draws by type: every page
    that had one drew nothing in its place, without a word. A test now holds every declared type to a component.

  - An element reads its items by their own paths. Inside a component instance, a read of the whole `schema.flat` merged
    the component's elements over every element of the space, once per instance: the home page of a two-thousand-element
    site hydrated in 16% less main-thread blocking time on a slow phone without it.

- Updated dependencies [fad1264]
  - @plitzi/sdk-authoring@0.39.2

## 0.39.1

### Patch Changes

- f174a61: Kept state that is the browser's rather than the account's, a file field in forms and in journeys, a `focusGroup`
  element for moving through controls with the arrow keys, and what the CLI and authoring learnt from the last reports.

  ## To do when you upgrade
  - **`paintedStateFor(cookies, name, settings, account?)`** (`@plitzi/sdk-shared/state`) takes the space's settings
    where it took the set of painted keys, and the account the request proved: it reads `paintedState` and `browserState`
    from them itself.
  - **`giveValue`** (`@plitzi/sdk-authoring`'s e2e) answers `{ given: true }`, `{ problem }` — a file field given a name
    of no kind it carries — or `undefined` for a field a visitor types in, where it answered `true` or `false`.

  ## The CLI (`@plitzi/cli`)
  - `plitzi upgrade` keeps a project's own `.gitignore` and `.prettierignore` and adds the CLI's lines they lack (the
    folder `plitzi feedback` writes to, the test outputs); `plitzi doctor` says when one lacks them
    (`machinery-lines-missing`).
  - A file of the project's own is shown beside the CLI's until a `--write`, then in a line until the CLI's version
    changes.
  - A project still in an older CLI's layout is told to move with its own `plitzi doctor --fix` when that is this CLI,
    or this version's — not `@latest`.
  - `plitzi doctor --fix`, moving a folder of an older layout, names the paths the code writes as text
    (`path.join(ROOT, 'data/…')`), which no move follows, and says them again (`path-to-moved-folder`) until they name
    where the folder is; a `data/` the code writes to as it runs is not moved into `src/data/` — it is state, said to
    belong in `state/`.
  - `plitzi upgrade packages --write --take script:<name>` replaces a script of the project's with the CLI's — one an
    older CLI wrote before scripts were recorded is the project's otherwise; the doctor's fixes name it.
  - `plitzi upgrade --take AGENTS.md` moves the sections the project added to `NOTES.md` before the CLI's replaces it.
  - `plitzi feedback --check` accepts the links of the earlier reports a report continues (`changed[].url`).
  - `page outline --within <part> --click <el>` lists apart what the click opened outside the part (a sheet or a dialog in
    a portal); what a page play finds drawn over an element is named by a selector, never its tag alone; a play that fails
    says the pictures its steps took before it.
  - `page shot --within` pictures what the part paints past its box (a shadow, an outline, a blur); `--steps` that scroll
    picture the screen, not the whole page; `task look --before` hands each differing section of a tall page cut apart.
  - `page check`'s `flush-edge` leaves out a section that ends the page (nothing below it to touch); `plitzi explain`
    knows every code of `page check`.
  - `task show` says the project's checks apart from the task's acceptance.
  - `space lint`'s `inline-records` leaves out a table a type is derived from (`typeof KINDS`).

  ## Authoring (`@plitzi/sdk-authoring`)
  - A journey's `type` step in a file field picks the file its text names — `type photo me.png` — a small real file of
    that kind (png, jpg, gif, webp, pdf, txt, csv, json) built in the page, so a server reading its first bytes answers
    as it would a visitor's. A name of another kind is refused with the kinds there are. `plitzi page play --steps` plays
    it the same way.
  - A `hover` step points at an element an endless animation keeps moving where it is now (`hoverElement`), where it
    waited for it to hold still and timed out.
  - A whole-page picture unrolls the page's own column, never a list scrolling inside a panel: its rows were drawn over
    what was below it (`page shot`, the visual comparisons).
  - `custom-css-class` says how many rules it does not name, and that moving them may leave more (a rule of several
    selectors, an `@media`); `mask` and `-webkit-mask` are refused naming the longhands the vocabulary has, not
    `customCss`.
  - `repeated-shape` says it right: copies side by side wired to different sources are controls written alike; copies
    apart that read different sources are one component, each instance handed its own as a bound `json` prop — the
    suggestion says how, and no longer that they "differ only in what they say".
  - The plugins reference says `RootElement`'s `tag` (`tag="span"`), and that a plugin's stylesheet is linked only on the
    pages that draw it.

  ## Elements (`@plitzi/sdk-elements`)
  - A new element, `focusGroup`: the arrow keys move the focus between the controls inside it — ↑/↓ through them, ←/→ to
    the first of the next or the previous list, Home/End to the ends; ↓ from a text field inside goes down into them and
    ↑ from the first comes back. For a search palette's results, a menu, a set of options.
  - `formControl` has a `file` subtype: it holds the `File` picked (`accept` says which kinds the picker offers), its
    `onChange` hands the file as `value`, and a `webHook` whose body carries it sends it as a multipart form under the
    control's `name`. The browser's own button takes the field's type and colour, in either theme.

  ## Kept state (`@plitzi/sdk-shared`)
  - New space setting **`browserState`**: kept keys that are the browser's rather than whoever is signed in — the cookie
    consent. They are kept in an entry of their own (`plitzi_<webId>_state_browser`), restored without waiting for auth,
    kept when the account changes under a running page, and left in the painted cookie — and drawn by the server —
    whoever wrote it. Signing in as somebody else forgot them with the rest, and the banner asked again. `authorSpace`
    refuses one the space does not keep (`state-browser-not-kept`) and warns without `keepState`
    (`browser-state-without-keep-state`); the builder's State Settings and the MCP's `patchSettings` take it.
  - A kept key the page wrote before the restore landed stays when the kept entry holds none of it: a page's own default
    written on load was dropped whenever the visit had started on another page.

  ## Server (`@plitzi/sdk-server`)
  - A page's `settings.paintedState` is not drawn from an entry another account wrote than the one the request proved:
    the next account on a browser was drawn the previous one's values, and its providers read them before the page
    could discard them.
  - `serverOptions.onListening({ url, server })` runs once the project's server answers — a warm-up of its home, now that
    `main.ts` is the CLI's; not awaited, and a failure is said.

  ## Dev tools (`@plitzi/sdk-dev-tools`)
  - The collapsed badge is dragged to the other bottom corner, and the browser remembers which: in the left one it
    covered whatever a space puts there — a sidebar's footer, a cookie banner. A press that barely moves is still a click.

- Updated dependencies [f174a61]
  - @plitzi/sdk-authoring@0.39.1

## 0.39.0

### Minor Changes

- 587c35b: A team of agents on one project (`plitzi run`, `plitzi task`), the page tools those agents measure with, tests kept in
  the space, and what authoring and the elements learnt from the runs. Each command and option is in the CLI's README;
  how the runs work, in `docs/en/agent-runs.md`.

  ## To do when you upgrade
  - **Node 24.** `engines` is `^24.22.1 || >=26.12.1`; Node 22 is no longer supported (`plitzi doctor` says it,
    `doctor --fix` raises an older project's `engines`).
  - **`createServer({ outbound: { privateOrigins } })` replaces `allowPrivatePluginHosts`:** a space's requests reach no
    private address but the origins named (`privateOrigins: ['http://localhost:9000']`).
  - **Job queues from 0.38.20 or before are recreated, not upgraded:** `createMongoJobQueue` / `createMysqlJobQueue` empty
    or drop the old `action_jobs` / `action_kv` and make them again; `mysqlJobSchemaUpgrades` is gone.
  - **`PLITZI_KV_FILE` is `PLITZI_STATE_DIR`**, a folder holding the server's `kv` and job queue.
  - **A social provider's `fetchProfile` takes `{ accessToken, idToken, nonce }`**, and `createSocialAuth(...).start` is
    async.
  - **A `DraftStore` of a deployment's own keeps `inspected`** beside `reusable`, or a test session renders without the
    state bridge.
  - **`navigation.navigate(url, { external, replace })`** takes an object where it took `navigate(url, true)`.
  - **`window.__plitzi.setSource` / `setAttribute` may answer `{ refused }`**: read it before treating the answer as written.
  - **Renamed:** `stepText` → `e2eStepText` (a run's `said` is the step in words); `OverQuotaNotice` → `QuotaNotice` and
    its classes `plitzi-quota-notice…`; `sightOf` / `sightText` come from `@plitzi/sdk-shared/devTools/sight`.
  - **`SchemaVariables` and `StyleVariables` draw no add button of their own:** the holder passes `adding`, `onAddingEnd`
    and optionally `empty`.
  - **A page handed to `runE2eTest`** has `selectOption`, `position` in `click`/`hover` and `evaluate(fn, arg)`, as a
    Playwright locator: a hand-written page adds them.
  - **Journey steps play as the page commands do:** `scroll` with `dx`/`dy` scrolls the element's content, `waitFor`
    waits 10 s, `type` replaces a field's value.
  - **Authoring refuses more:** two flows of one element naming a step alike (`step-duplicate`), `visible` written as an
    expression (`visible-expression`), a step condition naming a source by id alone (`condition-short-source`).
    `navbar` / `navbarItem` are no longer read by `specFromSpace`.
  - **`/robots.txt` ends naming its sitemap** unless the space's own text does.
  - **The CLI's part of a project is `.plitzi/`** (it was split with `plitzi/`): `plitzi doctor --fix` moves it, and a
    tsconfig names `.plitzi/**/*`.
  - **`plitzi upgrade`** brings the new scripts (`start:preview`, the visual suite's server on 8400, `test`), the ignores
    for `.plitzi/plitzi-reports/` and the skills. `test` runs the project's own tests, so red tests now fail
    `plitzi verify` and a run's checks.
  - **Reports to Plitzi live in `.plitzi/plitzi-reports/`**, committed: a run's in `runs/<run>/`, an agent's in
    `agents/<date>/`. The old files are read no more.
  - **The CLI's surface is smaller — one command for each thing.** Old names and flags are refused naming the new one;
    `plitzi upgrade skills --write` updates the agents' skills. The main moves: `run plan` / `run rehearse` →
    `run open --dry-run [--rehearse]`; `run extend` → `run open <stage>`; `run purge` → `run abort`; `task take` →
    `task next <task>`; `task ask` / `block` / `note` → `task tell --ask | --blocked | --handoff`; `task wait` / `release`
    → `task claim --wait | --release`; `task request` → `task propose --file`; `task check --before | --mutate` →
    `task prove`; `run feedback` → `run report --plitzi`; `functions pull|push` → `space pull|push functions`;
    `runtime push` → `space push runtime`; `page shot --live` / `--clip` → `--fresh` / `--within`; `PLITZI_TASK_TOKEN` →
    `PLITZI_TOKEN`.
  - **Research and reviews are cards on one board:** `task spike` and the separate UI review are gone; a card's `review`
    names its roles in order. Runs opened before keep working.
  - **Page commands:** `page check --expect` fails only on what it expects; every page command reads at 900 px tall
    (`--height`); a page that sends a guest away is read signed in as the project's account (`--as`, `--guest`).
  - **`create --from`** names page files by the page's name; a space's functions are pushed without their tests.

  ## A space's tests (`@plitzi/sdk-authoring`, `@plitzi/sdk-shared`, `@plitzi/plitzi-builder`, `@plitzi/sdk-mcp`)
  - **Tests are part of the space's document** (`Schema.tests`): unit tests (element checks) and journeys (what a visitor
    does), authored in code, edited in the builder's Tests area, played on the canvas or the server. See
    `docs/en/space-tests.md`.
  - **Journeys play signed in as test accounts** (`tests.accounts`), carry tags, can be held and stopped
    (`runE2eTest`'s `beforeStep`), and hold element checks (`e2e.expectCheck`).
  - **`plitzi test [id…]`** runs a project's tests; **`plitzi_test`** lets an agent run them over the MCP. What a plan
    allows (`journeysPerSpace`, `serverRunsPerMonth`) is in its entitlements; a `canTest` grant writes tests alone.

  ## Several agents on one project (`@plitzi/cli`)
  - **A run is a kanban:** a lead plans, reviews and closes; developers, testers, designers and scouts take cards with
    `task next`, each in its own copy of the project; every card is reviewed by the roles it names, step by step.
    Nothing reaches the project until a person applies the run (`run finish --apply`).
  - **Files are owned by imports:** one agent per file, shared files taken by turns or changed by agreement
    (`task propose`), merged line by line, checked on the whole result.
  - **The run keeps itself going:** a keeper starts the agents work is waiting for, and holds
    starts after the harness's limit or repeated quick exits until the lead allows them (`run hold`, `run allow`).
  - **`run monitor`:** the run live in a terminal — board, flow, agents, spend, activity — with an emergency panel (`!`)
    to pause, resume, hold or allow agents.
  - **A change mid-run says what it reaches:** `run open <stage> --dry-run` and `run amend --dry-run` name the approved
    tasks, tasks at work and tests each change touches, read off the import graph.
  - **Reviews see what goes in:** a review taken says whether the task merges with the run's newer work and, if not, the
    failing lines; `task show <file> --merged` and `task look --merged` read and serve the merge;
    `task look --alone <element> --with '{…}'` draws a component or plugin no page places yet. A step's time stops while
    its reviewer proves or looks.
  - **Proofs:** `task prove --before` (what each acceptance line proves against the run before the task) and
    `--mutate` (whether a task's tests catch a broken change, with a control run).
  - **The finish:** `run finish` checks the whole result and stops at the first failing line; `--every-line` reports
    them all. The run then leaves its reports in `.plitzi/plitzi-reports/runs/<run>/`.
  - **A report to Plitzi holds nothing of the person or the project:** a run's `feedback.md` writes over names, emails,
    addresses, IPs, the project's files, tasks and elements, leaves out what was said of the project alone, and lists
    quoted passages for the person to read before sending. `plitzi feedback` carries no project name, asks the developer
    before anything of the project goes in, and `plitzi feedback --check <file>` names what a filled report still holds.

  ## Page tools (`@plitzi/cli`, `@plitzi/sdk-authoring`)
  - **`page measure`** reads what an element draws (`--only drawn`, `box-*`, `attr:<name>`, `accessible-name`,
    `scroll-*`, custom properties) and holds bounds and positions (`--expect "width<=44px"`, `"a.bottom + 8 <= b.top"`).
  - **`page play`** plays steps — `drag … hold`, `scroll page 1500`, `click <el> 30%,60%` — reads what is drawn, not
    what is in the DOM, and `--motion` plays animations moving. A press is made once and waits for the page to take it.
  - **`page check`** says what a visitor cannot reach, text cut or spilling, canvases left blank, the server's error page
    when the space does not author, and holds a text whole (`=`) or in part (`~`).
  - **`page shot`** waits for canvases, pictures hovers (`--hover`, `--frames`) and parts (`--within`), and says what it
    could not picture.
  - **Every page command reads a page as one visitor from the same flags** (`--as`, `--guest`, `--width`, `--height`,
    `--fresh`), with a browser driver of the CLI's own.

  ## Authoring (`@plitzi/sdk-authoring`)
  - **New checks:** a server provider the page server cannot read (`server-query-unresolved`) or that reads browser state
    (`server-when-unknown`), an action without `runtime: 'server'` (`server-source-in-browser`), class overrides,
    messages arriving while a flow runs, unused plugins.
  - **New authoring:** `focus('field')`, a factory for every trigger, the scroll family's sides, `pagesIn(...)` to
    register pages by folder, channel topics with a choice, a plugin's imported stylesheets read for its tokens.
  - **An element drawn alone:** a server started with `PLITZI_PREVIEW_FILE` gets a page for one element at
    `/plitzi-preview` (`withPreview`, `SpacePreviewError`) — what `task look --alone` uses.

  ## Elements and the SDK (`@plitzi/sdk-elements`, `@plitzi/plitzi-sdk`, `@plitzi/sdk-shared`)
  - **Navigation:** `navigate` can replace the address, and a navigation inside the site leaves the scroll as a page
    load would.
  - **Providers:** a `when` holds the same in the browser and on the page server; a server provider can read another
    site's address while the page is built.
  - **Plans and roles in the contract:** entitlements (`TSpaceEntitlements`), the space role (`TSpaceAccess`), the quota
    warning at 80% (`render.quotaNear`) and the "Made with Plitzi" badge (`PlitziBadge`).
  - **Fixes:** a binding's `sourceTo` is the previous value; an element with no tag and no `visible` draws nothing;
    placeholder words never reach a page; notifications stay open for a visitor who asked for less motion.

  ## Server (`@plitzi/sdk-server`, `@plitzi/sdk-auth`, `@plitzi/sdk-mcp`)
  - **`/sitemap.xml`** for every space, and `/robots.txt` naming it.
  - **Accounts:** terms accepted at sign-up (MySQL schema version 7), single sign-on with any OpenID Connect issuer
    (`createOidcProvider`), providers resolved at run time, a password that may not sign in, `/auth/continue` with a step
    of the deployment's own, a signed-out visitor never signed back in by a stale answer.
  - **Policy adapters:** metering can hold a page back (503), decide the badge and `noindex`; the MCP can cap tool calls
    and names the space's plan; realtime admits spaces per deployment.
  - **Dev server:** a removed plugin folder is unregistered (`PluginRegistry.unregister`), and a space that does not
    author is said whole, with no stack.

  ## The builder (`@plitzi/plitzi-builder`)
  - **A Tests area** with journeys played beside the page at the journey's device, and element checks.
  - **One way to build a panel**, a header grouped by what its controls do, and the layout's mask dimming only what the
    layout draws.
  - **Plans and roles shown:** what the role allows (`useSpaceAccess`), what the plan leaves out shown locked, the plan
    and its spend in the header; pages left out of the sitemap marked.

  ## Dev tools (`@plitzi/sdk-dev-tools`)
  - **`element(id).visible` is what a visitor sees** (`sightOf`), with why not; `element(id).resolved` says what each
    binding gave; a refused server action is a `refused` step.
  - **Report what you see** in the Run tab of a run's preview, and the panel docks at the bottom under 900 px.

  ## The workspace
  - **No file past 600 lines of code** (`max-lines`), and ESLint's `quotes` rule is gone — Prettier writes them.

### Patch Changes

- Updated dependencies [587c35b]
  - @plitzi/sdk-authoring@0.39.0

## 0.38.24

### Patch Changes

- 5858b9f: ## Server

  - **`ctx.oauth.callbackUrl()`** (`@plitzi/sdk-server`) — PZ-161. The address providers send a visitor back to, as this
    run's `connect` hands it to them: for a page that shows whoever sets up the app what to register, instead of
    rebuilding the platform's rule. Refused in a run no visitor's request started when the deployment fixed no
    `functions.oauth.callbackOrigin`.
  - **In production the project's server fixes no OAuth callback** (`@plitzi/sdk-server`). 0.38.23's loopback default
    applied wherever `PUBLIC_URL` was not HTTPS — a container behind a proxy sent providers to its own
    `http://127.0.0.1:8080`. Now loopback is the default while developing only; in production the callback is on the
    address each visitor's request came on (the site's domain, from `Host` and `X-Forwarded-Proto`), and the server says
    to register that domain's `/fn/oauth/callback`.

- Updated dependencies [5858b9f]
  - @plitzi/sdk-authoring@0.38.24

## 0.38.23

### Patch Changes

- 1e93ac7: ## Server

  - **The project's server sends OAuth providers back to its loopback** (`@plitzi/sdk-server`) — PZ-160. 0.38.22 chose
    `publicUrl`, which without `PUBLIC_URL` is the machine's address on the network: a private IP the router may change and
    providers refuse, so a project opened to the network could no longer connect a new account. The callback origin is now
    `127.0.0.1` unless `PUBLIC_URL` is HTTPS, and `serverOptions.functions.oauth.callbackOrigin` names another without
    touching `PUBLIC_URL`. Open to the network with a loopback callback, the server says that a sign-in another device
    starts needs a name of its own.

- Updated dependencies [1e93ac7]
  - @plitzi/sdk-authoring@0.38.23

## 0.38.22

### Patch Changes

- 19fbc45: ## Server

  - **`ctx.oauth`, after a project moved onto it** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`) — PZ-155..158.
    `functions.oauth.callbackOrigin` fixes the one address providers send a visitor back to, on a server of one space
    reached on several: `serveProject` sets it to the address people reach it on, or its loopback `127.0.0.1` when that is
    plain HTTP (providers refuse `http` past loopback, and `localhost`), and prints it as it starts; the callback then sends
    the visitor on to `returnTo` on the address they started from — its `location` is absolute now. `connect(name,
{ returnTo, authorizeParams })` adds to the connection's parameters for one consent (`prompt: 'select_account'`), and
    refuses one the platform writes. `ctx.fetch` and `ctx.oauth.fetch` take `init.signal`: in the sandbox and a runtime the
    request is numbered and the code's `abort` cuts it on the platform. `ActionRefusal` takes `{ code }`; `ctx.oauth`
    refuses with `oauth-not-connected` and `oauth-no-owner`.
  - **A refusal of the platform's stays one across the sandbox** (`@plitzi/sdk-server`). A call answered with an
    `ActionRefusal` crossed the isolate, the runner service and a runtime as a plain error: caught, the code could not tell
    it apart; uncaught, a route answered 500 `This route failed` instead of 400 and the reason. The answer carries
    `refused` and `code` now, and the code catches the refusal it was thrown.

- Updated dependencies [19fbc45]
  - @plitzi/sdk-authoring@0.38.22

## 0.38.21

### Patch Changes

- 19fbc45: ## Server

  - **Jobs: work longer than a request** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`, `@plitzi/sdk-elements`,
    `@plitzi/plitzi-sdk`, `@plitzi/sdk-authoring`) — PZ-136. A space's code declares them in
    `defineFunctions({ jobs: { train: { watch, maxSeconds, run(input, job, ctx) } } })` and starts them with
    `ctx.jobs.start(name, input, { key })` (`get`, `pause`, `resume`, `cancel` beside it). They run in the actions' durable
    queue — leased, taken over when a server dies, retried with backoff — slice by slice, in the sandbox, in a space's
    runtime and natively alike: `job.save(state)` is the one checkpoint and the next slice starts with `job.state`;
    `job.report(fraction, step)` says how far it is; on `job.signal` (`job.stopping`: `pause`, `cancel`, `limit`,
    `shutdown`) the code has 5 s to save and return. A sandbox slice runs at most `sliceMs` and goes on in the next if it
    saved since it began — one that saved nothing fails, so a job cannot loop forever; a runtime's runs until the job's
    time is up. A real pause: `paused` keeps what it saved until resumed. Who may watch it is RBAC: whoever started it, and
    whoever its `watch` (a channel's access) lets in, on `$job:<id>` — the platform's topic, retained — read with
    `useJob(id)` or a `channel` element on `$job:{{ id }}`; the view never carries its input, its state, or an error other
    than the code's own refusal. Limits per space (its plan) through `functions.jobs.limitsFor` —
    `DEFAULT_FUNCTION_JOB_LIMITS` otherwise: 10 running across the account's spaces (`pool`, the oldest first), 1,000
    waiting, 6 h, slices of 5 min / 30 s CPU / 10,000 calls, 1 MB of state.
  - **The queue's types are the queue's** (`@plitzi/sdk-shared`, `@plitzi/sdk-server`): `ActionJobQueue`, `ActionJob`,
    `ActionJobInput`, `ActionJobStatus`, `ActionJobAttempt`, `ActionJobSettlement`, `ActionJobQuery` are `JobQueue`, `Job`,
    `JobInput`, `JobStatus`, `JobAttempt`, `JobSettlement`, `JobQuery` (`ACTION_JOB_STATUSES` → `JOB_STATUSES`,
    `isJobStatus`, `TERMINAL_JOB_STATUSES`) — the queue holds a schedule's fires, the runs set for later and the jobs of
    the spaces' functions. **What a job runs is its `target`**: `{ kind: 'action', name, trigger }` or
    `{ kind: 'function', name, user, watch, at }`, in place of `actionId`, `trigger` and `function`; `listJobs` filters
    by `kind` and `name`. Also on the queue: `paused` with `pause`/`resume`, `write` for what a running job saves and
    reports, `state`/`progress`/`result`/`activeMs`, `heartbeat` answering `{ jobId, stop: 'cancel' | 'pause' }[]`, a
    settlement's explicit `refund`, `requeue(…, { input, fresh })`. The helpers bring a store a release before left up
    to it by themselves: MySQL's `ensureJobTables` gives each job its target from `action_id`/`trigger_type` and drops
    them (`mysqlJobSchemaUpgrades` lists the statements for a deployment's own migrations); Mongo's queue does the same
    to the documents on first use and drops the `spaceId_1_actionId_1_updatedAt_-1` index. A deployment with a queue of
    its own: the contract tests (`describeJobQueue`) say what it must now do.
  - **A runtime's routes stream** (`@plitzi/sdk-server`): a route under `/fn/` answered by a space's runtime is passed on
    as it is written — its head at once, its body as the code writes it, with the platform's `ctx` — over the functions
    protocol's new `head`/`chunk` messages, with no time limit once it answered; the deployment's own routes stream too.
    A runtime's `endpoints` are for addresses outside `/fn/` (an MCP server at `/mcp`); anything that can live under
    `/fn/` is a route. A sandbox's routes are answered whole, as before.
  - **`createJobControl({ queue, realtime: { pubsub, kv } })`** (`@plitzi/sdk-server/actions`): an operator's
    `pause`/`resume`/`cancel`/`requeue` from a process that serves no pages — a Queue panel's API — each said on
    `$job:<id>` through the page server's own pub/sub and retained store, so a watcher hears what an operator did.
  - **A run's user carries no session** (`RunUser`): what a step, a function and a job see of who asked.
  - **The builder shows the jobs** (`@plitzi/plitzi-builder`, `@plitzi/sdk-shared`): **Server → Functions** lists the
    jobs the code declares as it is typed (how long each may run; one spread in or built by a call is counted, not
    guessed), and the inspector of one says how it is started and who may watch it, with the space's runs of it — live
    while one moves, progress and step as its code reported them — and **Pause**, **Resume**, **Cancel** and **Run
    again**. Through two new builder operations, `SpaceJobs(kind, name, status, page, pageSize)` — a `SpaceJob` each:
    what it runs, where it is and how far, never its input, state or result — and `SpaceControlJob(jobId, control)`
    (`JobControlAction`). Beside them in `@plitzi/sdk-shared/actions`: `JOB_KINDS`/`isJobKind`, and `actionAccessOf`, the
    one reading of a channel's access, which the functions' manifest now reads a job's `watch` with too.

  - **`ctx.oauth.token` for an SDK in the page** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`): Spotify's Web Playback,
    Google's Picker and their kind ask the page for the access token themselves, and `ctx.oauth` kept every token on the
    server. A connection that declares `exposeToken: true` now answers `ctx.oauth.token(name, { owner })` —
    `{ token, type, expiresAt, scopes }`, renewed first when about to lapse — for a route of the code to hand to the
    connection's owner. The refresh token never leaves; a connection without `exposeToken` refuses `token`, naming the
    field. Through the sandbox's protocol and natively alike.

  - **A page for some permissions, kept by the server** (`@plitzi/sdk-shared`, `@plitzi/sdk-server`,
    `@plitzi/sdk-authoring`, `@plitzi/sdk-elements`, `@plitzi/plitzi-builder`): a page says
    `access: { permissions: [...] }`, and a visitor without every one is answered 401 (or the page's sign-in redirect) or
    403 with a refusal drawn in the page's layout. Its content is withheld from everything that visitor is sent — the
    render, the hydration payload, the space document (and a document built for somebody with access is not handed to
    somebody without it by its name) and the page's server data. The builder's page settings take the permissions;
    authoring refuses an `access` the server could not keep (`page-access`). A space read back as code — `plitzi create
--from`, the Export — keeps each page's `access`, so a protected page is never exported open. A page's handle carries
    its `access` too, and a project's `visual/home.spec.ts` leaves such a page to a test that signs in, as it does a page
    behind a session (`plitzi upgrade` rewrites an untouched one).
  - **A project's first plugin is picked up while it runs** (`@plitzi/sdk-server`): `start:dev` registers a plugin folder
    added under `src/plugins/` and reloads the open pages — but only watched that folder when it existed at boot, so a
    project with no plugin yet (one taken out of a space that had none) showed nothing of its first `plitzi plugin add`
    until a restart. With no folder, the server waits for it to appear and takes what it holds then.

  ## Packaging
  - **No package ships the declarations of its tests** (`@plitzi/sdk-server`, `@plitzi/sdk-mcp`, `@plitzi/plitzi-sdk`,
    `@plitzi/plitzi-builder`, `@plitzi/sdk-elements`, `@plitzi/sdk-shared`): each app wrote its declarations with its own
    `dts({ exclude })`, and the ones that left the tests out of it shipped a `.test.d.ts` beside their modules — 148 in
    sdk-server alone — and the base config let a `.bench.d.ts` through. Every `dts()` now excludes
    `'**/*.(test|bench).(ts|tsx)'`, and `yarn check:dist-exports` (CI, after `build:prod`) fails a build of any published
    package that holds one.
  - **`@plitzi/plitzi-builder` depends on `graphql` ^16** (was ^17): Apollo Server — the builder's API — supports only
    16, so a host installing the builder beside it got two copies. The builder uses nothing of 17's.

  ## Elements
  - **A dropdown closes when a link in it is chosen** (`@plitzi/sdk-elements`): a link stops its click from bubbling,
    and the popup listened for clicks on the way up — so no menu of links ever closed, and a click that did reach it was
    cancelled, which would have kept an external link from going anywhere. The popup now hears the click as it goes down
    and lets it through.

  ## CLI
  - **A refused push says why** (`@plitzi/cli`): `space push functions` and the data push read any 409 as "changed since
    your pull" — and the platform also answers 409 when the space has no private bucket to keep its code or data in, so
    a first push to a space with no storage sent its author to pull, which changed nothing. The CLI now names a conflict
    only when the refusal says `version`, and prints the platform's own words otherwise (where to add the bucket).
  - **`create` points at the Academy** (`@plitzi/cli`): its last lines name the docs' Academy,
    `https://docs.plitzi.com/academy`, for whoever is new to Plitzi — and the README the docs themselves.

  ## Builder
  - **A space served by Plitzi has a server, and the builder says so** (`@plitzi/plitzi-builder`, `@plitzi/sdk-shared`):
    whether a space can run its actions and resolve its connectors was read off an SSR _credential_, which only a space
    deployed to a page server of its own has — so every space served at `<space>.plitzi.app` showed "No server-rendered
    deployment" over Server and counted its actions unavailable, while they ran. The deployments now carry what serves
    them (`provider`), and a deployment served by SSR — Plitzi's or the space's — counts.
  - **New Layout saves the layout** (`@plitzi/sdk-schema`): a layout is a root of the pages' tree, added with no anchor,
    and `flatMapOf` found no tree for an empty anchor — so the server refused every new layout, saying it was "already
    added". A root now goes into the pages' tree, and the refusal says which of the two it is.
  - **Settings → Realtime: a space's channels, declared by hand** (`@plitzi/plitzi-builder`): `settings.channels` was
    written only in code or by an agent over MCP, so a space made in the builder could not open a channel. The section
    lists the channels with who may join (anyone, signed-in visitors, visitors with permissions), who may speak (pages, or
    only the server's `Publish On Channel`), presence, a grant, keeping the last message and the two limits — saved only
    when `channelProblems` passes, with what is wrong said under the channel otherwise.

- Updated dependencies [19fbc45]
  - @plitzi/sdk-authoring@0.38.21

## 0.38.20

### Patch Changes

- c7c241a: ## Security

  - **The `Origin` fallback reads the request's own authority before a forwarded one** (`@plitzi/sdk-server`): 0.38.19
    took `X-Forwarded-Host` first, and with no proxy in front a client could send one naming this host on another port,
    making that port's `Origin` this server's own. Now `:authority` or `Host` decide whenever they name the host the
    request is answered as; `X-Forwarded-Host` only when they do not — a host that took its hostname from the header
    (Express's `trust proxy`) trusts the proxy that wrote it. No option to set: what the host resolved says which one it
    believes. The write guard (`crossSiteWrites`), the sign-in's login-CSRF check and `createOriginGuardMiddleware`
    share it.

  ## Server
  - **`ctx.oauth`: OAuth 2.0 for a space's code, any provider** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`): a
    connection is data in `defineFunctions({ oauth: { calendar: { issuer | authorizeUrl + tokenUrl, credential, scopes,
authorizeParams, clientAuth } } })` — an OpenID provider by its `issuer` (endpoints discovered), any other by its
    endpoints; none is known to the platform by name. `ctx.oauth.connect(name, { returnTo, owner? })` answers the
    consent URL (authorization code with PKCE); the platform answers `/fn/oauth/callback` — the one address to register
    with every provider — exchanges the code with the app's id and secret from the named credential, and sends the
    visitor back to `returnTo` with `?oauth=<name>&oauth_result=connected` (or `&oauth_error=`). `ctx.oauth.fetch(name,
url)` writes the token in, renewed before it lapses and once more on a 401, only to `allow.hosts`; `status` and
    `disconnect` (revoked where the provider says). A token is a signed-in visitor's own by default, `{ owner: 'space' }`
    the space's, or a key of the code's own; it is kept in the space's `kv` sealed with a key of the space's that no
    `ctx.sign` reaches, so the code never holds one. In the sandbox, natively and in a space's runtime alike; a plugin's
    functions declare and reach none. Needs `signingSecret`. Runs also carry the `origin` of the request that started
    them (`ctx.origin` of a task context), what the callback address is made of.

  ## Packages
  - **No path a package does not export is written anywhere in the packages** (`@plitzi/plitzi-sdk`,
    `@plitzi/sdk-shared`): two JSDoc comments sent readers to `@plitzi/sdk-authoring/testing`, which is not an entry —
    `inspectRenders` is exported by `@plitzi/sdk-authoring`. `yarn check:specifiers` (in CI after the build) reads every
    `@plitzi/<package>/<path>` the workspace writes — the code, its built declarations, JSDoc, skills and docs — against
    what that package exports, so an import somebody would copy into a project and get `ERR_MODULE_NOT_FOUND` from cannot
    be published again.

  - **The packages that run in Node say which Node** (`@plitzi/sdk-server`, `@plitzi/cli`, `@plitzi/sdk-mcp`,
    `@plitzi/sdk-authoring`): `"engines": { "node": ">=22.18" }`, the floor every project the CLI makes already declares —
    installed on an older Node they now say so, instead of failing on the first API it lacks (`--env-file-if-exists`,
    `--permission`, `Set#union`). The browser's packages declare none: a bundler reads them.

  - **A short render guide, and each part of it alone** (`@plitzi/sdk-mcp`): `renderGuideText` stays the whole guide
    (~30k characters); `renderGuideCore` is a third of it for an agent that counts its tokens — a voice assistant, a small
    model — with the model of a render, the element types, the host's theme and what to do on a refusal, and the address
    of every other section; `renderGuideTopics[topic]` and `renderGuideTopicUri(topic)` (`plitzi://render/guide/repeat`,
    `…/data`…) serve each one, cut from the one text. The MCP server answers them as resources and through `plitzi_read`.

  ## CLI
  - **What Plitzi decided reaches the agent writing a report** (`@plitzi/cli`): `plitzi feedback`'s brief lists what was
    reported and kept as it is — with why, and what to do instead — so a report files it under `changed` as `decided`
    rather than carrying it as open, and the page has that status.

  - **The CLI skill says what `ERR_MODULE_NOT_FOUND` into a `@plitzi` package's `dist` is** (`@plitzi/cli`): an import of
    a path the package does not export — a file rather than its folder — with `plitzi doctor` to name each one and
    `plitzi upgrade migrations --write` to rewrite it.

- Updated dependencies [c7c241a]
  - @plitzi/sdk-authoring@0.38.20

## 0.38.19

### Patch Changes

- 92a9f1b: ## Security

  - **The `Origin` fallback tells the ports apart over HTTP/2 too** (`@plitzi/sdk-server`): a browser that sends no
    `Sec-Fetch-Site` (Safari before 16.4, older webviews) is judged by its `Origin`, compared with the authority the
    request was addressed to. HTTP/2 carries no `Host` header — the authority is `:authority` — and the comparison then
    fell back to the host's NAME, so every port and scheme of it counted as this server's own: what 0.38.18 closed for
    `same-site` stayed open there, over TLS, where a Plitzi server speaks HTTP/2. The authority is now `:authority`,
    `Host`, or the `X-Forwarded-Host` a proxy in front wrote — whichever names the host the request is answered as — port
    included; when none does, the origin is not taken as its own. The write guard (`crossSiteWrites`), the sign-in's
    login-CSRF check and `createOriginGuardMiddleware` share it.

  ## Packages
  - **The server evaluates rules without the query editor** (`@plitzi/sdk-shared`, `@plitzi/sdk-auth`,
    `@plitzi/sdk-elements`, `@plitzi/sdk-interactions`, `@plitzi/plitzi-builder`): every evaluation of a `when` rule
    group imports `QueryBuilderEvaluator` from `@plitzi/plitzi-ui/QueryBuilder/evaluator` — the evaluator alone — instead
    of the `QueryBuilder` barrel, which brings the editor's React components, or `QueryBuilder/helpers`, which brings the
    SQL and MongoDB formatters. `@plitzi/sdk-shared/helpers` reads `get` and `omit` from `@plitzi/plitzi-ui/helpers/lodash`.
    Importing `@plitzi/sdk-server` loads 19 modules of `@plitzi/plitzi-ui` (26 before) and neither
    `class-variance-authority` nor `clsx`, and starts in ~125 ms (~150 before). Needs `@plitzi/plitzi-ui` 1.6.34.

- Updated dependencies [92a9f1b]
  - @plitzi/sdk-authoring@0.38.19

## 0.38.18

### Patch Changes

- b3023c9: ## Security

  - **A page of the same site on another origin is no longer this server's own** (`@plitzi/sdk-server`): the guard
    against writes another page caused (`crossSiteWrites`, the sign-in's login-CSRF check and `createOriginGuardMiddleware`)
    trusted `Sec-Fetch-Site: same-site` — and a site has no port and spans every sub-domain, so another port of the host
    (where `createAuthoringHost` serves pages an agent wrote) or a sibling sub-domain (every space of a platform on one
    domain) could write as if it were the server's own page. Now only `same-origin` (and `none`, a typed URL) is; `same-site`
    is refused 403 `reason: 'foreign'` unless its origin is named (`crossSiteWrites.origins`, `identity.platformOrigins`),
    and the `Origin` fallback compares host and port. In production an app and its spaces are already on different sites,
    so a deployment that works there needs nothing; one that relied on a sibling sub-domain locally names it.
    `createAuthoringHost`'s docs now say to serve on a host of its own — a cookie belongs to a host whatever its port.

  ## Server
  - **An open page takes a new version of its space where it stands** (`@plitzi/sdk-server`, `@plitzi/plitzi-sdk`):
    `server.updatePages(documents, { draft? })` hands the pages showing that space — or that draft — its new documents,
    and each swaps them in place, its state, scroll and focus kept (`replaceSpace` on what the SDK's `render` returns;
    `false`, and the page loads again, for a page with elements the server draws). The development loop of a project uses
    it: a save to the space no longer reloads the open page. `createAuthoringHost`'s `put` over an id that pages show
    hands them the new version and answers how many took it (`updated`), so a page an agent keeps improving is seen to
    grow instead of reloading — no second iframe needed.
  - **`devReload` is `livePages`** (`@plitzi/sdk-server`): the channel the open pages listen on now carries the space,
    not only "load again", and a host that is not developing uses it too. Its address is `/__plitzi/live`; a draft's page
    listens for its own changes alone (`?__pt=`). A plugin swapped where it is drawn stays a development server's
    (`devMode`). `plitzi upgrade migrations --write` renames the option in a project's code (`livePagesOption`).

  ## Packages
  - **`@plitzi/sdk-server` starts in half the time** (`@plitzi/sdk-shared`, `@plitzi/sdk-server`): importing it took
    ~310 ms, ~200 of them `date-fns` — 108 modules nothing on the server uses, brought by `@plitzi/sdk-shared/helpers` —
    and loaded the browser's hooks and contexts of every folder of `@plitzi/sdk-shared` it read, `@plitzi/nexus/react`
    with them. Now ~150 ms (`@plitzi/sdk-shared` 139 → 113 modules, `@plitzi/nexus` 53 → 31). What moved, each
    rewritten by `plitzi upgrade migrations --write` (`movedExports`):
    - the dates — `formatDate`, `formatDateUTC`, `formatFromNow`, `formatUTCToLocal`, `getDurationMs`, `isDate`,
      `isValidFormat`, `parseDate`, `toUnixSeconds`, `SupportedLocale` — from `@plitzi/sdk-shared/helpers` to
      `@plitzi/sdk-shared/dates`;
    - React's bindings to an entry of their own beside each area, as `@plitzi/nexus/react` is: `useDisplayMode`,
      `useElementSize` → `@plitzi/sdk-shared/style/react`; `SchemaContext` → `schema/react`; `PluginsContext` →
      `plugins/react`; `DevToolsContext` → `devTools/react`; `useFlagResolution` → `flags/react` (`flagUserFrom` stays
      in `flags`);
    - `PROJECT_DATA_PREFIX` from `@plitzi/sdk-shared/server` to `@plitzi/sdk-shared/project/paths` — the project's
      layout names, an entry a browser imports too (`@plitzi/sdk-shared/project` stays Node only and re-exports them).
      The theme cookie's helpers (`themeFromCookies`…) are also `@plitzi/sdk-shared/theme/cookie`, still exported by
      `@plitzi/sdk-shared/theme`.

    `yarn check:server-footprint` (in CI after the build) holds what the server's root loads, package by package — Plitzi's
    and every other — to a budget: a heavy library or a folder of hooks coming back fails with what came in.

  ## CLI
  - **`plitzi upgrade migrations --write` writes a file import's new home when it has one** (`@plitzi/cli`): the
    `folderImports` migration of 0.38.17 named every import of a package's FILE and wrote none. It now reads the installed
    declarations with the project's own TypeScript and rewrites each `import` / `export … from` whose every name the folder
    exports under one name — `import usePlitzi from '@plitzi/sdk-shared/hooks/usePlitzi'` →
    `import { usePlitzi } from '@plitzi/sdk-shared/hooks'`, `type` modifiers and aliases kept. What has no one answer is
    said with why (a namespace import, an `import()` or mock, a name the folder does not export, a project with no
    TypeScript). The report says which places `--write` writes (`writable` in `--json`) instead of calling every one
    "yours to change"; a migration now gives each place its own `edit` in place of a whole-file `rewrite`
    (`docs/en/releases.md`).
  - **`plitzi doctor` says an import of a path the installed package does not export** (`@plitzi/cli`):
    `import-not-exported`, an error, at the importing file — what Node otherwise reports at start as an
    `ERR_MODULE_NOT_FOUND` into the package's `dist`, which reads as a broken install rather than a changed API. For a
    `@plitzi` package the fix names `plitzi upgrade migrations --write`; for any other, its `exports`. Asked only of a
    package that is installed.

- Updated dependencies [b3023c9]
  - @plitzi/sdk-authoring@0.38.18

## 0.38.17

### Patch Changes

- 4f8dc37: ## Packages

  - **A library package is imported by its root and its folders, never by a file** (`@plitzi/sdk-shared`, `sdk-schema`,
    `sdk-style`, `sdk-elements`, `sdk-interactions`, `sdk-auth`, `sdk-dev-tools`, `sdk-event-bridge`, `sdk-navigation`,
    `sdk-plugins`, `sdk-variables`): each `exports` is now `"."` and `"./*"`, the latter a folder's `index`.
    `@plitzi/sdk-shared/helpers/isRecord` becomes `import { isRecord } from '@plitzi/sdk-shared/helpers'`, and a default
    export by the name its folder gives it — almost always its file's (`import usePlitzi from '…/hooks/usePlitzi'` →
    `import { usePlitzi } from '@plitzi/sdk-shared/hooks'`). A file-level specifier now fails with `ERR_MODULE_NOT_FOUND`.
    New entries where a folder barrel would have brought more than was asked for: `@plitzi/sdk-shared/project` and
    `@plitzi/sdk-shared/plugins/bundle` (Node only), `@plitzi/sdk-interactions/declarations` (the global callbacks and
    utility specs, without React), and `@plitzi/sdk-elements/elements/declarations`, which now also carries the
    declarations' attribute types and the constants they are checked with. `RuleGroup` is exported by `@plitzi/sdk-shared`
    with the document types that use it. `plitzi upgrade migrations` names every such import in a project, with the folder to
    import it from instead.
  - **`@plitzi/sdk-shared`'s root exports the document types, and only them** (`@plitzi/sdk-shared`): what the package
    does is imported from its folder — `formatDate` from `@plitzi/sdk-shared/helpers`, `ThemeProvider` from
    `@plitzi/sdk-shared/theme`, a GraphQL operation's types from `@plitzi/sdk-shared/network/graphql` — so a module that
    imports a type from the root no longer loads every area of the package.
  - **What one package alone used lives in that package** (`@plitzi/sdk-shared`, `@plitzi/sdk-elements`): the data
    source hooks moved from `@plitzi/sdk-shared/dataSource/hooks` to `@plitzi/sdk-elements/dataSource`
    (`useRegisterSource`, `useResolvedVariables`), and the Apollo links the builder's client is built with into the
    builder.
  - **The builder's panels are an entry of their own** (`@plitzi/sdk-style`, `@plitzi/sdk-variables`,
    `@plitzi/sdk-elements`): the style inspector, the advanced style editor and `BuilderStyleContextProvider` are imported
    from `@plitzi/sdk-style/builder`; the variables' lists and forms from `@plitzi/sdk-variables/builder`; the elements'
    settings panels (`defaultElementsSettings`) from `@plitzi/sdk-elements/builder`. Each package's root keeps what a page
    and a server use — `generateCache` no longer loads the inspector, on a server 227 modules down to 21.

  ## CLI
  - **`plitzi upgrade`'s `renames` part is now `migrations`** (`@plitzi/cli`): what a version changed that a project's
    own source must follow, one file per change in the CLI's `src/migrations/changes/` with the version it shipped in —
    rewritten with `--write` when it has one right answer, said otherwise. The `--json` report carries `migrations` (each
    with its `migration`, `since`, `file`, `line`, `what` and whether it was `written`) in place of `renames` and
    `changes`. The changes of 0.38.0 (`canTemplate` → `canSnippet`, the `*Template` authoring names), 0.38.9 (a
    `formControl` without `required` is optional) and 0.38.12 (`usePlitziServiceContext` → `usePlitzi`) are no longer
    looked for: a project still on one of those versions makes them by hand.

- Updated dependencies [4f8dc37]
  - @plitzi/sdk-authoring@0.38.17

## 0.38.16

### Patch Changes

- 9cfdccb: ## Security

  - **A site's credential reads nothing of the space over MCP** (`@plitzi/sdk-mcp`): the `render` token every published
    page embeds — and a self-hosting `host` key — resolved to a grant naming the space, and the MCP served every read
    under it: the unpublished draft, the change history with who made each change and every value before and after, the
    functions' source, the space's private data, its action documents and connectors. Only an `agent` grant attaches a
    space now; any other is a connection with no space (`plitzi_render` and the public guides), told so in the words
    `NO_SPACE_ATTACHED` already uses. A deployment whose `getGrant` answered other scopes for reading must issue agent
    grants for them.

  ## Agents
  - **`plitzi space watch`** (`@plitzi/cli`): the space read again on every save of `src/space/`, `src/plugins/`,
    `src/data/` or `public/data/`, and only what changed said — what the save did to the space element by element, the
    findings and warnings it brought and fixed (one that only moved down its file is the same one), a save that changed
    nothing, or that the space stopped authoring and why. `--json` is one event a line (`ready`, `pass`, `refused`,
    `error`), for an agent to run in the background instead of `author` and `space lint` after every edit. Each pass reads
    the space in a process of its own (`space watch-pass`, hidden). `space lint`'s reading is `spaceFindings`, shared.
  - **A space's activity, followed** (`@plitzi/sdk-shared`, `@plitzi/sdk-mcp`, `@plitzi/cli`): what happened on a space
    after a cursor — its draft changed (a person in the builder, an agent, the autofix), a version went out, a server
    action failed or was refused — and, with nothing yet, waited for, up to 50 s. One vocabulary,
    `@plitzi/sdk-shared/activity` (`SpaceActivity`, `SpaceActivityPage`, `activityLine`, `isSpaceActivityPage`, the
    limits); the reader's own writes left out and counted (`skippedMine`), `mine` keeps them.
    - **`plitzi_activity { after, wait, limit, mine }`** (`@plitzi/sdk-mcp`), on the new `getActivity` adapter
      (`SSRAdapters`). The listing budget is 78k (was 77k) for it.
    - **`plitzi space activity [--follow] [--after <cursor>] [--mine] [--limit <n>] [--json]`** (`@plitzi/cli`), over
      the platform's `GET /spaces/:spaceId/activity`; `--follow` stays, one page a line with `--json`, and asks again
      when the platform does not answer.
    - **The people in the builder see the agent work** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`, `@plitzi/sdk-mcp`,
      `@plitzi/plitzi-builder`): an agent grant carries the application the member connected (`Grant.client`,
      `StoredSpaceToken.client`, `SSRGrant.client`), and every MCP write `SSRWriteContext.client` — the history's
      `client` for an agent, which was never set. A collaborator may be an agent (`SubscriptionCollaborator.agent`): the
      builder draws it as a robot, names it `Claude · for ana` (`collaboratorTitle`) in the header, on the canvas and in
      its notices. The deployment announces it — Plitzi's joins it on a write, selects what it changed, and lets it go
      after a minute of nothing. `activityLine` names it the same way (`Claude for ana over the MCP, …`), so
      `plitzi space activity` says which application wrote.
    - A tool may declare `documents: false` (`ToolSpec`): the host loads none of the space for it, and passes the call's
      abort signal through `ToolContext.activity`.

  ## Authoring
  - **A file that does not parse is said at its line under any loader** (`@plitzi/sdk-authoring`): `moduleProblem` read
    the first line of the error, and an esbuild transform (tsx, vitest) puts only `Transform failed with 1 error:` there
    — the file, line and what is wrong are on the next. A line of the message that points at a file of the project is
    now the problem (`src/space/hero.ts:139: Expected "}" but found ";"`), the project's root matched as given and as it
    is on disk (`/var/…` and `/private/var/…` on macOS).

  ## Testing
  - **`unusedPort` is chosen where the system never hands one out** (`@plitzi/sdk-server`): it answered a port the system
    had just handed out (`listen(0)`), from the ephemeral range every outgoing connection takes its local port from — so
    another worker's request could take it before the test listened, and CI failed `runtime.test.ts` with `EADDRINUSE`
    (the page server then ends the process). It is a free port below that range now, at random, checked first.

  ## Docs
  - **A self-hosted runtime's endpoints go in `data`**, as 0.38.15 moved them: `docs/en/runtimes.md`, the
    `10-runtime` example and the website still put `served.stage` in `preAuth`, before the cross-site guard.
  - New: `docs/en/activity.md`; `space watch` in `docs/en/agent-tooling.md`'s loop; the CLI README, the CLI skill, the
    generated project's `AGENTS.md`, the MCP guide and README.

- Updated dependencies [9cfdccb]
  - @plitzi/sdk-authoring@0.38.16

## 0.38.15

### Patch Changes

- 6cdd5cf: ## Security

  - **A write another site caused is refused, cookie or none** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`): the page
    server guarded nothing it answers past `/auth` — a server action (`/_action`), a realtime publish, a space's `/fn/`
    route, its runtime's endpoints, the deployment's own `data` stages, the adapter-only `loginPath`, `logoutPath` and
    `exchangePath`. A plain `text/plain` POST from any page open in the same browser ran them, with the visitor's session
    cookie when there was one (`SameSite=None` off this machine) and, in a project nobody signs in to, as whoever holds
    the server's own credentials. Every unsafe request a browser says another site caused (`Sec-Fetch-Site: cross-site`,
    or a foreign `Origin`) is now refused `403 reason: 'foreign'`, saying how to allow it: `crossSiteWrites.origins`
    (with `auth`, `identity.platformOrigins` too) and `crossSiteWrites.paths` for a form other sites post to by design.
    `Authorization`, and callers that are not browsers — webhooks, scripts — pass as before. One rule for this and the
    sign-in check (`crossSiteRequest`, `csrf.ts`). A self-hosted runtime's endpoints now sit where the platform forwards a
    space's — after the auth chain and this guard (`data`, was `preAuth`).

  ## Testing
  - **`page check` and `page shot` anywhere the project is served** (`@plitzi/cli`): `--url <origin>` for a second server
    of it, staging or a deploy, instead of `npm start`'s port; `page check --space <module>` holds the pages to that space
    instead of the project's — an agent's page — authored with `authorIsolated`.
  - **A route with a query is checked as its page** (`@plitzi/cli`): `page check "/?v=2"` matched the query as part of
    the path, found no page, and checked the space's "not found" page in its place.

  - **What an element that chooses its children draws is checked** (`@plitzi/sdk-authoring`, `@plitzi/cli`): with
    `choosesChildren`, the page checks owed none of its children — and checked none of them either: a dashboard drawing
    three panels reported `checked: 1`. Each child it may draw, and what is inside one under no condition of its own,
    now carries `shownWith` (the child it comes with) on its handle: once that child is on screen it and everything
    named in it are owed like the rest of the page, and `checked` counts them. `onScreenIfChosen(handles, page)` lists
    them.
  - **A page that met a server error is looked at once more** (`@plitzi/cli`): `page check` and `verify` failed a page
    for a `500` from somebody else's service having a bad second (`/fn/<space>/weather`), and passed on the next run with
    nothing changed. A page whose requests got a `5xx` is checked again once; its report is the second look, and says
    what failed the first time (`retriedAfter`). A `4xx` fails the same way twice, and is never retried.

  ## Plugins
  - **`useNotify`** (`@plitzi/plitzi-sdk`): a plugin shows the page's notifications — `notify('Deleted 79 recordings', {
appearance: 'danger' })` — the same toasts an `addNotification` step shows, in the space's theme and `notifications`
    look, with no trigger, flow or `window` event of the space's to wire. The step's vocabulary (`NOTIFICATION_PLACEMENTS`,
    `NOTIFICATION_APPEARANCES`, `NOTIFICATION_DEFAULTS`) is one list in `@plitzi/sdk-shared`, read by both.
  - **`appearance: 'danger'` looks like one** (`@plitzi/plitzi-sdk`): it reached the toast library as a type it does not
    know, so a danger notification showed neither the error icon nor the colour `notifications.danger` sets.
    A value a notification does not take — from a flow, or a plugin in plain JavaScript — is set aside by name and said
    in the console, rather than shown as the default in silence (`readNotificationOptions`, `@plitzi/sdk-shared`).
  - **`useServerAction`** (`@plitzi/plitzi-sdk`, `@plitzi/sdk-authoring`, `@plitzi/sdk-interactions`,
    `@plitzi/sdk-server`): a plugin runs one of the space's server actions, awaited —
    `useServerAction<typeof habitDone>('habits-done')({ id })` answers `{ ok, output }` or `{ ok: false, reason, error }`
    — through the `runServerAction` step itself: the same access, refusals, session handling and dev-tools entry.
    `defineAction` keeps the literal types of its `call` way in, so the input is typed by the fields it declares (the
    required ones required); `taskAction` types both ends from the task's `run`, and `FunctionTask<T, R>` takes what
    `run` answers. `CallInputOf` / `CallOutputOf` read them. One operation is one action, never a `case` in one route.
    What a run answers is typed (`ServerActionStatus`): a status the server never uses reads as a run that did not
    complete, never as one that did.
    The key those types ride under (`CALL_TYPES`) is exported, by `@plitzi/sdk-shared` and `@plitzi/sdk-authoring` with
    `TypedActionEntry`, `CallInputOf` and `CallOutputOf`: a package that emits declarations could not write the type of an
    action it exports (`TS4023` on every `export const actions = [defineAction(…)]`).
  - **A plugin is drawn on the server first** (docs): a preference per device belongs in kept state (`keepState`,
    `paintedState`) as a bound prop, never read from `localStorage` while rendering — React discards the whole tree on the
    mismatch, and only in the browser of whoever saved something. `@plitzi/plitzi-ui` is not the page's: a plugin
    importing it bundles its own copy, with its own contexts and its own look. The authoring skill's `plugin-reach.md`
    says what a plugin says and to whom: a notification, another element (an event and the space's flow), a server
    action, shared state, other pages.

  ## Realtime
  - **A channel that retains** (`@plitzi/sdk-shared`, `@plitzi/sdk-server`, `@plitzi/sdk-elements`): declared
    `retain: true` (with `publish: 'server'`, which authoring requires), the server keeps the latest message of each type
    on a topic — said by `ctx.publish` or a flow's `realtime.publish` — and hands them to every page that joins, marked
    `retained`. A page reads them as `<channel>.retained.<type>`, a plugin as `useChannel(topic).retained`, the newest of
    a type holding whichever order they arrive in; `null` forgets a type. Kept in the store the actions' `kv` uses (beside
    the grants, by compare-and-swap), so every replica hands out the same; a topic keeps at most 64 types and 512 KB, and
    a publish past that is refused before anything is sent. State every screen shares is one publish and one binding —
    no kv key, initial read or copy in `state` of the project's own. The fleet store `realtime.grants` is now
    `realtime.kv`.
  - **The MCP writes every field a channel takes** (`@plitzi/sdk-mcp`): `patchSettings`'s channel had no `grant` — which
    the guide taught — nor `retain` or the limits, so an agent could not declare a private channel at all. All are there
    now, and the guide says what `retain` is for and that `channel_<id>.retained` holds it.

  ## Authoring
  - **`plitzi explain` knows every `@plitzi` package installed** (`@plitzi/cli`): a name that was not
    `@plitzi/sdk-authoring`'s (`createServer`, `createJsonAdapters`, `useChannel`) was answered as the project's own code,
    to `grep` in `src/`. It is read from the published types of every one installed, through their re-exports and entry
    points (`@plitzi/sdk-server/handlers`), and a name two packages export — `createServer` is sdk-server's and sdk-mcp's
    — is answered with both.

  - **A space module somebody else wrote, authored where it reaches nothing** (`@plitzi/sdk-authoring`):
    `authorIsolated(file, { timeoutMs })` of `@plitzi/sdk-authoring/node` runs `authorSpace` on it in a process Node's
    permission model holds to reading the module's folder and its packages — no file written, no process started, no
    variable of the caller's environment — kills one that runs too long, and validates what it answers again, so a forged
    answer gains nothing. A refusal comes back as `authorSpace` says it, with the problems as data.
  - **Pages an agent writes, served** (`@plitzi/sdk-server`): `createAuthoringHost({ dir, frameAncestors })` serves each
    space it is handed at an address of its own (`put(space, { id }) → /?__pt=<id>`) as a draft of its one space, kept in
    `dir` across restarts; `drop(id)` forgets one, and anything else answers `404` saying where the pages are.
  - **A space is chosen by host or credential** (`@plitzi/sdk-server`, docs): `getSpaceDeployment` is asked on every
    request, and what a page fetches after it carries nothing of its address but the host — a space chosen by the page's
    query or path lost everything it asked for, and `/_plitzi/space/<hash>.json` answered a bare `404`. The contract and
    the README say so (the README offered "by path prefix"), and that `404` says why.

  - **`plitzi explain on` says how to read what a trigger carries** (`@plitzi/sdk-authoring`): its doc sat above a
    helper, so `explain` printed only the signature. It now leads with `[named('picked', on('onPick')), …('{{ picked.seat
}}')]`, and the CLI skill's plugin section says the same.

- Updated dependencies [6cdd5cf]
  - @plitzi/sdk-authoring@0.38.15

## 0.38.14

### Patch Changes

- 493955a: ## SDK

  - **An embedded space leaves the page's theme alone** (`@plitzi/plitzi-sdk`, `@plitzi/plitzi-builder`): plitzi-ui's
    `Provider` stamps `dark` on `<html>` by default — and, being `light`, takes it off — so every space mounted with
    `themeScope: 'container'` turned the page around it light, and nothing put it back. The SDK and the builder now leave
    the class to their own theme provider (`applyColorModeClass={false}`).
  - **A space inside a space** (`@plitzi/plitzi-sdk`, `@plitzi/sdk-shared`): one drawn inside another — the `plitziSdk`
    element, a plugin rendering one, the builder's canvas — knows it (`render.enclosed`). It is `container` unless it
    says otherwise, wears its theme on its own root and starts from the page's when its own is `system`, keeps its
    stylesheet to its own root (`@scope` — its `:root` palette and `.dark` rules repainted the outer page, its
    `.plitzi-sdk` rule restyled the outer root), writes no `<title>` (`ownsHead`) and no `theme` cookie.
  - **The `plitziSdk` element draws** (`@plitzi/plitzi-sdk`): it rendered in `widget` mode with no page to show, so it
    drew nothing. A widget with no `currentPageId` now shows the page its home address would. And it takes a space's
    documents as well as a key: `offlineData`, bound whole (an `apiContainer`'s answer, a runtime's route, what
    `plitzi_render` returns) or as `offlineData.schema` and `offlineData.style` from two elements — waiting, without an
    error, for the half that has not answered; one that cannot be drawn is said why, in the console and on the canvas.
  - **`<PlitziSdk>` inside a plugin draws** (`@plitzi/plitzi-sdk`): it mounted a router of its own inside the page's, and
    React Router refused it — `routing: 'memory'` or not. A space inside another is a widget: `raw` becomes `widget`
    there, one page and no router (a frame of its own, `iframe` or `shadow`, is left as asked).
  - **A space inside another is as tall as what it holds** (`@plitzi/plitzi-sdk`): its root was `min-h-screen`, as a
    space that IS the page is, so a card of three lines drawn in a panel took the window's height.
  - **`<PlitziSdk.Plugin component>` takes a component with its own props** (`@plitzi/plitzi-sdk`), as `render()`'s
    plugins do: typed `ComponentPluginFC`, it refused any component that read its attributes.
  - **An edited page keeps its address in step** (`@plitzi/plitzi-sdk`): the routes are built from the pages' own
    elements, and those were read again only when the list of pages changed — an edit to one page (its slug, its flag)
    leaves that list the same, and the routes kept its old address until something else rebuilt them.
  - **Packages declare only what they use** (`@plitzi/sdk-dev-tools`, `@plitzi/sdk-shared`): `@plitzi/sdk-plugins`, which
    the dev tools no longer import, and `terser`, which no build here runs, are no longer dependencies.
  - **An edited page keeps its route up to date** (`@plitzi/plitzi-sdk`): the routes are built from the pages' own
    elements, which were read again only when the list of pages changed — an edit to one page (its slug, its flag) left
    the list the same and the route at the old address. They follow every edit to a page now, and stay the same object
    while no page changes.
  - **`@plitzi/sdk-dev-tools` no longer depends on `@plitzi/sdk-plugins`**, which nothing in it imports.
  - **A dropdown's menu opens inside a card that lifts or clips** (`@plitzi/sdk-elements`, `@plitzi/sdk-shared`): drawn
    inside the dropdown, an ancestor with a `transform` — a card lifting on hover — made itself the containing block of
    the menu's `position: fixed`, and one with `overflow: hidden` cut it off: the menu opened and nobody saw it. The open
    menu and its backdrop are drawn at the space's root (`spaceRootOf`, `@plitzi/sdk-shared/helpers/spaceRoot`); a
    style written for the popup by an ancestor's selector no longer reaches it — its own classes do.
  - **A copy button says when it could not copy** (`@plitzi/sdk-elements`, `@plitzi/sdk-shared`,
    `@plitzi/sdk-interactions`, `@plitzi/sdk-variables`, `@plitzi/sdk-dev-tools`): a page not served over https has no
    clipboard — a phone opening a development server by its address — and a code block's "Copy" threw there. It reads
    "Not copied", and says why. `clipboardWriter` and `copyText` (`@plitzi/sdk-shared/helpers/clipboard`) are the one
    check, the `copyToClipboard` step's too.

  ## Authoring
  - **`plitziSdk` is authored like any element** (`@plitzi/sdk-authoring`, `@plitzi/sdk-elements`): its declaration moved
    to `@plitzi/sdk-elements` beside the others, so it has a factory — `plitziSdk({ id, bind: { offlineData: 'view.data'
} })` —, its attributes typed, and `plitzi explain` knows it.
  - **A binding may write part of an attribute** (`@plitzi/sdk-authoring`): `offlineData.schema` writes into
    `offlineData`, as the runtime always did; authoring refused it as an attribute nothing reads.
  - **`choosesChildren`** (`@plitzi/sdk-shared`, `@plitzi/sdk-authoring`): a plugin that shows only some of the elements
    put inside it — a dashboard's panels, a wizard's step — says so in its declaration, and the page checks owe none of
    them on screen; what it draws is still read by the checks of the whole page (images, sideways scroll, legibility).
    `verify` was red on every such page.

  - **A page says how the document scrolls** (`@plitzi/sdk-elements`, `@plitzi/sdk-authoring`, `@plitzi/sdk-mcp`):
    `documentScroll: 'locked'` holds the document still while the page is open — a dashboard or a board used with a
    finger, where the whole page was dragged and bounced back though nothing in it scrolls — and `'noBounce'` keeps the
    scroll without the rubber band or pull-to-refresh. The page draws the rule itself, so it is in the server's HTML and
    leaves with the page; never inside a widget, a space drawn in another, or the builder's canvas. A Settings select,
    `PageSpec.documentScroll`, `upsertPage`'s `documentScroll` (`null` undoes it) and the page read; an unknown value is
    refused (`attribute-value`). `upsertPage` is now held to the lint of the page it writes, as element writes are.

  ## MCP
  - **`@plitzi/sdk-mcp/render`** (`@plitzi/sdk-mcp`): `plitzi_render`'s widget render on its own — no MCP server, no SSR,
    no OAuth — for a project whose own agent draws in its own pages: `render`, `renderWidgetShape` to declare it as a
    tool, `renderGuideText` for the agent. `base`, the style of the project's space, brings its tokens, classes and fonts
    to the widget.

  ## Server
  - **`publicUrl` says where people reach the server** (`@plitzi/sdk-server`): it was `http://127.0.0.1:<port>` whatever
    the server was. It is `https` once `serverOptions.tls` gives it a certificate, and this machine's network address
    with `HOST` open to the network (what a tablet opens, what an OAuth provider sends it back to); `PUBLIC_URL` still
    wins. The network addresses it prints say `https` too.
  - **A server serving TLS reaches itself** (`@plitzi/sdk-server`): with a local certificate (mkcert) Node trusts nothing
    the browsers were told to, so a runtime calling its own MCP failed. Its requests to its own address now connect to its
    listener and are taken when it presents exactly its certificate (`reachOwnServer`, exported from `/runtime`).
  - **A runtime reads compressed answers again** (`@plitzi/sdk-server`): the dispatcher `reachOwnServer` (and the
    platform's `reachSpaceInside`) installs reached every other host with an undici connector that offers HTTP/2, and an
    answer that came back over h2 reached Node's `fetch` without its `content-encoding` — every API that compresses read
    as Brotli bytes. Other hosts are reached over HTTP/1.1 now, as Node's own `fetch` reaches them.
  - **A project's server serves HTTPS from `.env`** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`): `TLS_CERT` and
    `TLS_KEY`, the certificate's and the key's paths — what `plitzi cert` writes — with no code of the project's;
    `serverOptions.tls` still wins. A network address the certificate does not name is said at boot, the machine's
    `.local` name is printed among the addresses when it is named, and a server on loopback alone says how to open it to
    the network.
  - **A session survives a phone on the Wi-Fi** (`@plitzi/sdk-server`): a private network address (`192.168.…`, `10.…`,
    Tailscale's `100.64/10`, IPv6 unique- and link-local) and a machine's mDNS name (`studio.local`) get the local
    cookie profile — `SameSite=Lax`, no `Secure`, no `Domain`. They got `SameSite=None; Secure`, which a browser drops
    over http: nobody could sign in from a tablet. A deployment's own `.local` sub-domains (`app.example.local`) keep the
    strict profile.
  - **Hiding the dev tools on a server over HTTPS hydrates** (`@plitzi/sdk-server`): a server with a certificate speaks
    HTTP/2, which sends no `Host` — only `:authority` — and the cookies named for the origin's port (the dev tools'
    `plitzi_debug_<port>`, forced flags, painted state) were looked for without it. Shift+F12 hid the dev tools in the
    browser, the server rendered them back, and the page failed to hydrate. Every one is read off `requestAuthority`.
  - **A rebuild of plugins says it finished** (`@plitzi/sdk-server`): bundles removed under a running server (`tmp/`
    deleted) were each a warning, "rebuilding…", and their "ready" at a level a project's terminal does not show. It is
    one episode now: said when noticed, and again when the last is built — how many, how long, which failed.
  - **`tmp/dev-server.json` records the scheme** (`@plitzi/sdk-server`): `url` is `https` with a certificate, and the
    file adds the network addresses and the `publicUrl`.
  - **`public/` is asked about every time** (`@plitzi/sdk-server`): it was cached for an hour — a `.js` or `.css` in it
    for a year, `immutable` — so a file a project rewrites while it runs arrived stale. It is `no-cache` now, answered
    `304` by its `ETag` while unchanged; `immutable` stays for what is versioned (the SDK, the plugins).

  ## CLI
  - **`check`, `shot`, `verify` and `visual` find a server on HTTPS** (`@plitzi/cli`): they rebuilt
    `http://127.0.0.1:<port>`, so a project serving a certificate had no page checked. They read the URL `npm start`
    recorded, and take a local certificate on this machine only. A project's `playwright.config.ts` comes from
    `plitzi upgrade`.
  - **`verify` runs the project's tests** (`@plitzi/cli`): a step `test`, after the lint, when `package.json` has a
    `test` script.
  - **`tsconfig.json` is the project's** (`@plitzi/cli`): the compiler options moved to `plitzi/tsconfig.base.json`, which
    the CLI keeps up and `tsconfig.json` extends — so a folder of the project's own (`scripts/`, `tools/`) goes in its
    `include` without changing a file of the CLI's. `plitzi doctor --fix` makes an older `tsconfig.json` extend it,
    keeping only the options the project changed.
  - **`doctor --fix` and `upgrade` write as the project's Prettier does** (`@plitzi/cli`): a repaired `tsconfig.json` or
    `package.json` left `verify`'s format step red.
  - **`upgrade` renames `usePlitziServiceContext`** (`@plitzi/cli`): with `PlitziServiceProvider` and
    `PlitziServiceContextValue`, renamed in 0.38.12 with no alias — import, use and the module path that named it.
  - **`skills update` compares every file** (`@plitzi/cli`): only `SKILL.md` was, so a change in a reference alone was
    "up to date".
  - **`NOTES.md`, the project's notes for agents** (`@plitzi/cli`): `AGENTS.md` and `CLAUDE.md` are the CLI's and
    `upgrade` replaces them, so what a project's own sessions had to know had nowhere to live. `CLAUDE.md` imports
    `NOTES.md`, `AGENTS.md` sends every agent to it, and nothing the CLI does touches it; `doctor --fix` writes one for
    a project that has none.

  - **`start:dev-inspect`** (`@plitzi/cli`): a server project's `start:dev` with Node's inspector open on
    127.0.0.1:9229, so a debugger (VS Code, `chrome://inspect`) attaches to the server, and again after each restart.
    `plitzi upgrade` adds it; `plitzi runtime add` has it restart on the runtime too.
  - **`plitzi cert`** (`@plitzi/cli`): HTTPS while developing, for a phone or a tablet on the Wi-Fi — over http its
    browser gives a page no microphone, camera or clipboard. A certificate from mkcert's local authority for this machine,
    its network addresses and its `.local` name, in `tmp/tls/`, named in `.env`; what to install on the phone, said.
  - **A browser project opens to the network** (`@plitzi/cli`): its `vite.config.ts` reads `HOST`, `TLS_CERT` and
    `TLS_KEY` from `.env`, as a server project does, and writes `tmp/dev-server.json` — the port Vite took and the scheme
    — so `page check`, `page shot` and `visual` find it on another port or over HTTPS. `plitzi upgrade` brings it.

  ## Docs
  - **Two plugins share through `state`** (`@plitzi/sdk-authoring` skill): each plugin is a bundle of its own, so a module
    both import is two copies, and what one keeps there the other never sees.
  - **`verify --help`** names the project's tests among its steps.

- Updated dependencies [493955a]
  - @plitzi/sdk-authoring@0.38.14

## 0.38.13

### Patch Changes

- v0.38.13
- Updated dependencies
  - @plitzi/sdk-authoring@0.38.13

## 0.38.12

### Patch Changes

- 1301338: ## Builder

  - **Icons in the canvas again** (`@plitzi/plitzi-builder`): the canvas inlined the SDK's Font Awesome sheet into its
    `<style>`, where the sheet's `url(webfonts/…)` resolved against the editor's URL — a `srcdoc` frame takes it as its
    base — so every icon was a 404 under `/spaces/<space>/webfonts/` and drew as an empty box. Only the Vite dev server,
    which rewrites the URL, hid it. The canvas and the element preview now link the sheet from where the host serves it:
    a new prop, `sdkIconsStylePath`, the one the host already gives the pages it renders
    (`/sdk-assets/plitzi-sdk-icons.css` for sdk-server). Absent, the canvas links no icon sheet.

  ## Plugins
  - **A plugin's other elements, hosted by `custom`** (`@plitzi/sdk-elements`): `custom({ renderType: 'jamDisc' })` on a
    space with a plugin installed whose main element is another (`plitzi plugin pack` of several folders: the first is the
    plugin, the rest go in it) rendered "Custom Component jamDisc Not Found" — the page registers only the plugin's main
    element, and a `custom` host looked nowhere else. It now loads the type from the installed plugin that packs it, as
    an element of the type itself always did, so the two ways the docs give to place a plugin's element are the same
    everywhere: in a project `plitzi create` wrote, and once the project is on Plitzi.
  - **One way to place a plugin's element** (`@plitzi/sdk-authoring`, `@plitzi/cli`, docs): from its declaration,
    `const seatPicker = defineElement(declaration)` then `seatPicker({ id, … })` — typed by what it
    declares, and the element the builder adds when somebody drops it. The welcome space `plitzi create` writes, the
    plugin package's preview, `plitzi plugin add` and `plitzi explain` all write it so (the template's
    `PluginHostOptions` now takes the plugin's `type` and `declaration: { from, attributes? }`; `custom`/`element` hosting
    is gone). `pluginFolders(folder)` (`@plitzi/sdk-authoring/node`) reads each plugin with the folder it is in;
    `pluginDeclarations` is built on it. A `custom({ renderType })` naming a plugin the space was handed the declaration
    of is offered the declaration instead — suggestion `plugin-custom-host`. `custom` stays for a component registered
    by name with no declaration. The skills, the CLI README, the MCP guide, `docs/en` and the website say the same.
  - **`definePlugin`** (`@plitzi/sdk-authoring/plugin`, a new entry of 3 KB with nothing else in it): a plugin's
    declaration written from what only it can say —
    `definePlugin<SeatPickerAttributes>()({ type, label, attributes, triggers, callbacks })` — and every other field
    at the default all plugins share (the builder's gestures, the catalogue entry, each attribute bindable, an empty
    style). It answers the whole declaration, branded with its attributes, so `defineElement(declaration)` is typed
    without a generic. `plitzi plugin add` and `create --plugin` write declarations with it (about a third of the lines).
  - **`usePluginTrigger(declaration)`** (`@plitzi/plitzi-sdk`): fires a plugin's declared event on its element — the
    event name and what each hands a flow typed off the declaration's `preview` — on a live page only. The hook every
    plugin wrote for itself (and `plugin add` generated as `use<Name>Events`) is gone from the scaffold.
  - **Attributes as the types their defaults are** (`@plitzi/sdk-elements`): a plugin's attribute bound from text — a
    state, a row, a channel message — reaches its component as the number or the flag its declared default is (`'112'`
    as 112, `'true'` as true). A plugin no longer types its props `number | string` and parses them.

  ## Server actions and functions
  - **Task params with rules** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`): a task declares `required`, a text's
    `maxLength` and a number's `min`/`max`, and the runner refuses a call that breaks any of them — every rule broken at
    once, in the words the page shows (`Title is required; Seconds is at most 300`) — before the code runs. A `text` param
    bound to a number arrives as its digits. The manifest keeps the rules, so the platform's sandbox checks the same.
  - **`taskAction(task, { trigger })`** (`@plitzi/sdk-authoring`): the action that runs one of the space's tasks and
    answers its result, derived from the task — its id (`<namespace>-<action>`), name, description and input (the task's
    params, once). An action of more than one step is still `defineAction`.
  - **`ctx.rateLimit(bucket, { …, refuse })`**: past the limit the call is refused with those words instead of answering
    `allowed: false` for the code to check — natively and in the sandbox.

  ## Authoring
  - **`runServerActionOrNotify(id, params, fallback)`**: a server action run and the notice the visitor reads when it
    fails — the action's own refusal, or the fallback — as two steps to spread into a flow.
  - **`repeated-shape` reads what copies bind**: copies whose bindings read their data in different forms (a count, a
    total of a quota) and copies holding a provider resolved on the server (found by its own id) are no longer offered
    as one component.
  - **`element-color-inherited`** (suggestion): `elements` giving a heading, a text, a link… `color: inherit` or the
    page's own colour. **A link inherits the page's colour** (`@plitzi/plitzi-sdk`, `@plitzi/sdk-elements`) rather than
    holding the SDK's grey — the same by default, and the space's palette inside a card that is a link. The template
    every space starts from writes its colours once, on the page.

  ## Fixes
  - **A dialog opened with an id** (`@plitzi/sdk-elements`): `openDialog('dialog', '{{ row.id }}')` reads the id as its
    `content`, as `openModal` already did — a numeric id parsed as the number and the dialog's bindings read nothing.
  - **A select's chevron** (`@plitzi/plitzi-sdk`): a drawn chevron in the field's own colour, sized by its type, in place
    of the `▼` glyph — and laid out in the box, so it ends where the box's padding begins whatever that padding is, and
    the chosen option stops short of it instead of running under it. A disabled select's is faded.
  - **Every element has its settings** (`@plitzi/plitzi-builder`, `@plitzi/sdk-elements`): the builder found none for
    `tabContainerHeader` (registered under a misspelt type), `themeToggle`, `dropdownPopup`, `loading` and `notFound`.
    The theme toggle's panel sets its mode, its labels and whether it offers "System"; the registry is typed by element
    type and must hold one for each.
  - **A plugin's panel** (`@plitzi/cli`): `plitzi doctor` warns of a plugin with no `Settings.tsx`, or one its entry never
    passes as `pluginSettings` (`plugin-settings-missing`); the example `create` writes has its panel, as every element
    `plugin add` writes does, and the panels it generates are laid out as the project's Prettier lays them out.
  - **A refused or failed run reaches `onFlowError` in every mode** (`@plitzi/sdk-interactions`): an awaited server
    action the server refused fired no `onFlowError` on the element that started it, as `detached` and `stream` ones do
    — a board rolling its edits back on a refusal never did; and a run answered `status: 'failed'` fired `onFlowEnd`
    (detached) or nothing (awaited) rather than `onFlowError`.
  - **A source renamed** (`@plitzi/sdk-shared`): the binding picker lists a provider, a form or a modal by the name its
    element has now, not the one it had when it mounted.
  - **A text's words in the builder** (`@plitzi/sdk-elements`): a `paragraph`, `text` or `heading` whose `content` is
    `0` shows `0` while editing too, not its placeholder; one bound to nothing shows nothing rather than `null`.
  - **Built-in declarations** (`@plitzi/sdk-shared`): `elementDeclaration` fills in what every element shares — the
    builder's gestures, Plitzi's catalogue entry, a visible element with no bindings, its style named by its label —
    from the defaults `definePlugin` uses; each element's declaration says only what is its own (a third of the lines).

  ## Typed for plugins and hosts
  - **`usePlitzi()` and `PlitziProvider`** (`@plitzi/sdk-shared/hooks/usePlitzi`, `@plitzi/plitzi-sdk`): what were
    `usePlitziServiceContext()` and `PlitziServiceProvider` (and `PlitziServiceContextValue`, now `PlitziContextValue`),
    holding only what the host rendering a space knows — `settings`, `root`, `utils`. Its `contexts` and
    `customContexts` are gone: every context it carried is a shared one already, imported from its own module
    (`@plitzi/sdk-interactions/InteractionsContext`, `@plitzi/sdk-shared/network/NetworkContext`…), and
    `PluginsContext` moves to `@plitzi/sdk-shared/plugins/PluginsContext` beside the others.
  - **`InteractionsManagerApi`** (`@plitzi/sdk-shared`): the interactions manager as everything outside
    `@plitzi/sdk-interactions` reaches it, declared where every package can name it and implemented by
    `InteractionsManager`, so `use(InteractionsContext)` is typed — `interactionTrigger`, `createChildManager`… — where it
    was `any`.
  - **`getPathsFromObject`** (`@plitzi/sdk-shared/helpers/utils`), spelt right; `getPathsFromObeject` is gone.
  - **`ElementWords` places itself** (`@plitzi/sdk-elements`): `contentPlacement` and the element's children, so a button
    and a link write their words once.

- Updated dependencies [1301338]
  - @plitzi/sdk-authoring@0.38.12

## 0.38.11

### Patch Changes

- cadf70a: - **`server.cache.invalidate` drops what a page is rendered from** (`@plitzi/sdk-server`): the pages, the RSC answers
  and the schema data they are rendered from go together. It dropped the pages alone, and the next request rendered
  the same page again from the schema still cached under the same key — a publish that invalidated the space changed
  nothing until the schema's TTL ran out. `clear()` and `size` cover the three. A filter on `hostname` drops the schema
  data too, which belongs to no one host. `server.cache` is `null` only when nothing is cached (`cacheTtlMs: 0` and
  `rsc.cacheTtlMs: 0`).

  ## Style inspector
  - **Finds a property** (`@plitzi/sdk-style`): a search above the categories narrows them to the ones that edit what was
    typed — a CSS name in any order of its words (`border radius` finds the four corners), a category's title, or a
    common word for it (`bg`, `rounded`) — opens them, and shows the advanced rows when the match lives there. Escape
    clears it. The categories' properties live in one list (`categoryKeys.ts`) that the dots, the advanced hint and the
    search all read.
  - **Rows that fit**: a section with more than two controls puts its label above them and lays them out in as many
    columns as the panel is wide, instead of one row where every label was cut (`Appearan…`, `Cell Spaci…`, the five
    scroll-snap controls). A row's label column is 80px.
  - **Where a value comes from, said quietly**: the label's tint keeps its four meanings — set here, from a token, bound
    to data, inherited — without the solid blocks of colour; hovering says which (an inherited one names its selector and
    breakpoint) and that a click resets it, the click shows it by striking the label through. The footer's info icon
    holds the legend, and its arrow folds every category.
  - **What is being edited**: an "Editing … › Hover" line under the pickers whenever the rules being written are not the
    selector's plain ones, with a button back to them. Ancestor, pseudo-element and condition fold behind a toggle —
    never while one is in use.
  - The class being edited is the panel's one strong mark (violet), the element's type defaults a softer one; the tools'
    tabs fit the panel and are reachable from the keyboard.

  - **Lists edited in a popover, all alike**: box and text shadows, transforms, transitions and filters share one row
    (the CSS it writes, a swatch, a remove button) and one popover (a title, a close button, Escape, the focus moved
    into it). What none of them could read is now kept and edited as text instead of being replaced with a default — a
    token for the whole value, `drop-shadow(…)`, `url(#…)`.
  - **Values read the way CSS writes them**: a shadow with two, three or four lengths and its color on either end;
    `rgba(…)` inside text shadows and filters no longer split; negative shadow offsets accepted; a transition with any
    of its parts left out; brightness, contrast and saturation past 1. Transition presets are written as CSS — the
    preset names (`easeInQuad`) made the browser drop the whole declaration — the curve can be dragged into one of your
    own, and the preview stops with the editor. `font-color` (not CSS) became `color`.
  - **Background layers keep what they hold**: a repeating gradient (now a switch), a radial gradient's explicit size, a
    token or `image-set()` as a layer (a "Custom (CSS)" layer), a one-value position read as CSS reads it (`20%` is
    `20% center`), lists shorter than the layers repeated as CSS repeats them, an unset repeat read as tiling, two-position
    stops, negative angles — every one of them was rewritten on the next edit of any layer. Defaults are no longer
    written back, and "Token values" no longer bakes resolved tokens into the layers.
  - **A layer's editor in two halves** — what it draws, then where it goes (size, position, tile, attachment, clip,
    which now offers `text`). The gradient's stops sit on one bar, each a handle that drags or moves with the arrow keys;
    the stop's color and position below it. Previews and swatches resolve the space's tokens.
  - Spacing tells margin (dashed, outside) from padding; Border's sides are labelled and readable in the dark theme; a
    class's menu says what each action does to whom; the Style Manager opens at a size that holds both columns.

  ## Builder
  - **Shortcuts**: `?` shows every shortcut the builder answers to — the same list the "Nothing selected" card teaches
    from — and ⌘\ / Ctrl+\ hides both side panels for the canvas alone and brings back the ones that were open. Both
    work with the canvas focused.
  - **Panels keep their width**: each side panel opens at the width it was left at; the right one starts at 380px.
  - **Text no smaller than 11px** across the builder's panels (it went down to 10px in fifty places).

  ## Realtime
  - **A page hears what it sent when it asks to** (`@plitzi/sdk-shared`, `@plitzi/sdk-server`, `@plitzi/sdk-elements`):
    `publishOn('room', 'react', data, { echo: true })`, `useChannel().publish(type, data, { echo: true })` and the
    channel's `publish` callback (`echo`) hand the message back to the page that sent it too, once the server took it —
    stamped like everyone's, with `echo: true`, its `from` the channel's `me`. Without it a page still never hears its
    own messages, and the docs said "every page on its topic hears it": they now say every OTHER page. Presence never
    echoes.
  - **A topic is opened only once it names one** (`@plitzi/sdk-elements`): `useChannel` — and so the `channel` element —
    opens a topic only when a channel of the space covers it, by the same `matchChannel` the server decides by. A topic
    written from data that has not arrived (`room:` while its provider loads, or its template still as text) asked the
    server for both, was refused with a 403 and a console error on every load, and is now waited for.
  - **Pages that watch** (`@plitzi/sdk-server`, `@plitzi/cli`): a connection whose page carries the `plitzi-observer`
    cookie hears its topics and says nothing on them — no `$join`, no presence, its publishes taken and dropped.
    `page check`, `page shot` and `verify` load pages that way, so checking a live site is no longer a visitor walking
    into a room (`X walked in`, a member more in every picture). `--presence` takes part as a visitor does.

  ## Authoring
  - **`template-in-value`** (refused): a `{{ }}` inside an attribute that is an object or a list — a provider's
    `input`, a list's `items`, a plugin's settings — is never evaluated: only an attribute that is text is interpolated,
    and the page server reads attributes as saved. A provider's `input` also replaced the route param of the same name
    the action was already given, so `input: { room: '{{ navigation.routeParams.room }}' }` reached the task as `""` and
    the page answered 404; its refusal says the action is handed the page's route and query params already. Anything
    else is a binding on the attribute. `mockData`, a sample, is not held to it.
  - **Rules on top of a class need no `id`** (`class: [card, { gap: '6px' }]`): they are named after the id the element
    is given, written or not. `modifier-without-id` is gone; a one-off tweak no longer needs a name nothing reads.
  - **Typed list rows have `inTemplate`**, as untyped ones do, and `bindTemplate`, `visibleWhen`, `hiddenWhen` and
    `variantFrom` take a typed source's path as well as a name: turning a list typed broke every template of its rows.
  - **`when({ field, operator: 'empty' })`** takes no `value` (nor `notEmpty`), as flows.md recommends; it did not
    type-check.
  - **Data-driven colours**: a style binding on a custom property (`{ to: '--who', category: 'style' }`) is written as
    named — it was camel-cased into `who` — so a class reads `var(--who, var(--muted))`. A style binding's value carrying
    `;` or braces is not written: the page server writes inline styles as text, and such a value added declarations of
    its own. `binding-target-unknown` on `style` or a CSS property says to bind it in the `style` category.
  - `unknown-attribute` for `decorative` on an `svg` or a `fontAwesome` says what it means: without a `label` it is
    already hidden from screen readers.

  - **A folder nobody declared says where to declare it**: `folder-undeclared` (a page, a layout, a folder's parent)
    ends with `pageFolders: [{ id, name }]` on the space, and with the line of the `pageFamily` that wrote the page. A
    folder starts its pages' addresses (`/docs/quickstart`), so a misspelt one is never declared on the author's behalf.
    The skill's `pageFamily` example declares its folder.
  - **A tag is an element**: a `subType` this element has not but another has — `container({ subType: 'ol' })` — names
    that element (`list({ subType: 'ol' })`) instead of the value two letters away (`dl`). Read off the elements'
    declarations, for every element and tag.
  - **A `pageFamily`'s body is written once**: `repeated-shape` and `repeated-on-pages` no longer count the same part of
    each page of one family as copies — they were offering a component for exactly what the docs recommend. Copies within
    one page, or across pages written one by one, are still offered.
  - **Colour emoji are not text to `page check`**: a character painted in its own colours (🎲, `❤️`, a keycap, a ZWJ
    sequence) is left out of the contrast measure, which compared `color` with the tile behind it and failed `verify`
    in the theme whose text colour was close to the tile. A symbol drawn as text (✓, ★) is still measured.

  - **`declared-callback-target`** (refused): a value beside `on` in `declaredCallback(…, { on, date })` — written as
    `openModal`'s target reads — was read nowhere, and the step ran without it. Refused, with the `params` it goes in
    (`{ on: 'calendar', params: { date } }`) and whether it is one of the callback's declared params.
  - The skill's list rows show the typed form beside the untyped one: with `items` typed by a sample, `r.item` is a path
    (`from: r.item.title`), not text to put in a template string.
  - **`slot-not-class`** (refused): rules written in place in a slot — `slots: { error: [fieldError, { color }] }`, past
    the type in JavaScript or a spec rebuilt from JSON — were taken for a declaration with no rules, and `authorSpace`
    failed later with `Cannot read properties of undefined (reading 'desktop')`, naming nothing. Refused where the slot
    is written, naming the slot and the element, with the `styles()` declaration to hand instead.

  ## CLI
  - **`page shot --click` (and `--clip`, `--wait-for`, `--scroll-to`, `--steps`) takes any selector**: a value that is
    not an element's name (letters, digits, `-`, `_`) is a selector, CSS or Playwright's own (`button:has-text("Orbit")`).
    It was wrapped as a name, and an invalid selector ended the command with Playwright's stack trace; it is now refused
    with the reason.

  - **`plitzi functions add <package>`**: a package the functions use comes with them, as a function carries its
    dependencies. Installed in the project, it is bundled (web APIs only, minified, its licence kept) into
    `src/functions/vendor/<package>.js`, with a `.d.ts` re-exporting the installed package's types, imported as
    `./vendor/<package>.js` and pushed, built and run with the rest — nothing is resolved anywhere else, so the builder,
    the sandbox and the push are unchanged. A package that reaches Node (`fs`, `node:*`) is refused, naming what it
    reached; one past the functions' 1 MB is too; one that reads `process`/`Buffer` is warned about. The build's refusal
    of a package import now names the command.
  - **`page shot` targets**: a bare word is an element's name, or — no element named so — a tag (`textarea`); resolved on
    the loaded page for `--click`, `--clip`, `--scroll-to`, `--wait-for` and `--steps`. In `--steps`, `type` takes a
    quoted element with spaces (`type ".panel textarea" hola`) — it was cut at its first space and typed the rest — and
    fails when the click leaves no field focused, rather than sending the keys to the page's shortcuts.

  ## Server
  - **`server.listen()` resolves once the port answers** (`@plitzi/sdk-server`) — in a fleet, once the first worker
    does. `serveProject` writes `tmp/dev-server.json` and says `pages on …` after it, not on the line after `listen`:
    for about 0.4 s a tool trusting the line (CI, Playwright's `webServer`, `page check`) was refused. A port it cannot
    take still ends the process, or goes to `onListenError`, and the promise is then never resolved.
  - **Runs set for later** (`@plitzi/sdk-server`, `@plitzi/sdk-shared`, `@plitzi/sdk-authoring`, `@plitzi/plitzi-builder`):
    a turn that runs out, a bot's move, a hold that lapses — one run starting one of the space's actions in N seconds,
    whether or not a page is still open. The action says it may be with a **`later` trigger** (no access rule: the run
    that set it was let in); a flow sets it with `flow.later { action, in, input, key }`, a function with
    `ctx.later({ … })`, and `flow.cancelLater` / `ctx.cancelLater(key)` drops it. A `key` names it: set again under the
    same key, the one still waiting is replaced — the newer of two set at once, on every replica — and a running one is
    left. It is a job of the queue schedules use: due by the store's clock (0 s to 30 days, about a second late at most),
    once across replicas, retried, shown in Automations → Queue. Refused before anything is queued, with why: no `later`
    trigger, one switched off, a time out of range, a key that is not one, a server with no jobs. A plugin's functions
    set none. `ActionJobQueue` gains `cancelPending({ spaceId, key, olderThan? })` and jobs a `key`: the memory, Mongo
    and MySQL queues implement it, and the shared contract tests it. **MySQL**: `action_jobs` gains `job_key` (and the
    `action_jobs_key` index), added on first use; with `createTables: false`, run that statement of
    `mysqlJobSchemaUpgrades()`. A queue of a deployment's own implements `cancelPending` (`09-schedules` shows one).
  - **A project's `kv` file has one holder** (`@plitzi/sdk-server`): `createFileKv` takes `<file>.lock` with its pid;
    a second process — another `npm start`, a `--watch` left running — is refused, naming the first (`the server of
"orbita", on port 8080`) instead of both writing their whole map over each other's changes, and a lock whose process
    is gone is taken over. `close()` writes what is pending and lets go. A server with `workers` opens the file once, in
    the primary, and its workers reach it through the fleet (`fleetKv`): each used to open a copy of its own.
  - **A self-hosted project's credentials** (`@plitzi/sdk-server`, `@plitzi/cli`): `serveProject` answers
    `getCredential` from `PLITZI_CREDENTIALS` in `.env` — one JSON object, credential id → its keys — so
    `ctx.fetch({ credential })`, a connector and an `http.request` step work on the project's own server, not only in
    `functions dev`. The same variable for both (it was `PLITZI_FUNCTIONS_CREDENTIALS`, read by the CLI alone); a value
    that is not that object is refused with how to write it, instead of every credential going missing.
  - **`HOST` beyond loopback says where to open it**: with `HOST=0.0.0.0`, `serveProject` prints the machine's network
    addresses — what a tablet on the same Wi-Fi opens — and that anyone on that network can. `.env.example` names `HOST`
    and `PLITZI_CREDENTIALS`.

  ## SDK
  - **`useElementSize(ref)`** (`@plitzi/plitzi-sdk`): the size a plugin's own box is drawn at, followed as it changes —
    what `useDisplayMode()` cannot say: a tablet held upright is `mobile` by the window and still a week wide by the
    plugin's box. `undefined` until measured, so the server's page and the hydrated one agree. The breakpoints are
    unchanged.
  - The functions docs say how a task's `params` types (how the builder edits them: `codemirror-json`) and an action's
    `input` types (what the value is: `json`) correspond.

- Updated dependencies [cadf70a]
  - @plitzi/sdk-authoring@0.38.11

## 0.38.10

### Patch Changes

- 200da2f: - **`focus-on-field-box`** (`@plitzi/sdk-authoring`): a warning for a `focus` or `focus-visible` state on a text
  field's or a select's `input` slot. That slot is the box the field is drawn in, a `<div>` that never takes focus, so
  the rule was never seen and a keyboard user tabbing to the field found no ring. The fix it names: `'focus-within'` on
  the same class, or the state on the `field` slot.
  - **`modalContainer` says how it is laid out** (`@plitzi/sdk-elements`): its description now names its slots and how
    they sit — the dim layer and the dialog side by side, not one inside the other; the dialog centred by `top`/`left`
    50% and a `translate`. A space styled the dim layer as a flex container to place the dialog, which moved nothing.
  - **A field shows where the keyboard is** (`@plitzi/plitzi-sdk`, `@plitzi/sdk-elements`): a text field's or a select's
    box is ringed (`2px solid currentColor`) while the field inside has keyboard focus, and a textarea while it has. No
    text field or select showed any focus at all: the box had `outline: none`, and the field inherited it. One class of
    specificity, so whatever a space writes about the outline wins; never in the builder's canvas, where the selection is
    the ring. The field no longer inherits the box's outline — the box draws it.
  - **The dim layer of a modal and a dialog is `rgb(0 0 0 / 50%)`** (`@plitzi/plitzi-sdk`, `@plitzi/sdk-elements`), not
    black at `opacity: 0.5`: the default looks the same, and a colour a space gives the layer is drawn as it is — it was
    halved. A space that set its own colour sees it darker: the one it wrote.
  - **`required-message-unused`** (`@plitzi/sdk-authoring`): a warning for a `requiredMessage` on a field nothing requires —
    since 0.38.9 a field is optional unless `required: true`, so the message is never shown and an empty answer is sent.
    The formControl's description, the cheat sheet and the forms recipe say the default.
  - **A page's title can say its record** (`@plitzi/sdk-shared`, `@plitzi/sdk-server`, `@plitzi/sdk-elements`,
    `@plitzi/sdk-authoring`): `seoTitle` and `seoDescription` may be templates over the page's `runtime: 'server'`
    providers (its layouts' too) and `navigation` — `'{{ apiContainer_post.title }} — Blog'`. The server evaluates them
    as it writes the head, from the answers it already has; the browser evaluates the same over `rsc.data`, so the tab
    follows a navigation from record to record. One that reads anything else — a browser provider, `state` — is refused
    (`page-template`): it was written into the head as it was, braces included. A declaration's `serverTemplates` names
    the attributes the page server evaluates against a context of its own (a page's title and description, a provider's
    `notFound`): the element runtime leaves them as written — interpolated where the page renders, a `|default(…)`
    resolved to its fallback before the head could read the providers — and the authoring lint reads the same list.
  - **A page says when its address shows nothing** (`@plitzi/sdk-server`, `@plitzi/sdk-authoring`): `notFound` on the
    page, one expression over the same answers its title reads — `"{{ not (apiContainer_feed.topics|find('slug',
navigation.routeParams.slug)) }}"` — sends it with status 404, rendered as written. A provider's own `notFound` reads
    only its answer, and one in a layout is every page's: a record read from the layout had no way to say it was not
    there, and the page answered 200.
  - **The Export keeps the flows of a plugin hosted by `custom`** (`@plitzi/sdk-authoring`): `specFromSpace` judged such
    an element by `custom`'s own triggers and callbacks, and dropped a flow on the component's event (`onChange` on an
    editor) as one "a custom never fires" — the space read back was not the space written.
  - **`page check` reads every word on the page, in the colour the browser paints it** (`@plitzi/sdk-authoring`): what a
    plugin draws inside an element of the space is measured too, named by the element and a selector; the measure is
    WCAG's contrast (under 2:1 is unreadable), not "nearly the same colour"; and a colour the browser answers as
    `oklch()`, `oklab()` or `color(srgb …)` — every token and every `color-mix()` — is read as that, where it was read as
    `rgb()` numbers and came out near black. A plugin's dark-on-dark status line passed as "nothing wrong".
  - **`verify` checks every theme the space can be painted in** (`@plitzi/cli`): light and dark, unless the space says
    light only — "48 checks at 1440 and 390 px, light and dark". A page unreadable in the dark theme passed in the light
    one; a failure names the theme it was found in.
  - **`plitzi upgrade` says where fields became optional** (`@plitzi/cli`): for a project last upgraded before 0.38.9,
    each `formControl(…)` with no `required`, at its file and line — said, never written. And a `.gitkeep` is asked for
    only in a folder with nothing else in it: `upgrade` wrote one beside code, and `doctor` called it missing once deleted
    as AGENTS.md asks ("nothing unused") — the three now say the same.
  - **`devMode` and `devReload` are the project's** (`@plitzi/sdk-server`): `src/config/serverOptions.ts` may set them,
    over `NODE_ENV`, which they still follow when left out. A deployment started without `NODE_ENV` (a container's `CMD`)
    says `devMode: false`, and a public action answers with its output alone.
  - **`page shot --from load`** (`@plitzi/cli`): `--frames` start as soon as the page's HTML is in, not once it settles —
    an entrance that plays while the page loads had ended before the first picture.
  - **`heavy-animation` says where each animation is** (`@plitzi/sdk-authoring`): the class and its variant, state or
    slot — or the `customCss` rule — and writes the fix against that selector. It said "in `customCss`" for an animation
    declared on a class's variant, and offered `.glow`, a class no space has.
  - **`page shot --steps`** (`@plitzi/cli`): an interaction played step by step — `click`, `type`, `press`, `wait`,
    `wait-for`, `shot [label]`, `frames <n> [ms]`, separated by `;` or written in a file (`@file`) — each picture labelled
    with its step and the time since the first, and said when nothing changed since the one before. A queue filling, a
    restart, an opening frame by frame took a Playwright script of the project's own. Targets take Playwright's selectors
    too (`text=Saved`).
  - **A space's task may take a `number` param** (`@plitzi/sdk-server`): saved functions refused it ("a type the builder
    cannot draw") while a project's server ran it, so code that worked self-hosted failed on the platform — and the
    builder draws one, a callback's. A step's params now arrive as the types the task declares, on every server: a
    `number` written as text is the number, a `boolean` written `'true'` is `true`, as the browser reads a callback's.
  - **`page shot --as <username>`** (`@plitzi/cli`): signs in first, as `page check --as` does, the password from
    `PLITZI_CHECK_PASSWORD` in `.env`. A page for signed-in visitors was pictured as the sign-in page it sent the browser
    to, without a word; `page shot` now says when the page sent it elsewhere, and that the picture is of that page.
  - **A capture is of the page at rest** (`@plitzi/sdk-mcp`): the local screenshot client takes every picture with
    `prefers-reduced-motion: reduce`, as the browser pod now does — the declared motion and a space's own keyframes that
    honour the query are shown finished. A splash still covering its page, or an arrival caught halfway, was what a
    thumbnail or a `plitzi_look` showed of a page that animates as it loads.
  - **The server renders in the visitor's theme, not only the class** (`@plitzi/sdk-shared`): `ThemeProvider` set the
    starting theme from a layout effect, which never runs on a server, so a page was drawn from the theme store's own
    start — `{{ theme.resolved }}` was `light` under a `<html class="dark">`, and whatever named the scheme (a picture's
    address, a `when` rule) was swapped for the other one as the page hydrated. The theme a host supplies (the cookie) is
    now the server's snapshot of the store, and the hydration's; the shared store is never written on the server.
- Updated dependencies [200da2f]
  - @plitzi/sdk-authoring@0.38.10

## 0.38.9

### Patch Changes

- 64f4cd6: - **`unusedPort()`** (`@plitzi/sdk-server`): a port the system has just handed out, for a test to listen on. The
  package's own tests and `@plitzi/sdk-mcp`'s listened on fixed ports in the ephemeral range (393xx), which any
  outgoing connection of a test running beside them could take: CI failed with `EADDRINUSE` on runs with nothing
  wrong. Every one now listens on a port the system gives it.
  - **Brotli at quality 5** (`@plitzi/sdk-server`): `compression.brotliQuality`, for a page rendered for one request, is
    5 (was 2). At 2 a 220 KB page came out larger than gzip — 36 KB against 31 — and at 5 it is 29 KB, for the CPU gzip
    spends; on half a core ~0.1 ms a page.
  - **`verify` checks the pages for signed-in visitors** (`@plitzi/cli`): a page that sends the browser to sign in is
    checked again signed in as the account `.env` names — `PLITZI_CHECK_USER`, `PLITZI_CHECK_PASSWORD` (the environment
    wins over `.env`). With none named, `verify` says how. `page check --as` reads the password from `.env` too, and
    `page check` takes several pages, in one browser.
  - **An address that shows nothing answers 404** (`@plitzi/sdk-shared`, `@plitzi/plitzi-sdk`, `@plitzi/sdk-server`):
    one no page answers was sent to the home page with a 302 — every typo read as the home page. A page whose slug is
    `'*'` is now the space's page for it, sent with status 404 (a folder may have its own; the deepest wins), and a page
    gated off by a flag shows it too. Never kept in the page cache: an address asked for at random filled it. Only a slug
    that IS `'*'`: a page answering a subtree by its own (`spaces/:spaceId/update/*`) stays a page like any other.
  - **`authorSpace` gives a space with no `'*'` page a plain one** (`@plitzi/sdk-authoring`), in the home page's layout,
    and says so: suggestion `not-found-page`. The project templates carry their own.
  - **`notFound` on a server provider** (`@plitzi/sdk-elements`, `@plitzi/sdk-server`): an expression against its answer
    (`{{ source.found == false }}`); when it is true the page is sent with status 404, rendered as written. Refused on a
    browser provider (`not-found-in-browser`) and when it is not one expression (`not-found-not-a-template`).
  - **`page check` and `verify` know a page sent with 404** (`@plitzi/cli`): it is said, not failed; the space's `'*'`
    page is checked at an address no page has, and fails if it is not sent with 404.
  - **A form field draws no background of its own** (`@plitzi/sdk-elements`): the `<input>` inside a form control's box
    (`field`) took `background-color: inherit`, and painted a translucent box colour a second time — a darker box inside
    the padding (Tremor's search). It is `transparent`: the box shows through it.
  - **`space lint` offers `quiet` only where there is an element to put it on** (`@plitzi/cli`): a suggestion about what
    the space lacks — `not-found-page` — is answered by writing it.
  - **`feedback --previous`** (`@plitzi/cli`): the brief says what to do when an earlier report's link no longer opens —
    say so, and ask the person for the highest id it had.
  - **`start:prod` runs in production by itself** (`@plitzi/cli`): `NODE_ENV=production node …`. Without the variable a
    deployed project was a development server — dev tools on, and every public action answering its `steps` and `trace`
    (each step's result, what the `output` was meant to leave out). `doctor` says a `start:prod` that does not
    (`start-prod-not-production`); `plitzi upgrade --write` rewrites the script.
  - **A project's `ActionRefusal` reaches the flow** (`@plitzi/sdk-server`): a functions bundle carries its own copy of the
    class, so `instanceof` never knew it and the run lost its reason (`{{ x.error }}` empty). Told apart by name now.
  - **Plugins are not remounted after hydration** (`@plitzi/sdk-elements`): the registry wrapped each plugin again when
    the host handed it over again, a new component type every time — the server's HTML thrown away, entrances replayed,
    effects run twice. Each plugin component is wrapped once.
  - **`start:dev` survives a space that does not author** (`@plitzi/sdk-server`): a restart while the space had an error
    died, and fixing the space woke nothing. It comes up answering every page with what is wrong (503), and loads the
    space the first time a save authors.
  - **`page check` sees what is cut off at the screen's edge** (`@plitzi/sdk-authoring`, `@plitzi/cli`): a link or words an
    ancestor hides past the viewport, which no sideways scroll shows (`cut-off`).
  - **`page shot --click <element...> --sheet`** (`@plitzi/cli`): elements clicked in order — a name or a CSS selector,
    inside a plugin too — pictured after each (`--frames`/`--every`), with how much changed, and every picture on one
    contact sheet. The dev tools' badge is no longer in a picture: its shadow root is marked (`@plitzi/sdk-dev-tools`).
  - **`formControl` is optional unless it says `required: true`** (`@plitzi/sdk-elements`), as an HTML field is. A field
    left without `required` in an older space was required, and is not now.
  - **`text({ decorative })`, `list({ label })`** (`@plitzi/sdk-elements`); **`writing-mode`, `text-orientation`** in the
    CSS vocabulary (`@plitzi/sdk-shared`).
  - **`unused-token` reads the plugins' stylesheets** (`@plitzi/sdk-authoring`): `authorSpace`'s `stylesheets`, which
    `projectAuthoring` fills with every `.css` under `src/plugins/` — a token only a plugin used was said to be unused.
  - **`id-taken` on a provider placed on two pages points at the layout they share** (`@plitzi/sdk-authoring`), not at
    `scope()`, which renamed its source and every template reading it.
  - **The welcome template's tokens keep their names** (`@plitzi/sdk-authoring`): `satisfies`, not an annotation, so
    `tokens(variables).card` typechecks as the cheatsheet teaches.
- Updated dependencies [64f4cd6]
  - @plitzi/sdk-authoring@0.38.9

## 0.38.8

### Patch Changes

- 1b45aae: ## The CLI's commands are named after what they act on

  Every command sits under the thing it acts on — `plitzi element move`, never a bare `move` that could mean anything —
  and only what acts on the project as a whole or the account stays at the top:

  | Before                                       | Now                                                                |
  | -------------------------------------------- | ------------------------------------------------------------------ |
  | `where`, `edit`, `remove`, `move`            | `element where`, `element edit`, `element remove`, `element move`  |
  | `check`, `shot`, `import`                    | `page check`, `page shot`, `page import`                           |
  | `space`, `pull`, `push`, `lint`, `fix`       | `space use`, `space pull`, `space push`, `space lint`, `space fix` |
  | `add plugin`, `pack plugin`, `upload plugin` | `plugin add`, `plugin pack`, `plugin upload`                       |
  | `add runtime`                                | `runtime add`                                                      |
  | `pack source`                                | `source pack`                                                      |
  | `update` (alias of `upgrade`)                | `upgrade`                                                          |

  `create`, `verify`, `doctor`, `upgrade`, `explain`, `feedback`, `login`, `logout` and `whoami` stay at the top, beside
  `functions`, `runtime`, `data` and `skills`. There are no aliases: a name asked for at the top that is a group's command
  answers where it is — `There is no plitzi push: it is one of plitzi space push, plitzi runtime push, plitzi functions
push` — read off the commands themselves. A project's scripts (`lint:space`, `check`, `shot`) call the new names;
  `plitzi upgrade --write` updates the ones the CLI wrote.

  ## Agents load less to do the same (RFC 0025)
  - **The MCP lists the operations vocabulary once.** A connection with a space listed ~69k tokens of tools before an
    agent did anything — the operations schema five times. `plitzi_apply` carries it; `plitzi_render` lists only its
    operations' types beside it (and keeps the whole schema on a guest connection, where it is alone). The listing is
    now ~18k tokens.
  - **`plitzi_validate` is `plitzi_apply`'s `dryRun`**, which already answered the same; the `validate` function, its
    `validateShape` and `ValidateInput` are gone from `@plitzi/sdk-mcp`.
  - **`plitzi_apply` looks at the page it would leave**: `look: 'html' | 'image' | 'accessibility' | 'both'` (with
    `pageRef`, `viewport`, `fullPage`) renders it — with `dryRun`, as the batch would leave it, nothing saved; without, as
    saved. Check, look and save with the operations written twice, not four times.
  - **`plitzi_look` is the one way to see a saved page** — its accessibility outline (the default: text, cheap), its HTML
    or a PNG; `plitzi_preview` and `plitzi_screenshot` are gone. It is always offered: without a browser service it answers
    the HTML and says so.
  - **`plitzi_describe_operation { type }`** answers one operation's schema, or every type there is; a type that does not
    exist is answered with the nearest one.
  - `closest` is exported from `@plitzi/sdk-authoring`: the nearest of a closed list of names.
  - **`plitzi element where <id | class | words>`** answers where the project's code writes an element — the file, the line and
    the call itself — asked of the code as it is now, so it follows an element wherever somebody moved it. A class is
    found by its name or by the variable that holds it (`nav-link`, `navLink`).
  - **`plitzi element edit <id> --set key=value --remove key`** writes attributes in that call (`content` where the factory takes
    it first), keeping each one's kind, formatted as the project formats, and keeps the change only if the space still
    authors with every value there. Behind both, `locateElements` in `@plitzi/sdk-authoring`: every element with the call
    that wrote it.
  - A generated project's `AGENTS.md` says to ask `where` instead of keeping a note of where things are.
  - **`plitzi doctor` says one fact once**: packages installed from the same place, and packages behind the same version,
    are one line each — on a project installed from local tarballs, ~1,050 tokens of output became ~330.
  - **A mistake costs one line.** An operation type that does not exist is answered with the nearest one; a field an
    operation, an element, a binding or a flow step does not have is refused naming the one meant — it used to be dropped,
    and `prop` for `props` answered success having applied nothing. An element type spelt with other capitals
    (`Heading`) is read as the catalog spells it and said in `warnings`.
  - **The same batch refused twice is not run a third time** (`REPEATED_BATCH`), and the second refusal says so; `plitzi
edit` does the same, kept in the project's `tmp/refusals.json`.
  - **`plitzi_apply`'s `look` renders a batch through the path a save takes** (`draftBatch`): a
    `repeatElement` expanded, what has one reading read, the same refusals.
  - **Each skill is a core an agent reads every time, and references it opens when the task names one.** The core —
    what it is for, the rules that go wrong most, a table routing each task to its one file — is held to 1,500 tokens:
    `plitzi-authoring` went from ~4,000 to ~920 (every rule kept in `reference/rules.md`, the recipes indexed in
    `reference/recipes.md`, every reference in `reference/index.md`), `plitzi-cli` from ~4,000 to ~820 (projects,
    plugins and troubleshooting are references of their own), `plitzi-render` from ~3,100 to ~1,050.
  - **Intent tools on the MCP**: `plitzi_set_attributes`, `plitzi_set_classes` (classes added or removed, the rest
    kept), `plitzi_bind_attribute`, `plitzi_place_component`, `plitzi_add_page` — a few parameters, the element by its ref alone (the
    page is found, a ref that does not exist answered with the nearest), checked and saved as `plitzi_apply` saves, and
    answered in a line with the next step.
  - **An element may only wear a class the space has, or the batch declares**: `plitzi_apply` used to save one nothing
    defines — rendered unstyled, said by nobody. It is refused naming the nearest class.
  - **`plitzi explain` answers any export of `@plitzi/sdk-authoring`** — `pageFamily`, `styles`, `SpaceSpec` — with its
    signature and the first paragraph of its doc, read from the `.d.ts` the project installed: a few dozen tokens where an
    agent used to search ~180k of published types.
  - **`plitzi element where --by id|class|text`** reads a query one way; without it, the first reading that matches is answered
    and every other one that matched is said with its count and the command for it — a query that means two things is
    never answered as one. `plitzi element edit` reads its element by id alone.
  - **A helper written once and called for many elements** is told apart: `locateElements` answers each element's
    `through` — the calls of the author's code that led to the one that wrote it — so `plitzi element where` says which other
    elements the same call writes and the call that leads to this one alone, and `plitzi element edit` changes a value the helper
    is handed where it is handed (`pageHead('about-head', 'About us')`), refuses an edit of a call that writes several
    elements unless `--every` says so, and never writes `content` beside words given as the factory's first argument.
  - `plitzi explain` of a name that is the project's own says where to read it.
  - **Nothing a write does is silent.** `plitzi_apply` answers `effects`: every change the batch made, read off the space
    before and after it (elements added or removed by subtree, attributes, classes, moves, styles, settings, connectors,
    actions), with a note where a changed attribute is one a binding computes; a batch that changed nothing says so, and
    a store with no persister leads the warnings as `NOT saved: …`. The intent tools answer those `effects`, whether it
    was `saved` and what was already so, refuse to take off a class the element does not wear and to write a value under
    a binding. `plitzi element edit` reads the whole space before and after the edit (`plitzi element readings`, in a fresh process),
    prints every change, and puts the files back when anything changed that was not asked, naming it; it refuses an
    attribute a binding computes, and `plitzi element where` marks those `Bound`. `canonicalJson` (`@plitzi/sdk-shared`) is
    what every before-and-after comparison is made with. Authoring keeps deep enough a call stack (64 frames) that a
    helper inside a helper is still told apart.
  - `locateElements` answers the parts of every component too, in the component (`rootId` is its id): `plitzi element where`
    and `plitzi element edit` reach an element inside a component as they reach one on a page or a layout.

  ## Fixed
  - **A layout no longer mounts twice when the page hydrates.** An element with `runtime: 'server'` was wrapped in its
    static shell while hydrating and handed back without it — under another key — on the next render, so React tore
    down everything under it and built it again. With a server provider around a layout (an `apiContainer` that draws
    no markup of its own), the whole layout's DOM was replaced on every page, and every `motion` arrival in it played
    twice: a visible flicker on load. The shell now stays around the element on both sides of hydration, under the same
    key, and only stops freezing (`frozen`).
  - **A component's instance is written somewhere.** `component(…)` — and each child it places in a slot — rebuilt its
    spec with a spread and lost the marker of where the author wrote it: `plitzi element where` could not place an instance and
    `plitzi element edit` refused it. The original marker is carried (`carryWrittenAt`); `where` finds the words an instance
    hands its component, and `edit` writes an instance's props.
  - `plitzi element edit` follows a value read off a list the call is repeated for (`item.question` in
    `QUESTIONS.flatMap(item => …)`) to the one entry that holds it, in the file the list is written in; when the shared
    value is not a literal it says where it comes from instead of offering `--every`.
  - **`plitzi page check --element` says which class wins.** Each property more than one of the element's classes sets, at
    rest: the value shown, the class it comes from and what the others say — or that they all set it so. Which wins is
    asked of the page, each class taken off for a moment; a style change is verified in text, not with a picture.
  - **`plitzi element where` reads more.** By words it finds every word an element says (`words` on `WrittenElement`: content,
    `label`, `title`, `alt`, `placeholder`, binding templates, an instance's props); by class it says where the class
    is declared (`locateClasses` in `@plitzi/sdk-authoring`); an element repeated over a list says which list, and its
    file; a page or a layout is placed at the object it is declared as.
  - **`plitzi element edit` edits a page** by the attributes `where` shows (`seoPageTitle` written as `seoTitle`;
    `PAGE_SPEC_FIELDS` in `@plitzi/sdk-authoring`), refusing `layout` and `seoEnabled`, which are no field of their own;
    and a value read in more than one place (a list entry a nav and a menu both draw) changes them all only with
    `--every`, each named.
  - **A component prop of a type that does not exist is refused** (`prop-type-unknown`, with the types there are):
    `type: 'string'` was accepted at run time, offered by no editor and checked against nothing. `BUILTIN_PARAM_TYPES`
    in `@plitzi/sdk-shared` is the list, and `BuiltinParamType` is derived from it.
  - **`plitzi element remove <id>` and `plitzi element move <id> --before|--after <id>`** take an element out of the code that writes
    it, or reorder it among its siblings — following a section a helper returns to the helper's call — checked as
    `edit` is: a removal may take only the element and what it holds, a move only reorder its parent, or the file goes
    back. Styles and imports only the removed call used go with it, named; a helper left unread is said.
  - **`plitzi verify`** runs the project's checks — author (no warning), lint:space, typecheck, lint, format — and every
    page with no parameter, and prints only what fails; a page it could not open is said as not checked. Generated
    projects get `npm run verify`, and their `AGENTS.md` names it as the way to leave the project passing.
  - **A component's refusal says where it is written** (by its root's call).
  - **`check --element`** says a class changes nothing on the element only when every property it sets stays without
    it, and names the other elements the class is on: changing the class changes them; taking it off this element does
    not.
  - **An element's generated selector and binding ids are named after its id**, under its parent's place, not after its
    position among its siblings: a move renames nothing. Every space written in code gets new generated names once —
    the same rules, so nothing a visitor sees changes.
  - A change of an element's children is said as what came, went or moved (`faq moved — now after hero, before pricing`).
  - **`plitzi page check --click <id>`** clicks one element and says what changed — flows run and how each step ended, the
    page it went to, what scrolled, what is shown now and what no longer is, the state — or that nothing did, in those words; a flow that
    succeeded while nothing on the page changed is said as that. A click that could not be made, or a flow that failed,
    fails the check.
  - **A refusal of the authored space's gate says where**: each of the validator's errors (`UNRESOLVED_INTERACTION_TARGET`,
    `UNRESOLVED_BINDING_SOURCE`, …) carries the file and line of the element it is about, and a name nothing answers to is
    offered the nearest element that answers the step it was for (`openModal('search')` → `search-modal`, not the
    `search-q` field), or the few that do. `SchemaValidationError` gains `missing` and `wantedBy` (`@plitzi/sdk-schema`).
  - **`plitzi element where` finds the words a list's rows show** when the list is handed them as data (`items:
[...PLANS]`), and says the list they are the entries of and its file (`Its rows are the entries of PLANS
(src/space/enterprise/content.ts)`).
  - `plitzi page check --click` says what is **shown** now and what no longer is (drawn, wherever the page is scrolled),
    not "on screen".
  - `plitzi upgrade` says packages installed locally in one line past three, and a skill rewritten within the same
    version as that, not `0.38.7 → 0.38.7`.
  - **What `element edit`, `remove` and `move` read back goes through the gate `npm run author` does**: a change that
    leaves the space refused — a flow still opening a modal that was removed — is put back, the refusal said with where.
    `element remove` refuses before writing when another element's flows act on what it takes away, and says what it
    took once, by the outermost element (`search-modal removed, with 18 inside`). Moving an element beside itself is
    refused as nothing to do.
  - **An id, a plugin folder or a data file written a letter off is offered the nearest one** (`element where`, `edit`,
    `remove`, `move`, `plugin pack`, `data describe`).
  - **A project file that does not load is said at its file and line** — `src/space/hero.ts:139: Expected ','` — by the
    server, `npm run author` and every CLI command, never as a stack (`ProjectModuleError` and `moduleProblem` in
    `@plitzi/sdk-authoring/node`).
  - **`plitzi verify` stops at the first failure** — one broken file fails every later step the same way — and says the
    rest as not run (`--keep-going` runs them anyway); `--no-pages` no longer fails a run that passed.
  - **`plitzi space fix` no longer drops attributes written one level too deep**: `attributes: { value: 5 }` where
    `value: 5` was meant is put in its place (a new `unwrap` fix), not removed with what it said.
  - **`plitzi explain <type>` explains the project's own elements** (`src/plugins/`), and `plugin add` prints how to place
    one with the attributes it was declared with.
  - **`plitzi data describe` says an object keyed by data once**, as a map of one shape with how many keys, so a file of
    five hundred articles reads as one.
  - **`plitzi page check` says a path no page answers before opening it**, with the paths the pages do answer — never a
    redirect home read as a page for signed-in visitors.
  - **`copyToClipboard(text)`**, a utility step (`@plitzi/sdk-interactions`, built with `copyToClipboard` in
    `@plitzi/sdk-authoring`): a "Copy link" button had no step to write with. A browser that gives the page no clipboard
    fails the step, so a toast after it is never said of a copy that was not made.
  - **`plitzi explain` lists the values a param takes only when it is a choice** (`select`): `setState`'s `value` read
    as `'true' | 'false'`, the examples of a free value taken for its only ones.
  - **`plitzi page check --click` says what the page said** — a toast or an alert, `said: "Link copied"` — and **a form
    the browser held back**, with the field and the browser's reason, never as a click that changed nothing.
  - **`plitzi page check --click <id> --fill <id>=<value>`** fills fields before the click as a visitor does (typed, an
    option chosen, a box ticked), so a form's success flow is checked, not only its refusal when empty. A container of
    several fields is refused with their ids; a field filled inside another element says whose it is.

- Updated dependencies [1b45aae]
  - @plitzi/sdk-authoring@0.38.8

## 0.38.7

### Patch Changes

- c7bbc2b: ## A server project's `src/main.ts` is a few lines

  - **`serveProject` from `@plitzi/sdk-server/project`**: the generated `src/main.ts` hands the space, its actions and
    its options to the server, and the rest comes with the package — the port, the plugins of `src/plugins` and
    `vendor/plugins`, the functions and runtime, `public/`, `src/data/`, the `kv` in `state/kv.json`, `/health`,
    `tmp/dev-server.json` and the reloads while developing. A fix there arrives with `npm update`, not `plitzi upgrade`.
  - **No more `tmp/space.json` while developing**: a saved space is authored again in its own process and handed to the
    server over IPC (`plitzi/author.ts --ipc`, in place of `--out`); the server swaps it in memory and the open pages
    reload, and a refused space keeps the last one that authored. `plitzi doctor` reports a leftover `tmp/space.json`.
  - **`projectAuthoring()` in `@plitzi/sdk-authoring/node`**: what a project's space is checked against — its plugins'
    declarations, its built plugins, its data files — once, for the server and `npm run author` alike. Neither it nor
    `serveProject` takes a root: it is the working directory, where every script runs (`projectAuthoringAt(root)` for a
    tool working on another folder).
  - **`authorProjectSpace` and `projectSpace()` in `@plitzi/sdk-authoring/node`**: the project's space read from
    `src/space/index.ts` — `dist/space/index.js` when the server runs built — once its root and layout are checked, and
    authored. `src/main.ts` is `serveProject({ space: authorProjectSpace, actions, connectors, serverOptions })`, with no
    import of the space; `plitzi/author.ts`, the visual tests and the CLI's checks read it the same way. A module that
    exports no `space` is refused saying what to export (`ProjectSpaceError`).
  - **`.env` lives at the root and Node reads it** as each script starts (`--env-file-if-exists=.env`; `start:dev`
    preloads `@plitzi/sdk-server/env`, since a watched process would restart on every change beside the file). Settings
    read at the top level of `src/config/serverOptions.ts` or the actions are set. Every project gets `.env` and
    `.env.example`; `plitzi upgrade` removes the old `src/env.ts`.
  - **One check of a project's layout** (`@plitzi/sdk-shared/project/layout`): a plugin folder with no entry, a
    JavaScript entry, `src/plugin/` for `src/plugins/`, a `.env` inside `src/`, a space exported by default, a broken
    `vendor/` plugin… The server refuses to boot listing every error with its fix, `npm run author` and the CLI's checks
    refuse with the same words, `plitzi doctor` lists them under `layout` and `--fix` makes the ones with a single fix,
    and `plitzi lint` points at doctor. A plugin folder added broken while developing is reported in the terminal
    instead of failing in esbuild. Plugins may start at `index.tsx`.
  - **`createJsonAdapters` serves documents held in memory**: `offlineData` may be a function returning them, not only a
    path.
  - **One source for a project's layout**, `@plitzi/sdk-shared/project/paths`; `src/config/serverOptions.ts` is typed
    `ProjectServerOptions`. `plitzi upgrade files --write` brings an existing project's `main.ts` and `author.ts` up.
  - **`npm run build` no longer fails on a plugin's stylesheet**: `tsconfig.build.json` includes `plitzi/assets.d.ts`,
    which a space importing a plugin's declaration reaches through its component.

  ## A write refreshes what shows it
  - **Writes now refresh server-driven providers.** `runServerAction`, `webHook`, `writeRecord` and the
    `invalidateQueries` step reach `runtime: 'server'` api containers by id, by `query` URL, or all of them, just as
    they reach cached browser requests. Before, they reached only the browser's query cache, so a saved write left the
    page showing the old value until a reload. Hidden providers refresh when they are shown.
  - **A refresh because something changed asks around every cache.** `performQuery`, writes and invalidations send
    `Cache-Control: no-cache`; `/_rsc` resolves such a request again instead of serving its cached slice, and keeps the
    new answer. A `refreshSeconds` timer and a "load more" page still go through the caches.
  - **`refreshRsc`'s fourth argument is an options object**, `{ location?, fresh? }`.

  ## A space's functions read its data
  - **`ctx.data('products.json')`** reads one file of the space's data (a project's `src/data/`), parsed and read-only,
    as of the run's version. Plugins' functions are refused it.
  - **Self-hosted servers read `dataDir` through the same lookup as the platform**, so `/data/<file>` providers and
    `ctx.data` read the same files; `plitzi functions dev` reads `src/data`. `/data/../x.json` is now the provider's
    error state instead of falling through to `publicDir`.
  - **Importing a file outside `functions/` names the boundary and the fix**: read the space's data with
    `ctx.data('<file>')`.

  ## Signing in on a self-hosted server
  - **`createServer({ auth })` tells the pages it renders where to sign in** (`server.auth`: provider, endpoints and
    the session hint cookie), so a space signs in with no auth settings declared. Settings a space does declare still
    win, and a space that names another provider ignores the server's description. New `pageAuth` server option, for a
    deployment whose `/auth` flows are served by another host.
  - **A page with no auth provider no longer offers `auth.login` / `auth.logout`**, and a sign-in that cannot work says
    why in the console (`[plitzi] auth.login: …`) instead of failing silently. What a visitor keeps there
    (`keepState`, `paintedState`) is the browser's, as on any space without accounts: what was kept as a guest's on such
    a page before is let go once, on the first visit after the upgrade.
  - **Renewal verifies the refresh token itself.** `findByRefreshToken` no longer has to report `refreshExpiresAt`; when
    it does, it overrides the token's own expiry.
  - **New authoring reference `auth.md`**: providers, `authLogin` and its result, `authLogout`, `{{ auth.* }}`,
    `accessLevel`, visitor roles, action `access` and `ctx.user`.

  ## Flows
  - **Authoring refuses a `when` that asks a step for a key it never publishes** (`condition-field-unpublished`).
    `whenSucceeded` / `whenFailed` after `authLogin` always ran the failure branch: they read a server action's
    `status`. The message names what the step publishes and suggests testing `signedIn.ok` with `when`.
  - **`explain` lists what a step publishes** (`Reads:`) and finds the auth steps by their builders (`authLogin`,
    `authLogout`, `authRefreshDetails`). `authLogin({ username, password })` no longer needs `mode`.

  ## Elements
  - **Images no longer default to a 140×140 square**: they are 140px wide and as tall as their ratio, so `width` or
    `aspect-ratio` on a class just works. `object-fit` shows in the builder too.
  - **`formControl` with `subType: 'switch'` renders an on/off switch** (`role="switch"`) — it rendered only its label.
    Checkboxes and switches show a `true` default or binding as ticked.
  - **The theme toggle drops the native button look**, and the **`current` style state covers the chosen item of any
    set**: the link to the page shown, a pressed toggle, a selected tab. The exported `CURRENT_PAGE_SELECTOR` is now
    `CURRENT_SELECTOR`.
  - **Element defaults in the style inspector and the MCP catalogue match what the SDK renders**, held by a test. The
    dialog's `bodyContainer` and `headerCloseButton` slots now reach the page; pagination lays out as declared.
  - **Markdown takes a class for each part of the document** through its own slot (`heading`, `paragraph`, `link`,
    `list`, `listItem`, `quote`, `code`, `codeBlock`, `image`, `table`, `anchor`), and `headingLinks: false` drops the
    link each heading offers to itself while keeping its id, so `/page#anchor` links still work. Its description spells
    out the HTML it outputs.
  - **Tabs show every trigger.** The SDK hid every inactive tab item, the header's included, so a set of tabs showed
    one tab and no way to the others; only the body's panels take turns now.
  - **A link that names a query is current only on that query**: of `/?window=6h` and `/?window=24h`, the one shown
    carries `aria-current` — with the path alone, every one of them did. A link with no query is still current on its
    page whatever the query.

  ## The style language says what `customCss` used to
  - **Pseudo-elements on a class**: `pseudos: { after: { css: { content: '"→"' }, states: { hover: { … } } } }` —
    `before`, `after`, `marker`, `placeholder`, `first-letter`, `first-line`, `selection`, each in the class's states and
    variants. Authoring refuses what draws nothing: a `before`/`after` with no `content`, a `content` without its quotes,
    a property the browser drops on that pseudo-element.
  - **Conditions on a class**: `conditions: { 'motion-reduce': { … }, 'container card (max-width: 30rem)': { … } }` —
    reduced or allowed motion, and container widths, each with its states and pseudo-elements.
  - **The space's `keyframes`**, validated and written at the top of `customCss`; an `animation-name` no keyframes declare
    is warned (`animation-name-unknown`).
  - **New states**: `expanded` (`aria-expanded`), `first`, `last`, `odd`, `even`; the tab panel on show is `current`, and
    the theme toggle's icon of the scheme in use is `current` on its `icon` slot.
  - **`ancestors['>']`** is the parent, whatever it wears — a closed component's part reacting to the element around it.
  - The builder's style inspector, the MCP's definition ops (`pseudos`, `conditions`, and variants with their states) and
    the export to code read and write all of it; an MCP `patchDefinition` no longer drops what it did not name. Rules in
    `customCss` a class can hold now — `.link::after`, one under `@media (prefers-reduced-motion: reduce)`, `.row:first-child`,
    `.row:nth-child(even)`, `.toggle[aria-expanded='true']` — are folded into the class on export and suggested by
    `custom-css-class`.

  ## Elements take a class for each part
  - **`formControl`**: `field` (the `<input>` itself), `icon` (the show-password button) and `requiredMark` slots; a switch's
    knob reads in dark mode and takes `--plitzi-switch-thumb`, `--plitzi-switch-thumb-checked`, `--plitzi-switch-thumb-shadow`.
  - **`pagination`**: `previous`, `page` (the one shown is its `current` state), `next`, `loadMore`.
  - **`richText`** and **`markdown`**: a slot per part — `heading` and `heading1`…`heading6`, `strong`, `emphasis`,
    `divider`, `tableHead`, `tableRow`, `tableHeaderCell`, `tableCell`, and the code block's frame, header, language and
    copy button. Both heading slots dress one `<h3>`, so `heading-level-overridden` warns when they set the same property
    and the stylesheet's order makes the general one win. A document is drawn by the SDK's own renderer
    (`MarkdownDocument` in `@plitzi/sdk-elements`) — plitzi-ui's `Markdown` keeps GitHub's stylesheet for a library's
    consumers — and reads as a document unstyled: headings, lists, code, tables and quotes get their type from the SDK's
    base layer, at no weight (`:where()`), so a class on a part's slot replaces what it sets property by property. A
    `richText` body reads the same.
  - `custom-css-slot` suggests the slot for a `customCss` rule on a part's SDK class — only where a class on the slot can
    say the rest of the selector (a state, a pseudo-element); `element-slot-unknown` warns of a slot an element does not
    have.

  ## Links, refreshes and toasts
  - **`current: 'section'` on a link** keeps it current on its page and every page under its path (`aria-current="true"`
    there), styled by the `current` state — no `activeOn` binding for a section.
  - **A refresh asks only about elements the page shown holds**: a provider on the page being left no longer sends a
    `/_rsc` about the new address.
  - **The toasts' parts are `notifications` fields**: `minHeight`, `fontWeight`, `lineHeight`, `iconSize`, `iconGap`,
    `closeColor`, `closeOpacity`, `progressHeight`.
  - **A page asked for with its space's token hydrates its own space.** On a host serving many spaces
    (`?access-token=`), the space document fetched beside the page went without the token, so the host's own space
    answered it and the browser hydrated another space's document over the page — a hydration error, and its tree
    rebuilt. The document's address now carries the token the page was asked for with.
  - **The SDK's stylesheet carries the space's variables from the server's HTML.** It read them from what a provider
    below it publishes while the page renders, which the server had not done yet when it wrote the sheet; it now
    resolves them from the document itself (`useResolvedVariables` of `@plitzi/sdk-shared/dataSource/hooks`), the same
    on both sides.
  - **A realtime message the pub/sub cannot deliver is answered, not fatal.** A publish that Redis refuses — a timeout under
    load — is answered `503` with `reason: 'unavailable'`, by the `POST` and in the WebSocket's `ack` alike; a connect,
    a disconnect or a revoke that fails is logged, on either transport. Each used to reject with nobody waiting, and the server's `unhandledRejection` handler
    shut the whole process down.

  ## Reporting to Plitzi
  - **`plitzi feedback`** starts a report of what broke, misled or cost time: it writes the page the report is laid out
    in (`tmp/feedback/`) with the installed versions, the project and what `doctor` finds already in it, and tells the
    agent how to fill it — each finding reproduced first, with evidence, impact, workaround and fix, no secrets — and to
    publish it as an artifact whose link the developer sends. `--previous <url>` continues an earlier report.

  ## Pages that load on every browser
  - **The import map comes before anything that loads a module**, in the page server's HTML, a published site's
    (`index.hbs` on the platform), the SDK's and the builder's. React's `modulepreload` links came first, and a browser
    that had fetched a module already — Chrome before 133 — ignored the map: every bare `import "react"` failed
    ("Failed to resolve module specifier") and the page never hydrated.

  ## The dev tools
  - **A page loads the React its dev tools need.** The development build only while the visitor has the dev tools on
    (shift+F12, within what the deployment allows); turned off, the next load is a production page, React included. It
    followed the authorization alone, so a space that allowed debugging always shipped development React.

  ## check and lint
  - **`plitzi check`, `push`, `lint` and `fix` hold the space to what `npm run author` and the server do**: its data
    files too, so `push` no longer sends a space whose browser provider reads `src/data/` (`server-data-in-browser`).
  - **`plitzi check` lists each list's rows as drawn and as held in its source** (`feed 4 of 8 rows`,
    `hits not rendered (16 in its source)`). In `--json`, `lists` is now `{ id: { rendered, source } }`.
  - **`plitzi check` no longer reports bindings inside a container the page isn't showing**, nor text "in the colour
    behind it" because of a bar painted over it or a pane that clips it.
  - **`window.__plitzi.sources()` no longer turns a shared array into `'[…]'`**, and a list row no longer replaces its
    list's `items`.
  - **`plitzi lint` says authoring suggestions are quieted with `quiet` on the element**, and reports a
    `plitzi-lint-disable` comment that names one (`disable-names-suggestion`).
  - **`plitzi check` says when a page sent the browser elsewhere** (a page for signed-in visitors, to the sign-in) instead
    of reporting every element missing, and `--as <username>` signs in first through the server's `/auth` routes, the
    password from `PLITZI_CHECK_PASSWORD`.
  - **`plitzi upgrade` never replaces @plitzi packages installed locally** — a tarball, a link, a portal, an override: it
    leaves them and the install, and says which and the command that would install the registry's.
  - **`plitzi explain` covers every code**: authoring's, `plitzi lint`'s and the project layout's.
  - **Authoring reads the global sources' fields**: `auth.authenticated` in a condition is refused with "did you mean
    `isAuthenticated`?" (`global-field-unknown`), and `invalidateElements` must name providers that exist
    (`element-ids-target`). A template's reads of `computed`, `flags` and the global sources come off the parsed
    template: a string inside it (`'https://auth.acme.com'`) is no longer read as `auth.acme`.
  - **`custom-css-notifications` no longer reads the rules `notifications` itself writes** as toasts dressed by hand.
  - **A refused space or layout is a report, not a stack**: the server's entry point imports the space once the layout is
    checked, and `npm start` and `npm run author` print every problem and exit with 1.
  - **New authoring suggestion `class-overrides-class`**: one class's shorthand (`padding`) silently erases a longhand
    (`padding-top`) another class on the same element writes out.

- Updated dependencies [c7bbc2b]
  - @plitzi/sdk-authoring@0.38.7

## 0.38.6

### Patch Changes

- 3bce653: ## Fixes

  - **The dev tools draw their icons again.** The panel lives in a shadow root of its own, which the page's stylesheets
    never reach, and Font Awesome moved to a sheet of its own in 0.38.5 (`plitzi-sdk-icons.css`): the badge and every tab
    lost their icons. The panel now links that sheet inside its root, beside its own. Where it is served is the SDK's
    new `sdkIconsStylePath` — the page server sends `/sdk-assets/plitzi-sdk-icons.css`, the same sheet the document
    links — which the `iframe` and `shadow` render modes read too: they had `/plitzi-sdk-icons.css` hard-coded, a path a
    page server does not serve.

- Updated dependencies [3bce653]
  - @plitzi/sdk-authoring@0.38.6

## 0.38.5

### Patch Changes

- 3bce653: ## Agents work through the MCP: the builder's AI chat is gone

  An agent reaches a space through the MCP, from whatever harness the person already uses; Plitzi no longer runs one of
  its own inside the builder. **Breaking** for whoever imported what that chat was built on:

  - **The builder's Assistant panel is removed**, with its conversations, attachments, previews and provider settings.
  - **`@plitzi/sdk-mcp` no longer exports the in-process AI engine**: `AIEngine`, `toolResponseOk`, `toolResponseErr`,
    `zodToJsonSchema`, `getAllowedModes`, `bindTools`, `isToolActive`, `resolveToolHandler`, `isCallToolResult`,
    `toolResponseFromResult` and `buildAgentGuide`. The MCP server, its tools and `@plitzi/sdk-mcp/server` are unchanged;
    the tool functions are still exported to run in-process.
  - **`@plitzi/sdk-shared` drops the chat's types** — `AITypes` (`AiContext`, `AiMode`, `AiMessageAttachment`,
    `AiUsage`, …) and `McpTypes` (`McpTool`, `McpToolHandler`, `McpContent`, …), with their `./types/AITypes` and
    `./types/McpTypes/index` subpaths — and no longer depends on `@modelcontextprotocol/sdk`.
  - **A change's `origin` is never `coworker`**: `ChangeOrigin` is `builder`, `mcp`, `autofix`, `api` or `system`, and
    the History panel's filter follows.
  - **The builder's platform flags are gone**: `PlatformFlags` is no longer part of the builder's first query, nor
    `platformFlags` of its store — `assistanceAI` was the only one.
  - **Plitzi's own deployment no longer offers the `ai.complete` task** to flows.
  - **Each MCP tool says whether it only reads** (`readOnlyHint`, from the tool's `access`), so a host can run a read
    without asking and ask before a write. Until now `access` was read only by the builder's chat.
  - **The MCP works over the JSON adapters.** `createJsonAdapters` offers `getSchema` and `getStyle`, and — for a space
    read from a path — `saveSchema` and `saveStyle`, each writing its document back into the file. **Breaking**:
    `saveOfflineData` is gone from `SSRAdapters`; nothing called it, and it was the JSON adapters' only write, so an MCP
    over them could neither read nor save.

  ## Lighter pages: icons on their own
  - **Font Awesome is a stylesheet of its own**, `plitzi-sdk-icons.css`, with its fonts as files beside it
    (`webfonts/`) instead of base64 inside `plitzi-sdk.css` — which drops from 287 KB to 103 KB. A page fetches a face
    only when it shows an icon of that style, and a new SDK version no longer downloads the fonts again. The page server
    links it after `plitzi-sdk.css` (`SSRTemplateProps.iconsCssPath`), the SDK's iframe and shadow modes load it beside
    the stylesheet, and the package exports it: **a project that imports `@plitzi/plitzi-sdk/plitzi-sdk.css` imports
    `@plitzi/plitzi-sdk/plitzi-sdk-icons.css` too** — `plitzi upgrade` adds it to `src/main.ts`, and a new project has
    it. The MCP's rendered widgets inline the sheet, fonts and all, only for a widget that draws an icon.
  - **Material Icons is no longer loaded.** Nothing in Plitzi used it; every page paid a request to Google for it.
  - **A page loads only the plugins it draws.** The page server sends the rest as their declaration
    (`PluginEntry.deferred`, `pluginDeclarationOf` in `@plitzi/sdk-shared/plugins/declaration`); the SDK registers each
    as a stand-in that knows its types from the start, and loads its code and stylesheet the first time one of its
    elements is drawn — on a page reached by navigating too, with no server involved. What a page draws is
    `pageElementTypes` (`@plitzi/sdk-shared/schema/pageElements`): the page, its layouts, the components and references
    it holds. `render()` takes a plugin as `{ load, css, declaration }` beside `{ component }`.
  - **The space travels beside the page, not inside it.** The page names it (`<link id="plitzi-space">`,
    `SSRTemplateProps.spaceDocumentPath`), the browser fetches it while the scripts load, and the page server answers
    `/_plitzi/space/<hash>.json` behind the same gates as its pages — `immutable`, since the name is its content's hash:
    one download for every page and every visit until the space changes. The website's docs page went from 2.6 MB to
    0.5 MB. Still the whole space, so every navigation after the first page stays in the browser. A draft preview and a
    deployment's own `templateFn` keep it inline.
  - **An arrival on screen plays as the page arrives.** A `motion: { on: 'view' }` element already in view was held
    invisible until the SDK hydrated — the page's content, and a page rendered `ssrOnly` forever. The page server's
    document now sees it as soon as it is parsed, and hands over to the SDK once the page is live.

  ## Server data: one request per question, the newest winning, and a way to stop
  - **A link asks for its page's server data once.** The navigation's prefetch already brought it; the route change that
    followed asked again — two renders per click. `useRscSync` now asks only for a location the store does not hold.
  - **Answers land in the order they were asked.** `refreshRsc` joins a refresh already in flight for the same URL and
    aborts one a newer refresh would overwrite (a whole payload asked again, an element asked again); a whole payload
    keeps what an element asked for after it. A slow answer no longer paints a page the visitor has left.
  - **Stopping.** `cancelRsc(store, ids)`, an `apiContainer`'s `cancelQuery` callback (`cancelApi(id)` in authoring) and
    `queryCache.cancel(key)` for a browser provider: the request is dropped and what is shown stays. The server hears it:
    `SSRRscContext.signal` aborts when the browser hangs up, and the default `getRscData` stops every element still
    resolving — a shared render run only once nobody is waiting on it.
  - **Pending.** A server provider's `isLoading` is true while it is asked again (`rsc.refreshing`). The `navigation`
    source says `pending` and `pendingLocation` while a link waits for its destination's data; a second link clicked
    before the first went supersedes it, and the first never goes.
  - **A bound `input` asks again.** An `apiContainer`'s `input` is a prop now: bound to state, every change refetches a
    server provider. What a refresh asks for (`req.ctx.rscParams`) wins over the `input` the element was saved with.
  - **A section cut by its budget says how to give it more** (`rsc.elementTimeoutMs`).

  ## Flows
  - **`whileRunning('latest')`**: a new firing stops the run in progress — no further step; its `runServerAction` is
    cancelled (request and server run) and its `webHook` aborted — and runs. A search as you type. The step's context
    carries the `signal`. Offered in the builder and the MCP.
  - `onApiSuccess` / `onApiError` fire once per answer: a cancelled request or a loading flag that came and went no
    longer runs the flow again.
  - **A debounce is `whileRunning('latest')` and a `delay` first**: `delayTime` ends its wait the moment its run is
    superseded, so only the last firing gets past it. Its `time` is a number.

  ## Server actions
  - **The request budget is never silent.** A task that caught the refused fetch hid `maxRequests`; the step that ran
    into it now logs it, and the server logs it once, naming `createServer({ action: { limits: { maxRequests } } })`.
  - **`invalid_input` says what the value was and which type takes it** — `windows (text, got a list; declare the field
\`json\` to take it)`. The templates reference documents that a param that is only `|json_encode` is the value it
    encodes.
  - **`kv` survives a restart with no database.** `createFileKv({ file })` (`@plitzi/sdk-server/actions`) keeps the
    in-process store in one JSON file, written whole as soon as anything changes — for one process.
    `createSqliteKv({ file } | { db })` (`@plitzi/sdk-server/sqlite`, new entry) is a table in a SQLite file over
    `node:sqlite`, every operation one statement, shared safely by every process on the file. Both pass the adapter
    contract every store is held to. The `09-schedules` example uses it rather than its own copy, whose counters read
    `22.0`.

  ## Authoring
  - **What a space declares and never uses** is suggested now: `unused-class`, `unused-token`, `unused-component`, and
    `literal-colour` — a class painted from the palette typing out a scheme token's light value. A suggestion about
    declarations names them in `subjects`, so the MCP says one a batch left unused beside the ones the space had.
    `unusedDeclarations(schema, style)` is the rule itself, for anything else that says "unused" (the builder does).
  - **`pageFamily(shape, entries)`** writes pages of one shape from data: each page its id, slug, titles, folder and
    layout, and its body built inside `scope(entry.id, …)` so two pages never give one id.
  - **`action-output-path`** (warned): `.data` read on a provider fed by a server action, which publishes its output at
    the root. **`actionSource(id, sample)`** types such a provider by a sample of its output.
  - A value template (`returns: 'value'`, a computed, a step param) may name its parts with `{% set %}` before its one
    expression, and is still that expression's value.
  - `abs()`, `floor()`, `ceil()`, `clamp()` are refused with how they are written here (`x|abs`,
    `x|round(0, 'floor')`, `min(max(x, low), high)`).
  - An unknown attribute is reported against the element's props, not as "'id' does not exist in type ElementSpec[]".
  - `explain` answers a builder's name (`reloadApi`, `cancelApi`) with its step, and knows `whileRunning`.
  - A component's instance takes `quiet`, like any element — `component(id, { quiet: ['repeated-shape'] })`: instances
    whose slots are filled alike on purpose stop being offered as a repeat, and an exported instance that carries one
    typechecks.
  - `container` and `text` take a `title`. A trigger's `preview` may hold numbers, flags, lists and `null`.
  - **A Markdown element's headings are sections a link can name.** Each renders with the anchor its words read as
    (`## Server data` → `#server-data`, numbered when repeated), and a link's `hash` may name one: `anchor-missing` counts
    them, so a table of contents built from the Markdown is checked like any other link.
  - `answerAction(page, actionId, output)` (testing): a test that would save something answers that server action in
    the browser — the server's `kv`, and what the developer kept, are never written. A stream step gets its `done` frame.

  ## Plugins
  - **A plugin's stylesheet sits below the space's.** The cascade order is now `… utilities, plitzi-sdk-plugin,
plitzi-sdk-runtime`, and whatever builds a plugin writes its CSS into `plitzi-sdk-plugin` (`inPluginLayer` from
    `@plitzi/sdk-shared/style`): `plitzi pack plugin`, a server compiling one (`action: 'compile'`), and the stylesheet a
    server copies or downloads for one. A space's classes and `customCss` now win over what the plugin's author shipped,
    whatever the specificity — as they do over a built-in element. A plugin packed before this ships unlayered and still
    wins until it is packed again.
  - **Declared param types reach the callback.** A param declared `number` (new, a text box in the builder) or `boolean`
    is handed over as one — written `5000`, or bound to text that says it; an empty number as nothing, so the component's
    default applies.
  - **`useElementVisible(id)`** (`@plitzi/plitzi-sdk`): whether another element is on the page — its own `visible`, every
    container around it, the breakpoint — kept current while the plugin is mounted, at that plugin's cost alone.
  - **A page open on a development server loads again when the server restarts** (`devReload`): `start:dev` restarting
    on a change to the server's code reached the open page only when somebody reloaded it.
  - **A saved plugin is swapped into the open page** (`devReload`, server mode): the page server rebuilds the plugin
    whose source changed and the page renders the new component in place, keeping its state — no restart, no reload. A
    change to its declaration (what the builder and the linter know of it) still reloads the page. `render()` takes
    `{ hotPlugins: true }` and answers `{ unmount, replacePlugin }`; `PluginManager.rebuild(name)` and `onSources`. A new
    folder in `src/plugins` is registered without a restart (`server.plugins.register`), from `create` and `create --from` alike.
  - **A plugin brings its own server half.** `functions/index.ts` beside the component — the `defineFunctions` a
    space's functions use — answers routes under `/fn/plugins/<type>/` and runs steps named `<type>.<action>` (origin
    `'plugin'`, the builder's **Plugins** group). It runs with a narrower `ctx`: its own `kv` (prefixed
    `plugin:<type>:`, its `rateLimit` and `sign` too), none of the space's credentials, no realtime publishing or grants;
    its routes and tasks outside its namespace are refused, as are a space's routes under `/fn/plugins/`. The component
    reaches its routes with `usePluginRoute(type)` (`@plitzi/plitzi-sdk`; `undefined` where no server runs code).
    A page server takes them as `functions.plugins` (`{ [type]: FunctionsDefinition }`), swaps one with
    `server.functions.setPlugin`, and asks a cloud adapter with `actionLookups.getPluginFunctions(spaceId, version)`.
    `plitzi pack plugin` carries the source in the zip as `functions.source.json` (`PLUGIN_FUNCTIONS_SOURCE`, named by
    the manifest's `functions`; `loadFunctionsSource` builds it) — kept privately by the platform, never published.
  - **A plugin lays out the space's elements it holds.** `elementChildren(children)` (`@plitzi/plitzi-sdk`) hands
    over each child element with the id it was authored under, for a dock, tabs or a masonry to place in boxes of its
    own — instead of writing styles onto elements it does not render.
  - **`useDisplayMode()`** (`@plitzi/plitzi-sdk`): `desktop`, `tablet` or `mobile`, at the widths the space's styles are
    compiled at — not a breakpoint of the plugin's own.
  - **A file a library needs whole travels inside the bundle**, imported as Vite imports it: `worker.js?raw` (its text — a
    worker from a Blob), `engine.wasm?inline` (a base64 data URI). `plitzi pack` and a server compiling a plugin share
    one build (`@plitzi/sdk-shared/plugins/bundle`), so a server now inlines `.avif`, `.ttf` and `.otf` as `pack` did.

  ## CLI and page checks
  - **`plitzi lint`** reads a local space's source the way eslint reads code, for what the document cannot show:
    `file-too-long`, `pages-in-one-file`, `inline-records` (rows of data written in code → `src/data/`), `repeated-css`,
    `special-case-in-map`, `colour-not-token`, `positional-id`, `unused-file` — each at file:line with what to write
    instead — and authoring's suggestions at the line that wrote them. `--json`, `--strict`, `--max-warnings <n>`;
    `// plitzi-lint-disable-next-line <code> -- why` for a departure on purpose. Projects get `npm run lint:space`
    (`upgrade` adds it to older ones). `doctor` stays the project's and never reads the space.
  - **`--template blank`** starts with only the colours its page uses: a token declared and read by nothing is one
    authoring now points out.
  - **The welcome space is written as a folder**, not one 800-line file: `src/space/index.ts` (the page), `tokens.ts`,
    `theme.ts`, `content.ts` — the shape a space keeps as it grows, and clean under `plitzi lint`. **Breaking** for
    whoever called it: `blankSpaceSource()` is now `blankTemplateFiles({ name, dir, plugin })`, which returns the files by
    path; `toPortableSource` keeps imports of the files beside it. A plugin package's preview space is
    `preview/space/index.ts`.
  - **`check`, `shot` and the generated visual tests settle instead of waiting for `networkidle`**, which never came on a
    page with a realtime channel: `openPage` (`@plitzi/sdk-authoring`) waits for load, then quiet, counting no stream
    that stays open.
  - **The server is the project's in `src/config/serverOptions.ts`; `src/main.ts` stays the CLI's.** `create` writes
    `src/config/serverOptions.ts` (handed to `createServer`, typed from `ServerConfig`, now exported by
    `@plitzi/sdk-server`) and, with `--source local`, `src/actions/index.ts` (the space’s server actions), which `main.ts` wires
    for calls, renders and schedules. What `main.ts` wires itself (the space's adapters, the plugins, `public/`,
    `src/data/`, `src/functions/`, the actions' lookups) is left out of `serverOptions`' type and comes after it, so no option unwires it.
    `upgrade` writes either file into a project that has none — only when the `main.ts` reading it is the CLI's — and
    never replaces it; `create --from` projects read `serverOptions.ts` too.
  - **`upgrade packages` brings up the scripts the CLI wrote and nobody changed** (`.plitzi/scaffold.json` now records
    them); a script the project changed is left and said, as before.
  - `start:dev` restarts on a change to the server's code — `src/main.ts`, `src/config/`, `src/actions/` and
    `src/functions/` (there from the start, kept by a `.gitkeep`); a plugin is swapped in the open page instead, and its
    `functions/` set again, without a restart. A function imports its siblings with `.ts`, as `src/`.
  - `add plugin --server` writes the plugin's server half (`functions/index.ts`, a `GET`/`POST /state` example on its
    `kv`); a package gets `@plitzi/sdk-server` as a devDependency for its types. Refused in a client-mode project.
  - `add plugin`: `--prop rows:list` and `--prop meta:json` for data a binding fills; `--headless` writes
    `drawsNothing: true`; the generated events hook never fires on the builder's canvas.
  - A `channel` with no tag is boxless to a page check, like a provider; an empty list is said to have no rows, with what
    to do, instead of "no size (0×0)".
  - **A server-mode project keeps its `kv` in `state/kv.json`** (`createFileKv`; ignored by git): what the space's actions
    save outlives a restart, `start:dev`'s included. `action.kv` in `src/config/serverOptions.ts` names another store.
  - A server-mode project types what its plugins import besides code (`plitzi/assets.d.ts`): a stylesheet, an image,
    `?raw`, `?inline` — a client-mode one has them from `vite/client`.
  - **A project made from a space runs the server `create` writes.** It has the same `src/main.ts` as any project: it
    now takes a free port and writes `tmp/dev-server.json` (which `check`, `shot` and the visual tests read), answers
    `/health`, and re-authors its pages on save instead of waiting for a restart. Its actions are `src/actions/` and its
    connectors `src/connectors/`, both there from the start, and `start:dev` restarts on them; `src/actions/index.ts`
    exports `actions` and `connectors`, as a `create` project's does (`push` reads that). Before, `upgrade` showed its
    `main.ts` as the project's own, and `--take all` would have put `create`'s server in place of the space's.
  - **A `--source cloud` server project starts.** Its key is in `.env`, which nothing read: `npm start` stopped on "Set
    PLITZI_HOST_KEY". Every server project's `src/main.ts` now reads `.env` itself (`process.loadEnvFile`), and every
    one is given a signing key there (`PLITZI_SIGNING_SECRET`, made for it by `create`) — `ctx.sign` refused in a project
    `create` wrote, a plugin's server half included. `PORT` is no longer written into `.env`, where it pinned 8080. A
    cloud project keeps its `kv` in `state/kv.json` too.
  - **`upgrade` keeps the package manager a project was written for** (`.plitzi/scaffold.json`) when it has no lockfile
    of its own yet: a yarn or pnpm project not installed (`--no-install`), or sitting in a monorepo folder, was taken for
    npm and its `AGENTS.md`, Playwright config and `.gitignore` replaced with npm's commands.
  - `author`, `check`, `fix` and `push` know the element types of a project's built-only plugins
    (`vendor/plugins/*/plugin-manifest.json`, every element each provides), as its server does.
  - **`import` reaches Plitzi only when told to.** A site not served from this machine needs `--account` — ask the
    person's Plitzi account whether one of their spaces verified its domain, signing in — and without it is refused,
    saying so, before any request: an agent running `import` in a local project opened a sign-in nobody asked for. The
    CLI skill and the generated `AGENTS.md` say to run `import` only when the user asks, and to ask before `--account`.
  - **A server project's data is no longer on the internet.** It was `public/data/*.json`, served to anyone as a file;
    it is `src/data/*.json`, which the server reads and never serves (`dataDir`, new in `createServer`): a provider with
    `runtime: 'server'` and `query: '/data/<file>'` reads it, and the page arrives with it. `projectData`
    (`@plitzi/sdk-authoring/node`) and `authorSpace`'s `serverData` hold bindings to those files, and a provider asking
    for `/data/…` from the browser is refused (`server-data-in-browser`): nothing would answer it. What a provider reads
    is still in the page it renders — data a page must not carry is a server action's to read. A client-mode project
    keeps `public/data/`, which the browser has to fetch. The catalog template follows the mode
    (`catalogTemplateFiles({ mode })`). `public/` holds only what is meant for everyone.
  - **The project's own server code is `src/functions/`**, with the rest of its source — typechecked with it, left out of
    `tsconfig.build.json` (the server builds it at boot). `functions pull`/`push`/`dev`, `push`, `pull` and `create
--from` follow. The `kv` folder is `state/` (it was `data/`, beside a data folder that was something else).
  - **What is the CLI's is in `plitzi/`, apart from `src/`.** `plitzi/author.ts`, `plitzi/assets.d.ts` (server mode) or
    `plitzi/preflight.css` (client mode), and `plitzi/README.md` — which says what each folder of `src/` is, instead of a
    README in every one. `src/main.ts` stays where an entry point is looked for, the CLI's all the same.
    `src/plugins/declarations.ts` is gone: a plugin is declared by its folder's `declaration.ts`, found by the server,
    `author`, `check`, `fix`, `push` and the visual test alike (`pluginDeclarations` from `@plitzi/sdk-authoring/node`;
    Vite's `import.meta.glob` in client mode).
  - `functions.plugins` is in `SSRServerConfig`'s type and checked as the server starts: a project passing its plugins'
    server halves did not typecheck.
  - **A project's source is folders that grow.** The space is `src/space/` — its `index.ts` exports it as `space` and
    assembles the rest (the catalog template's `src/site/` is `src/space/` now; `create --from` writes the space's own
    `index.ts` there, exported as `space` too). The server actions are `src/actions/` — `index.ts` lists them, one action
    a file, as `create --from` already had them — and what the server does besides serving the space is
    `src/config/serverOptions.ts`. `start:dev` watches `src/config` and `src/actions` whole.
  - **One server for every project, kept by `upgrade`.** `src/main.ts` runs what a project holds from where it lands — a
    runtime in `src/runtime/` (or built only, `vendor/runtime.bundle`), plugins built only (`vendor/plugins/`), the
    actions' connectors — so `create --from` writes no `main.ts` or `.prettierignore` of its own any more, and `upgrade`
    keeps both current in projects made from a space too. `loadRuntimeModule` (`@plitzi/sdk-server/runtime`): a project's
    runtime module, or nothing when it has none.
  - **`plitzi add runtime`** writes `src/runtime/index.ts` — run by the project's server (`npm start` answers its
    endpoints) and sent by `plitzi runtime push`, whose default entry it is now — and has `start:dev` restart on it. A
    space taken out with a runtime gets `src/runtime/index.ts` handing over the module its source starts at.
  - **`push` sends the space's files back as their CDN addresses.** `create --from` and `pull` write each CDN address as
    the project's path (`/assets/a.png`, served from `public/assets/`); `push` sent those paths as they were, and the
    space's pictures and data pointed at nothing on Plitzi. It also says, before sending, what Plitzi would not have: a
    provider reading a file `src/data/` does not hold, and a file the space names that is not on its CDN.
  - **`push` sends a project's data and its files.** Two new parts: `data` — `src/data/` whole, kept by Plitzi as the
    space's own data (private, frozen with each publish, read by the page server of the version it renders; refused when
    the space's copy changed since the project last had it, unless `--force`) — and `files` — each changed file of
    `public/assets/`, put at the same path under the space's `assets/` on its CDN, so a pull brings it back where it was.
    `create --from` and `pull` write the space's data into `src/data/`. `getData` joins the action lookups
    (`ActionLookupsConfig`), and the page server resolves `/data/<file>` through it when there is no `dataDir`.
  - **A space's data is edited in the builder and by agents.** The builder's Server view has a **Data** tab: the JSON
    files the space's server providers read (`/data/<file>`), a file list and a JSON editor, saved whole against the
    copy it read (⌘S; a newer copy is refused, a broken file named). The MCP reads it as `plitzi://data/{env}` and writes
    it with `upsertDataFile` / `deleteDataFile` (`getData` / `saveData` among the adapters; a file that is not JSON is
    refused as it is written), and the guide has a Data section. One write path for the builder, agents and `plitzi push`
    (`SpaceData` / `SpaceSaveData` over GraphQL, under `spaceManage`), one history. `DataDraft` / `DataSaveResult` are
    in `@plitzi/sdk-shared`. The builder's file list is shared by Functions and Data (`modules/FileTree`).
  - **`plitzi doctor`**: whether the project the CLI set up is whole, checked against what it is now — a developer may
    change any file. Packages (declared, installed at versions that agree, one copy of the SDK and of React), the CLI's
    files and scripts (as `upgrade` sees them, one planner for both), the file each Node script starts and every folder
    `start:dev` watches, the TypeScript configs, `.gitignore` and `.env` (never in git; the signing secret as long as the
    project's server wants it), the code Node runs as written (relative imports with their extension, JSON with its
    attribute, no JSX, every package declared — walked with esbuild), each plugin folder against its declaration, the data
    files, `src/functions/` built by the project's own sdk-server, `.plitzi/` and the skills. Each finding has an area, a
    code, the file and its fix; `--json`, `--strict`; exit 1 on an error. It never checks the space — `npm run author`
    and `check` do — and every report says so. A layout an older CLI left (`src/space.ts`, `src/author.ts`,
    `functions/` at the root…) is its own area, checked first and alone. `--fix` repairs what is simple and safe —
    that layout moved with every import, URL and script following (and the scaffold record with it), dead files,
    `.gitignore`, `"type": "module"`, a watched folder, a signing secret — then checks again; `--dry-run` says what.
    Each report ends with what to run next. `upgrade` writes no file over an older layout, and says `doctor --fix`.
    `buildFunctions` and `FunctionsBuildError` are exported from
    `@plitzi/sdk-server/functions-runner`, `MIN_SIGNING_SECRET_LENGTH` from `@plitzi/sdk-server/actions`.
  - **`--dry-run`** on every command that writes or sends — `create`, `add plugin`, `add runtime`, `pull`, `push`,
    `pack plugin`, `source`, `import`, `upload plugin`, `functions pull`/`push`, `runtime push`/`start`/`stop`/`size`/
    `vars`, `skills update`, `doctor --fix`: each file it would write (`+` new, `~` replaced, `-` removed), what it would install or run, what it would
    send and where, and none of it done. It still reads what it needs to say so.
  - **A new project is formatted from the start**, every template and mode: its first `format` changes nothing. The CLI's
    own files are in its `.prettierignore`, so formatting never turns one into a file `upgrade` believes was changed.

  ## Builder
  - **The pages panel keeps its folders as you left them** — open or closed, per space, across reloads — the way the
    style inspector keeps its sections. A folder starts closed.
  - **Usages**, a panel beside Layers: where each component, class, token, space variable and data source is used,
    page by page — what reads it and which elements — and which nothing uses, by authoring's own rule. A click selects
    the element, inside a component too.
  - **Revealing an element inside a component opens the component** (the Usages panel, ⌘P, the issues and the history all
    reveal through it); before, the selection was dropped. **Panels stay open** when a component opens or closes.
  - **The canvas dims a page's layout around its body again when the layout or its slot draws no box**
    (`display: contents`, which the efficiency guide recommends): the hole was measured as a rect of zeros and the whole
    page was dimmed. A box-less element is measured by what it holds, and the mask by the box that positions it.
  - **Elements is one category at a time.** A row of chips — each category with its count, and the space's components as
    one more — picks what the panel shows, remembered between sessions, so the panel stays the same height however many
    elements plugins add. A search looks through every category and the components at once. Each element is a tile: its
    icon, its whole name, and what it is on hover. Container, Button, Form, Form Control, Dropdown Popup, List Item, Rich
    Text, Dialog Container and Tab Container Item have icons of their own (`sdk-elements`), none shared with another
    element or with the component and snippet icons.
  - **Layers reads as a tree and is driven from the keyboard.** A guide per depth, a chevron that turns, the component's
    name beside an element that is one, and the selected row kept in view. ↑/↓, Home/End, → to open or go in, ← to close
    or go up. A row under a closed ancestor is no longer shown. (plitzi-ui's `Tree`.)
  - **Motion and preview no longer share an icon.** Playing the page's motion is a wand, which pulses while it plays;
    preview is an eye, and a pen to go back to editing.
  - **A component's settings fit their modal, however many props it has.** The modal is wider; the name and folder
    share a line, and each prop is one compact row — its name, its kind, required, remove — with what a binding writes to
    read it (`{{ props.<name> }}`) or what is wrong with it, and what it is for, beneath. The fields scroll and the buttons
    stay in view. Props and slots are titled sections, and a slot shows its id.

  ## Packages
  - **`GET /auth/continue` takes `?fallback=`**: where to go when `redirect` is refused, vetted by the same check. A sign-in
    screen's way back sends its site there, so leaving without signing in never lands on "you are signed in".
  - **Markdown renders headings you can link to and code you can copy.** A heading carries its anchor and a `#` link to
    itself; a fenced block a header with its language and a **Copy** button. The anchor is `@plitzi/sdk-shared`'s:
    `anchorOf`, `uniqueAnchor` and `markdownHeadings` (`schema/anchor`, `schema/markdownHeadings`) — what the element
    renders, what authoring checks a link against and what a table of contents is built from are one function. Needs
    `@plitzi/plitzi-ui` 1.6.31 (its `Markdown` takes `headingAnchor`).
  - **Every package declares what it imports, and nothing more.** `react` is a peer of `sdk-auth`, `sdk-event-bridge`,
    `sdk-interactions`, `sdk-style` and `sdk-variables`; `sdk-schema` depends on `immer`, `sdk-elements` on
    `@dr.pogodin/react-helmet`, `sdk-plugins` on `@plitzi/plitzi-ui`, `sdk-style` on `@plitzi/sdk-event-bridge` and
    `sdk-dev-tools` on `@plitzi/sdk-plugins` — each worked only because `@plitzi/plitzi-sdk` brought them, and failed
    installed alone or under a strict linker. `prop-types` and the `@plitzi/*` dependencies nothing imported are gone:
    `sdk-mcp` no longer declares `@plitzi/sdk-elements`, which its code does not import — it still arrives through
    `@plitzi/plitzi-sdk`.

- Updated dependencies [3bce653]
  - @plitzi/sdk-authoring@0.38.5

## 0.38.4

### Patch Changes

- 6ae4161: ## `plitzi push`: a self-hosted project back on its space

  `plitzi create --from` and `plitzi pull` took a space out as a project and kept it in step; nothing put the project's
  own changes back but a command per part, and no command at all for its pages. `plitzi push` is the way back
  (`docs/en/projects-from-spaces.md`):

  - **What changed, or what is named.** `plitzi push` sends what changed since the project last had the space — at a
    terminal, offered as a ticked list to choose from (`↑/↓`, space, Enter); `plitzi push space functions` sends only
    those parts: `space`, `functions`, `runtime`, `plugins`.
  - **In order:** each changed plugin packed and uploaded (`pack plugin` + `upload plugin`, `--cdn`/`--bucket`), the
    functions, the runtime, then the space — `src/space.ts` authored, the actions `src/actions.ts` serves and the manifests
    in `src/connectors/` — as the space's draft. Never a published environment.
  - **Never over the builder's work unseen.** The export now carries which state the draft is in (`SpaceExport.draft`),
    recorded in `.plitzi/space.json` by `create --from` and `pull`; a push names it, and a draft edited since is refused
    until `--force`. A project that never had the space may take one nobody has worked on; one holding work takes
    `--force`.
  - **Then `pull` follows it.** `.plitzi/space.json` records what was sent — only that, so a builder's change to a part
    not pushed is still the next pull's — and a project that started on its own works with `pull` from then on.
  - `@plitzi/sdk-shared/source`: `SpaceImport` / `SpaceImportResult` (`SPACE_IMPORT_FORMAT`), the push's one shape for
    both ends, beside `SpaceExport`, which gains `draft`.
  - `functions push`, `runtime push` and `upload plugin` keep their behaviour; their cores are what `push` runs.

  ## A project's folders: `tmp/` for what it writes, `.plitzi/` committed, `public/` said to be public
  - **`tmp/` is what a project writes for itself.** `@plitzi/sdk-server` keeps the plugins it builds in `tmp/.sdk-plugins`
    and resized pictures in `tmp/images` by default (were `.sdk-plugins` and `.plitzi/images`). A project the CLI writes
    puts the port it took (`tmp/dev-server.json`), the space as last authored while developing (`tmp/space.json`) and
    Playwright's output (`tmp/visual`) there too, and its `.gitignore` ignores `tmp` — one line for all of it.
  - **`.plitzi/` is committed.** The scaffold ignored it whole, so a clone lost `space.json`, `functions.json` and
    `scaffold.json` — what `pull`, `push`, `functions push` and `upgrade` stand on. Now it holds only what the CLI records.
    `npx plitzi upgrade --write` brings an existing project's `.gitignore` up.
  - **No `space/offline-data.json`.** `npm run author` checks the space and writes nothing; the server asks it for the
    documents with `--out tmp/space.json` while developing. The space is `src/space.ts`, and nothing beside it says
    otherwise.
  - **`public/` is on the internet.** The generated `README.md` and `AGENTS.md`, the CLI and authoring skills, the MCP
    guide, `@plitzi/sdk-server`'s README and the docs now say so where data goes: never a secret, a key or data only
    some visitors may read — in `public/`, or in a space's documents, which reach every visitor too.

  ## An agent leaves the project clean

  `AGENTS.md` gains **Keep the project clean** — nothing unused left behind, scratch work in `tmp/`, one of everything,
  files a reader can find, and `author`, `typecheck`, `lint`, `format` and `check` passing — and the authoring skill's
  review checklist a **Nothing left behind** section.

  ## The dev tools' X-ray is the outlines too

  The QA tab had **Outlines** (every element's box, its type and id when pointed at) and **X-ray** (the same boxes,
  fainter, with what is wired to each). They are one tool now: the X-ray draws every box with its type and id, and marks
  the wiring picked — all of it, one kind, or **Boxes only**.

  ## A new space that says where to go

  The space a new account and `plitzi create` start from keeps its welcome, and gains the three ways to change it — the
  builder, code (with the command to run) and an agent — before the guides, which are shorter. Header, navigation, main
  and footer are landmarks; the grid behind the top fades out instead of ending at an edge; the footer's line spans the
  content; the links say their words and icon themselves, with no suggestion left.

  ## Server data reads the same everywhere
  - **One shape for a provider with a `query`.** A `runtime: 'server'` provider that only reads a JSON file the server
    serves answered the body itself, while the same provider in the browser publishes `{ status, data }` — so moving it
    to the server broke every binding. `publicFileResolver` and the builder's mock now answer `{ status, data }` too:
    `<source>.data.<field>` whichever runtime.
  - **Server data is on unless a space turns it off.** The page render read a missing `rsc` as on and the connector
    resolver as off, so a server provider in a space the builder or the MCP made (neither writes `rsc`) resolved to
    nothing, silently. Both read it as on now; only `rsc: { enabled: false }` turns it off (and is warned with a server
    element). `authorSpace` writes `enabled: true` for a space that has one.
  - **Never inside a component.** The page server resolves a page's tree and its layouts only, so a server provider in a
    component rendered nothing, silently. Refused now (`server-provider-in-component`), with the fix: the provider on
    the page, the rows handed in as a prop.
  - **Bindings held to the data.** `authorSpace` takes `data` — what a provider's `query` answers — and
    `publicData(folder)` (`@plitzi/sdk-authoring/node`) reads it from `public/`. A binding onto a path the file does not
    have is warned (`path-not-in-data`) with the keys it does have. Generated projects pass it.
  - **`plitzi check` reads the data too.** A binding that reads a path its provider's answer lacks, a provider that
    failed (once, not as every element it left empty) and the rows each list rendered (`dataIssues`). `--ssr` names what
    the server's HTML lacks that the hydrated page has. The dev tools' badge and panel (`data-plitzi-devtools`) are hidden
    while `check` and `shot` look.

  ## Authoring, clearer where agents tripped
  - **`controls` on a button** (`aria-controls`): named by the element's id; authoring gives that element the anchor and
    refuses an id the space lacks (`controls-unknown`); a saved document naming no anchor is warned
    (`controls-no-anchor`). The accordion recipe uses it.
  - **`live` on a container** (`aria-live`, `polite` or `assertive`) for words that change while a visitor reads them.
  - **`subType: 'p'`** for a paragraph made of parts; `span-holds-block` covers it.
  - **`formControl` types `search`, `url` and `tel`.**
  - **Images:** no `src` draws the SDK's own placeholder (the CDN one answered 404); `resize: false` keeps a picture as
    written; an SVG is never resized — `/_plitzi/img` redirects to it (`307`) instead of refusing it.
  - **Messages:** an id taken by another page or layout names it and the id to write; a hyphenated source in a template
    (`list_study-plans`) is explained as valid; an unknown CSS property says to write it in `customCss`; an unknown
    variant on `custom` says it is never a prop of the component it hosts.
  - **`plitzi explain` knows the helpers** — `bindTemplate`, `visibleWhen`, `variantFrom`, `activeOn`, `activeWhen`,
    `when`, `named`, `scope`, `source`, `twig` — and `motion`, from the presets the SDK plays (`MOTION_ENTERS`,
    `MOTION_TRIGGERS`, `MOTION_LOOPS`, now exported). `--list helpers` lists them.
  - **`plitzi shot`** writes to `tmp/shots/` by default, and a full page shows the arrivals tied to the scroll as they
    end. `inspectPage` no longer reports an image a hidden ancestor hides.
  - **Style inspector:** `container-type` in Size.
  - **New recipes:** `server-data.ts`, `accordion.ts`.

  ## Matching a page to another, measured
  - **A whole page is the whole page.** The SDK scrolls a pane of its own, so `shot`'s full-page picture was one
    screen; the pane is unrolled now (`unrollPage`) — the viewport untouched, so a `100vh` hero stays one screen.
  - **`plitzi shot --compare` says why, not only how much.** Every lazy picture on both pages is loaded before they are
    taken (`loadImages`), so a section no longer swings between 23 % and 40 % on how many covers had arrived. Each section
    is compared where it is on the other page (`alignPictures` over row profiles): a page 400 px longer is said once, with
    the section the drift starts at, instead of a footer with the same styles reading 100 %. And the texts both pages
    have are paired (`pageTexts`, `compareTexts`), each with what it does differently there —
    `h1 "Learn CSS" — font-size 68px → 60px · y +19px` — position less the drift of its section. `comparePictures` takes
    its options as an object now (`{ regions, tolerance, align }`).
  - **`--scheme` is the space's theme.** A space whose default is dark painted dark under `--scheme light`, and the file
    said light. `check` and `shot` now set the `theme` cookie a visitor's toggle writes; left out, the space's default is
    pictured and the file is named by the theme actually painted.

  ## `motion: { on: 'view' }` arrives once

  `view` was tied to the scroll both ways: cards faded out again as the reader scrolled back up. Now it plays once, the
  first time the element comes into view, with its `duration`, and stays — `revealOnView` (`@plitzi/sdk-shared/schema/
motionReveal`), one observer under the SDK's root, marks it `data-motion-seen`. The scroll-driven arrival is
  `on: 'scroll'`. A page read without scripts shows them as they end (`@media (scripting: none)`); the builder's previews
  and the MCP's local screenshots hold motion at its end. The builder's Motion tab has the three.

  The builder's preview plays motion as the published page does. It held everything at its end, and nothing marked
  the canvas `data-hydrated`, so neither the loops nor a space's own `[data-hydrated]` animations ever started there.
  Now an arrival plays as it comes into view, and the loops and keyframes run; **▶** on the canvas being edited runs the
  space's own `[data-hydrated]` loops too. The motion guide adds the rule this needs from a space: `[data-hydrated]` is for
  loops; an entrance of its own that plays once (`transform`/`opacity` only) plays from the first paint with
  `backwards`, as the presets do — gated on hydration it jumps when the page goes live, and a canvas that never goes
  live holds it on its first frame.

  ## Thirteen ways in, nine loops

  `motion` grows from six arrivals and four loops to thirteen and nine, all still `opacity` and the transforms:

  - **Bold arrivals:** `slide-up` (from well below), `zoom-in` (from 60%), `zoom-out` (settling from 125%), `tilt`
    (rising as it turns straight), `spin-in` (half a turn as it grows).
  - **Springy arrivals:** `pop` overshoots and settles; `bounce-in` falls into place and bounces.
  - **Loops:** `bounce`, `wobble`, `orbit` (a slow circle round where it is), `heartbeat`, `drift`.

  An arrival is now a list of frames (`MOTION_ENTER_FRAMES` in `@plitzi/sdk-shared/schema/motion`; `MOTION_ENTER_FROM`
  is its first), and so is a loop (`MOTION_LOOP_FRAMES[name].frames`, replacing `transform`/`at`). Arrivals move the
  individual `translate`, `scale` and `rotate`, so they still compose with an element's own `transform` and with a loop.
  The builder's Motion tab previews every frame; authoring, the MCP, `explain motion` and GraphQL read the same lists.

  An arrival from the side no longer scrolls the page sideways. `slide-left` starts 32px to the right of where it lands,
  past a phone's 16px gutter, and until it had played the page could be dragged sideways. The SDK's root clips that way
  now (`overflow-x: clip`, which keeps the window the scroller: sticky bars and scroll timelines are untouched), and the
  builder's preview does the same. Content wider than the page is cut rather than scrolling the page — give it a box of
  its own with `overflow-x: auto`.

  **3D and the transform parts are style properties.** `transform-style`, `perspective-origin`, `backface-visibility`,
  `translate`, `rotate` and `scale` join the vocabulary (they were refused as `css-property-unknown` and had to go in
  `customCss`); `scale: 0.94` is a factor, not pixels.

  **The builder's placeholder for an empty element is 24px** (was 50px), one size for every element that has one. It
  is a minimum, so it also grew empty shapes with a size of their own — a dot, a planet — while editing; 24px is still
  a box to see, pick and drop into.

  The desktop app's window was blank: authoring, run in the renderer to build the rail, asked Vite's `process` shim for
  a working directory it does not have. It reads one only where there is one now — and only when a class conflict is
  reported, rather than for every element of every space it writes.

  ## Authoring advice that knows where and when
  - **`class-conflict` says where both declarations are:** `styles('md-menu-button') at src/components/dropdown.ts:12,
used by button at …, and styles('md-menu-button') at src/site/layout.ts:8, used by …` — `styles()` records its line as
    an element factory does.
  - **`repeated-shape` leaves controls alone.** Siblings that read different sources or write different state keys — a
    menu for the language, one for the level — are not offered as a list.
  - **`quiet: ['repeated-shape']`** on an element says a suggestion was left on purpose, and it is not offered again.
    Only suggestions' codes (`quiet-unknown`). It is saved on the element (`definition.quiet`), so the builder's problems
    panel, the MCP's `upsertElement`/`patchElement` and a project pulled back with `plitzi pull` all leave it alone.

  ## What the docs say is what the code does

  A pass across authoring's own messages, the skills, the MCP guide, `docs/en`, the CLI's README and the website, so an
  agent reading two of them is never told two things:

  - **A binding's `source` is the bound value, and only that.** With no value yet it fell back to the attribute's
    current one — `sourceTo` — so `{{ source|default('…') }}` never took its default and `{{ source ? … }}` read an
    element's placeholder ("Text") as an answer. It is `undefined` until the source has a value now; `sourceTo` is still
    the value before.
  - **`explain` writes a step the way its builder is called:** `delay(ms)`, `openModal('modal-id', data?)`,
    `scrollBy('row-id', { x: '80%' })` — not `delay(…)` above the document's param names, which read as `delay({ time })`.
  - **A page field nobody takes is told what it was probably for** — `seo` → `seoTitle` and `seoDescription` — instead of a
    hint about keeping state appended to every one.
  - Docs set straight: an element's id is `data-plitzi-el` in the page (`data-id` is the builder's, with debugging on);
    a visibility condition writes nothing while its source has no value and is a yes or a no once it has one; `mobile`
    is up to and including 48rem; `loadStrategy` defaults by type (`lazy` for a modal); the accessibility codes listed
    in full everywhere (`embed-without-title`, `dropdown-without-control`, `controls-no-anchor`); the generated
    `AGENTS.md` says a repeated block is a component and rows of data a list, as the skill does; `plitzi runtime` is
    documented in the CLI's README, its skill and the website, which no longer says state across requests needs a
    server of your own.

- Updated dependencies [6ae4161]
  - @plitzi/sdk-authoring@0.38.4

## 0.38.3

### Patch Changes

- e047e1d: ## `plitzi upgrade`: a project brought up to its CLI

  A project written by an older CLI had no way up but `plitzi create` in a scratch folder and a file-by-file comparison:
  `skills update` brought the skills and nothing else, so the `check` and `shot` scripts they teach did not exist.
  `plitzi upgrade` (also `update`) shows what this CLI writes today for what is the CLI's in the project, and `--write`
  makes it. One part or several: `plitzi upgrade skills`, `plitzi upgrade files packages`.

  - **`files`:** the CLI's machinery — `author.ts`, `main.ts`, the Playwright, TypeScript and lint configs, AGENTS.md. One
    nobody changed since the CLI wrote it is replaced, a missing one added; one the project made its own is shown as a
    diff and left, until `--take <file>` (or `all`). `plitzi create` now records what it wrote, by digest, in
    `.plitzi/scaffold.json`; a project made before that sees every file that differs as its own.
  - **`packages`:** `package.json` merged, never replaced — the scripts and dependencies it lacks added, `@plitzi/*`
    raised to this version, then the install (`--no-install` to leave it). A script of the project's own stays.
  - **`skills`:** `.claude/skills/plitzi-*` from the packages installed, each replaced whole, and the ones a newer CLI
    writes added. `plitzi skills update` is `plitzi upgrade skills --write`.
  - **`renames`:** a name a version renamed with no alias, at its file and line — `canTemplate` → `canSnippet`,
    `authorTemplate` → `authorSnippet` and its kin (renamed only where imported from `@plitzi/sdk-authoring`) — renamed
    with `--write`.

  `npm run author` says when the skills or the CLI's files are older than the SDK installed, and `plitzi --version`
  prints the CLI's.

  ## Page checks that can be the definition of done

  `inspectPage`, `plitzi check` and the scaffold's visual test failed pages that were whole, so an agent learnt to ignore
  them:

  - **A breakpoint hiding an element on purpose** — the desktop navigation on a phone, a bottom bar only a phone shows —
    is no longer "not visible": an element whose `display` or `visibility` a breakpoint rule sets is checked at the width
    it shows at.
  - **A lazy image out of sight** waits whichever side it is out of: below the fold, as before, or beside the screen in a
    carousel's track — cut off by any ancestor that clips, as the browser decides when to fetch it.
  - **A plugin that draws nothing** says so: `drawsNothing: true` in its declaration (a clock that fires a flow), and its
    handle is `boxless`, so no check waits for it on screen.

  `plitzi check --json` and `PageReport` carry `issues` beside `problems`: each with its `code` (`element-hidden`,
  `image-not-loaded`, `sideways-scroll`…), the `elementId` it is about and, in `check`, the `width`.

  ## Authoring
  - **A link's `content` names it.** `control-without-name` read only a link's `label`, so applying the
    `content-attribute` suggestion as written turned every link into a warning.
  - **`plitzi fix` writes `content-attribute`** where it has one reading: a button's or link's children that are only
    `text(…)` and `fontAwesome({ icon })` become its own `content` and `icon` — the words kept as written, an import left
    unused taken out. A child with an id, options or a class of the space's own stays, and is said. `npm run author`'s
    `[fix]` line counts these too.
  - **The recipes, the skill's examples and the catalog template** hold to the suggestions as well as the warnings, and
    their tests say so: six recipes and the template wrote a link's or a button's words as a child.

  ## Declared motion — in code, in the builder and over MCP

  An element says how it arrives and whether it keeps moving with `motion`, and the SDK's stylesheet plays it — no
  keyframes to write: `{ enter: 'fade-up', on: 'view' }` arrives as it scrolls into view, `{ enter: 'scale', stagger:
60 }` brings its children one by one (a grid, a list's rows), `{ loop: 'float' }` keeps it moving. Enters: `fade`,
  `fade-up`, `fade-down`, `slide-left`, `slide-right`, `scale`; loops: `float`, `pulse`, `spin`, `sway`; `duration`,
  `delay`, `stagger` in ms. Opacity and the transforms only — an arrival on `translate`/`scale`, so it composes with an
  element's own `transform` — a loop held until the page is live (`data-hydrated`), and none of it for a visitor who asked
  for less motion. `view` follows the scroll where the browser has scroll timelines and plays on load where not.

  - **Authoring:** `motion` on any factory; refused where it cannot play (`motion-invalid`, `motion-no-tag`), and carried
    by `specFromSpace` and `compareSpaces`.
  - **Builder:** a **Motion** tab in an element's tools: the presets as chips, a stage that plays the one pointed at (a
    loop shown stronger than the page plays it, and saying so), when and how long, children one by one, and the choices
    read back as a sentence — laid out side by side once the sidebar is wide enough. The canvas holds motion still while
    editing; **▶** in the header (or **Play on the canvas** in the tab) plays it from the start, restarting what already
    played, and an arrival tied to the scroll plays by the clock there, where it is usually in view already.
  - **MCP:** `motion` on `upsertElement` and `patchElement`, checked the same way; the guide names the presets.
  - **Schema:** `definition.motion` (`ElementMotion`, `@plitzi/sdk-shared/schema/motion` — the presets, `motionProblems`,
    `motionAttributes`, `isMotionAnimation`, and each preset's frames, which the stylesheet is tested against), in both
    init queries. **The platform's GraphQL schema has to declare `SpaceElementMotion`
    before this version's builder or SDK queries it.**

  ## Dev tools QA: x-ray and motion

  The **QA** tab gains an **X-ray**: every element the document wires something to — bound to data, shown on a condition,
  running a flow, moving, behind a flag — outlined in its colour and named on the page, read from the space's document by
  the element's name; its legend counts each kind on the page and picks one to show alone. Beside **Pause**, **Slow**
  plays every animation at a quarter of its speed and **Replay** plays the declared motion again from the start, without
  reloading the page.

  ## Plugins that draw

  `useCanvas2d`, `useWebGL`, `useWebGL2` and `useAnimationFrame` (`@plitzi/plitzi-sdk`): a canvas sized to the device (at
  most 2×), followed as it resizes, animating only while somebody can see it move — a live page, no reduced motion, the
  tab in front, the canvas on screen — and one still frame otherwise (the builder included). `createShaderProgram`
  compiles and links, and a shader that fails throws a `ShaderError` with the driver's log, printed as
  `[plugin <type> "<id>"] fragment shader failed: …` instead of an empty canvas; `error` and `ready` say where it is.
  `useReducedMotion` for the rest.

  ## A space re-authored without a restart

  A project's `npm run start:dev` restarts for its server code and its plugins only: a save to the space is re-authored
  in a process of its own and every open page loads again (`server.reloadPages()` over an SSE endpoint, on with
  `createServer({ devReload: true })` — never by `devMode` alone, since every open page holds a connection for it); an
  edit authoring refuses is printed and the page keeps the last space that authored. A shutdown also ends WebSockets at
  once (`1001`, going away) rather than waiting out the grace — the ten seconds a restart used to wait on an open page.

  ## Checks and authoring, from the stripe.com experiment
  - **A component's instance** is found by its own name: its root carries `data-plitzi-instance`, and the instance's
    handle selects it — `inspectPage` no longer reports every named instance as missing.
  - **Hidden at this width on purpose** — the burger on a desktop, the desktop menu on a phone — is listed apart
    (`hiddenAtWidth`, and a dim line under `plitzi check`'s ✓) rather than as a problem.
  - **An element whose every child is conditional** — four flyouts in one list, each opening on the state that names
    it — is conditional too: at rest it shows nothing, and that is it working.
  - **A carousel that scrolls by itself** (`overflow-x: auto`) is not the page scrolling sideways; the page's own pane
    still is.
  - **Templates:** `{{ state.faq ?? -1 }}` — a sign on the right of `??` — reads.
  - **A plugin attribute named as an element field** (`variant`, `class`, `id`…) is warned about
    (`plugin-attribute-reserved`): a factory never hands it to the plugin. A `variant` no class or type style declares is
    `unknown-variant`.
  - **Lists:** a list with `items` renders as the `<ul>` (or `<ol>`) its `subType` says — it was a `<div>` — with no
    markers and the same spacing, so a page looks as it did; the builder offers the list type for it too. Its rows are
    `<li>`s: `list-row-not-li` warns of one that is not — a plain container is made one by `fixSpace`, a link or a button
    is wrapped — and the recipes, the catalog template and the docs write rows as `listItem`.
  - **CSS:** `mask-size`, `mask-position`, `mask-repeat`, `mask-composite`, `-webkit-mask-image`,
    `-webkit-background-clip`, `box-decoration-break` and `-webkit-box-decoration-break`.
  - **`plitzi shot`:** `--clip <element>`, `--scroll-to <element>` and `--viewport`; `--frames` takes the same framing.
  - **SVG from files:** `svgFile` and `svgFiles` (`@plitzi/sdk-authoring/node`) read a logo or a folder of them,
    compacted (`compactSvg`, also on the main entry), instead of strings in the space's source.
  - The plugin scaffolds say that an inline `style` on `RootElement` outranks the element's classes.

- Updated dependencies [e047e1d]
  - @plitzi/sdk-authoring@0.38.3

## 0.38.2

### Patch Changes

- v0.38.2
- Updated dependencies
  - @plitzi/sdk-authoring@0.38.2

## 0.38.1

### Patch Changes

- 266e691: ## A shutdown that does not wait on idle connections

  A server shutting down while it answered a request waited, once the answer was sent, for the client to let go of the
  keep-alive connection it came on — three seconds for Node's own `fetch`, longer for others — before it could stop. The
  connection is now closed as soon as its answer is finished.

- Updated dependencies [266e691]
  - @plitzi/sdk-authoring@0.38.1

## 0.38.0

### Minor Changes

- v0.38.0

### Patch Changes

- Updated dependencies
  - @plitzi/sdk-authoring@0.38.0

## 0.37.10

### Patch Changes

- 8d1cc02: ## The builder's sidebar, one entry per subject

  From 21 entries to 9. **Elements** ends with the space's **Components**, one search for both — each is dragged
  onto the canvas the same way. **Server** gathers Actions, Functions, Connectors, Credentials and Runtime behind tabs, with
  the warning that a space has no server-rendered deployment said once above them. **Variables** holds Feature Flags,
  **Assets** holds files and fonts, **Settings** holds Visitors, the Pages panel opens the **Sitemap** in place of the
  canvas, and **History** moved to the header beside undo and redo. Each grouped entry remembers the tab left open.

  The builder is drawn with the website's design system: Geist and Geist Mono, the `#5b3df5` violet, cool neutrals and
  8 / 10 / 14px radii, from the tokens `@plitzi/plitzi-ui/theme.css` now ships. The published SDK stylesheet does not
  take them, so a space's own elements look as they did.

  The Sitemap is drawn by `TreeCanvas`, a new `@plitzi/plitzi-ui` component: the site laid out as a tree on its own, panned
  and zoomed like a design canvas, a page moved by dropping it onto a folder or onto the top level. `@xyflow/react` — and
  zustand and d3 with it — is no longer a dependency of the builder.
  From the map a page is found (search lights it and the folders leading to it), opened in the canvas (double click,
  Enter or its card), and created inside a folder; folders fold away what they hold, remembered between visits; arrows walk
  it. Each card says who may open the page, its layout, the flag it exists under, where it sends somebody it refuses, and
  marks its dynamic segments and the page being edited. Fixed on the way: a page with no access level was labelled
  "Public", which in Plitzi means guests only — it is open to everyone, and now says so.

  ## Feature flags
  - **What they are:** `schema.flags`, a space's switches by name — a default and rules over the environment, the host,
    the URL and the visitor. Read with the document, stored apart from its snapshots: one set per environment, turned
    without a new revision; a snapshot keeps a copy, read only when the environment's flags (and their Redis copy)
    cannot be. See `docs/en/feature-flags.md`.
  - **Caches follow them:** `SSRSpaceDeployment.flagsVersion` (the flags' hash) keys the HTML, RSC and `offlineData`
    caches of `@plitzi/sdk-server`; `createCloudAdapters` probes `flagsHash` and fetches `SpaceFlags` only when it moved
    — a pinned revision included — and keeps the last flags in its shared cache for a cold start with Plitzi down.
  - **Who decides:** the space, then the server rendering it (`createServer({ flags })`), then the SDK embedding it (the
    `flags` prop), then a tester (the dev tools' Flags tab, only where debugging is authorized) — each only for flags the
    space declares.
  - **Gating:** `definition.flag: { name, is }` renders an element only while the flag agrees — not a visibility: gated
    off, none of it is rendered, on the server or in the browser, and RSC resolves no data for it. A gated page is not
    found. Its declaration still ships with the space's document: a flag switches a feature off, it does not hide it.
  - **Reading:** the `flags` global source (`{{ flags.x }}`), `useFlag(name)` for plugins, and `flags` in a server
    action's scope (the `getFlags` action lookup).
  - **Builder:** Feature Flags beside the variables (declare, rule, force in the canvas, publish), the gate in an element's tools, a
    marker in the tree. Its own flags come from the platform (`PlatformFlags`) instead of a constant.
  - **Authoring and MCP:** `SpaceSpec.flags`, `flag: 'name' | '!name'` on elements and pages, linter codes
    `flag-undeclared`, `flag-unknown`, `flag-unused`, `flag-rule-empty`; MCP `upsertFlag`, `deleteFlag`, `flag` on
    element and page ops, `plitzi://flags/{env}`.
  - **Global sources** are one list now (`@plitzi/sdk-shared/dataSource/globalSources`), read by the runtime and the
    authoring validator alike.

  ## Element templates are Snippets

  What the builder saves from a subtree and drops into a page was called a template, the word a space's own starting
  point already goes by. It is a **snippet** now, everywhere, with no alias for the old names:

  - **Builder:** "Save as snippet" on an element, **Snippets** in the resources list. A snippet has an icon of its own
    (an object group) beside the component's cube, in the canvas overlay and the context menu alike, and each says on
    hover what sets it apart: a component stays linked, a snippet is a copy.
  - **CDN:** a snippet is uploaded to `snippets/` in the space's folder, with the resource type `snippet`. A file already
    in `templates/` is no longer listed as one: upload it again.
  - **Authoring:** `authorSnippet`, `validateSnippet`, `SnippetSpec` and `AuthoredSnippet`, which returns `{ snippet,
warnings }`. The validator codes are `SNIPPET_*`.
  - **Shared and schema:** the `Snippet` type (`@plitzi/sdk-shared/types/SnippetTypes`), `SpaceAddSnippet` and
    `SPACE_ADD_SNIPPET`, `SCHEMA_ADD_SNIPPET` and `STYLE_ADD_SNIPPET`, `schemaAddSnippet` / `styleAddSnippet` on the
    event bridge, and `FlatMap.flatAsSnippet`.
  - **Plugins:** the builder config key `canTemplate` is `canSnippet`.
  - **One document, whoever writes it:** a snippet's `schema` is only what travels — `flat` and `variables` — whether
    `authorSnippet` wrote it or the builder saved it. Until now an authored one carried a whole space (`pages: []`, its
    settings), which the builder's preview laid over the space being edited, and one the builder saved failed
    `validateSnippet` (`INVALID_PAGES`).
  - **The same snippet, dropped twice:** the second drop renamed its elements in the editor while the server was sent
    the names it arrived with, refused them as taken, and the drop was undone. The names are now fitted where the
    snippet is dropped (`fitSnippet`, `@plitzi/sdk-schema/helpers/fitSnippet`) and carried by the insert to the server
    and every collaborator; `SCHEMA_ADD_SNIPPET` inserts under them and refuses a name taken since, as the server does.
    `SpaceAddSnippet` checks what it is sent against the `SPACE_ADD_SNIPPET` event before applying it.
  - **A snippet never restyles the space it lands in:** a class it brings under a name the space uses for something
    else is renamed (`card` → `card-2`) on its rule, its elements and the rules naming it as an ancestor, and its CSS
    recompiled; one that says the same is shared. The space keeps its rules for element types and its tokens, and a
    snippet's tokens the space lacks are now added — the editor merged its rules only, and the server neither
    (`mergeSnippetStyle`, `@plitzi/sdk-shared/style/snippetStyle`; `SnippetStyle`; `STYLE_ADD_SNIPPET` carries `style`).
  - **A snippet is known by what it holds:** `isSnippet` (`@plitzi/sdk-shared/schema/snippet`). A JSON uploaded in
    **Assets** that is a snippet goes among the snippets — before, an authored one landed as a plain file — and an upload
    declared a snippet that is not one is refused. A file among the snippets the builder cannot read is shown as such,
    with a way to remove it, instead of breaking the panel.
  - **Saving says how it went:** "Save as snippet" announces the snippet once the upload answered, and says why when it
    did not — it used to report it created before knowing, and from the context menu said nothing at all.

  Space templates — what a new space starts as — keep their name.

  ## A link to a section of a page
  - **`anchor`** on any element is its `id` in the DOM — the element's own id only ever reached it as `data-id` — so
    `/page#plans` has somewhere to land. Written by `authorSpace` (`anchor: 'plans'`), the builder (the element's
    **Anchor** field), the MCP (`upsertElement` / `patchElement`) and read back by `specFromSpace`.
  - **`link` takes `hash`**: `link({ href: 'home', hash: 'plans' })` goes to `/#plans`; a flow's `navigate('home#plans')`
    resolves the page and keeps the fragment.
  - **The router scrolls to the fragment** after every client-side navigation and on arrival, and waits up to 3 s for a
    section that renders once its data arrives — a visitor who scrolls first is left where they are.
  - **Refused while authoring:** an anchor that is not lowercase letters, digits and `-` (`anchor-invalid`), one on an
    element with no tag (`anchor-no-tag`), inside a list row or a component (`anchor-repeated`), twice on one page with
    its layouts (`anchor-duplicate`), and a link to a section the page does not have (`anchor-missing`).

  ## Every problem in one run
  - **`authorSpace` reports everything it cannot write at once**, as a `SpaceRefusedError` whose `refusals` list each
    one — instead of stopping at the first. An element it cannot write is left out and its siblings carry on; a class
    worn with `css`, `states` or a `selector` of its own is reported and written with the class, so the linter still
    reads the rest of the space and its findings join the same report.
  - **Each problem says where:** the line of your own code that called the factory (`src/site/home.ts:417`) and the
    nearest named element with the steps from it (`"store-footer" › container[1]`) — not a path of indices.
  - **The project's `npm run author`** prints one line on success, the numbered problems (no stack from inside the
    package) on failure, and one JSON object with `--json`.

  ## A class, plus one thing

  `class: [cover, { opacity: '0.25' }]` puts rules of the element's own on top of the classes it wears — the commonest
  shape there is, which until now took a class of its own every time. The rules become the class `<id>--own`, declared
  after every shared class so it wins over them, editable in the builder like any class; they take states and
  breakpoints as `styles()` does, need the element's `id`, and read back from a document as the same inline object.

  ## Every few seconds, with no plugin

  `onInterval(ms)` is a trigger every element has: a flow that repeats every `ms` milliseconds — an autoplay, a clock, a
  refresh — while the element is mounted and the tab is in view, and never in the builder outside preview. Each flow
  names its own interval and counts its own ticks (`{{ <step>.count }}`); one below 250 ms is refused (`trigger-interval`).
  It is in the builder's flow editor beside `onKey`, and `@plitzi/sdk-shared/helpers/interval` holds the rule all of them
  read.

  ## Data in `public/`, in the page from the first byte
  - **`plitzi create --mode server`** writes `public/data/` and passes `publicDir` to `createServer`: `public/data/*.json`
    is served with no change to `src/main.ts`.
  - **A server provider reads a file of the server's own:** an `apiContainer` with `runtime: 'server'` and a `query`
    that is a plain path in `publicDir` (`/data/home.json`) is resolved by the page server from disk — no connector or
    action configured — so the page arrives with the section in it rather than fetching it after load. A URL, a path
    outside `publicDir` or a `query` with `{{tokens}}` is left to the browser as before.

  ## A project's server, findable
  - **`npm start` starts beside whatever holds 8080** while developing: the next free port (`freePort`, from
    `@plitzi/sdk-server`), printed and written to `.plitzi/dev-server.json`. With `PORT` set, that port or an error.
  - **`/health` answers with the space's name**, and `npm run shot` checks it before taking a picture — another server
    on the port is reported, instead of photographed. `playwright.config.ts` and `shot` read the port from `PORT`, else
    from `.plitzi/dev-server.json`.

  ## Every document type, from the package you author with

  `@plitzi/sdk-authoring` exports the types of what it writes — `Schema`, `Style`, `SpaceFont`, `Element` and the rest
  of the documents, plus `SchemaValidationError`, `SchemaValidationOptions` and `SchemaValidationResult` — so a project
  types its own helpers without reaching into `@plitzi/sdk-shared`.

  ## Breakpoint warnings that read `display: none`

  `tablet-rule-skips-mobile` no longer warns about a tablet rule the phone hides anyway: an element with
  `display: none` under `mobile` never shows the rule it skips. When it does warn, it points to `compact`, which reaches
  both.

  ## An inline container

  `container({ subType: 'span' })` renders a `<span>`: a dot before a title, a word dressed apart, a badge in a line of
  text — inline by default, and in the builder's container settings as "Span (inline)". A span holding a heading, a
  paragraph, a list, a form or prose is warned about (`span-holds-block`).

  ## Every problem has a code, and a page that cannot miss one
  - **Every refusal and warning carries a code** — `[class-and-css]`, `[id-taken]`, `[tablet-rule-skips-mobile]` — in
    the message and in `SpaceRefusedError.refusals[].code`. `AUTHORING_CODES` (exported) is the one table they are raised
    from: whether each is refused or warned, what was wrong and what to write instead. A check raised with a code that is
    not in it does not compile.
  - **The skill's `authoring-errors.md` is generated from that table**, as is the website's Authoring errors page
    (`authoringCodesTable`), so neither can miss a code; a test fails when the page and the table disagree.
  - `AuthoringError` is what a factory or `authorSpace` throws for one problem on its own, with its `code` and `reason`.

  ## The skills, packaged for a project
  - **A cheatsheet to start from** (`CHEATSHEET.md`): the factories, fields, steps and the problems met most, on one
    page. `SKILL.md` starts there, says what to read for each kind of task, and what never to read whole.
  - **Recipes by intent, as files** (`recipes/*.ts`): show data from a file, filter a list, a detail page, link to a
    section, something every few seconds (a carousel), a marquee, a link built from a row, forms and modals, a feature
    flag, a plugin, controls usable without sight, styling, and an embed or an SVG. CI authors each one: a recipe that
    stops authoring fails the build.
  - **Every link in a skill resolves inside a project**, and none names a file only the workspace has; a test walks them
    as `plitzi create` copies them. Realtime channels have a reference of their own.
  - **Each skill file has a budget** — about 4k tokens for a `SKILL.md`, 3k for a reference — held by a test.
  - **When to use the MCP and when the CLI**, in both skills: the MCP for a space that lives on Plitzi, the CLI for one
    that lives in code; a sign-in nobody can give never blocks the second.
  - New guidance: animations (keyframes, entering with `visible`, pausing on hover, staggering), a list's `index` as
    text, rows kept by position, a provider around a layout's slot, checking motion in a test.

  ## A project an agent finds its way around
  - **`AGENTS.md` says the port, where data goes, how to look at a page, and what not to read**: the generated
    `space/offline-data.json`, `.sdk-plugins/`, a large `public/data/*.json` and the bundles in `node_modules`.
  - **`plitzi data describe <file>`** prints a JSON file's shape — every field, its type, how many rows have it — and one
    row of its longest list; `--json` for a tool.
  - **Quiet by default:** the server prints only what goes wrong (`npm start -- --verbose` for every request), and
    `typecheck` one line per error.
  - **The welcome space follows the skill's rules:** a box one class owns whole is a shorthand; a test holds it to that.
  - `.claude` is left out of a project's lint and formatting.

  ## Problems over MCP come with their code and their fix

  An agent editing a space over MCP has no skill page to look a code up in: each problem a batch meets now leads with its
  `[code]` and its hint says what to write instead, from the same `AUTHORING_CODES` row `authorSpace` raises it from
  (`authoringCodeEntry(code)` looks one up).

  ## Scrolling, as steps
  - **`scrollBy`, `scrollTo` and `scrollIntoView`** are callbacks every element answers: `scrollBy('cards', { x: '80%' })`
    moves a box by most of what it shows, `scrollTo('cards', { x: 'end' })` to an end or a place, `scrollIntoView` brings
    an element into view. In the builder's flow editor, in authoring and over MCP.
  - **`onScroll`** fires as an element's box moves — at most once a frame, and once on mount — with
    `{ x, y, atStart, atEnd }`, so an arrow can hide at the end already reached (recipe: `recipes/scroll-a-row.ts`).

  ## A list names its rows by the field you choose

  `list({ itemKey: 'slug' })` keys each row by that field of its item, so a row's state follows its item when the list is
  filtered or reordered, and a row whose item changes mounts again — a one-row list showing the current slide replays its
  entrance. Left out, rows follow the items' `id` (when every item has its own), else their position. In the builder it
  is the list's "Row key"; `list-item-key-missing` warns when fixed items lack it or share one.

  ## A skeleton while a provider loads

  `apiContainer({ loadingSlot: 'catalog-skeleton' })` names one of its children to show in place of the others until the
  first answer arrives — the shape of what is coming — and to drop after it. In the builder every child shows, so the
  slot is edited beside what it stands for; `loading-slot-unknown` refuses a slot no child answers to.

  ## `plitzi create --template blank`

  A space written in the project can start empty: tokens for both themes, a layout whose `site-main` the pages render in,
  one page, `public/data/` and no example plugin — for a project that is about to be a specific site, where the welcome
  tour is the first thing that would be deleted. `emptySpaceSpec` / `emptySpaceSource` in `@plitzi/sdk-authoring`.

  ## `plitzi add plugin` writes the shape it is told

  `--prop interval:number=5000`, `--trigger onTick:count`, `--callback reset` and `--headless` write an element in its
  final shape — typed props with defaults, bindable and with a control each in its panel; a `use<Name>Events()` hook that
  fires its events with typed payloads; a function per action; and, headless, hidden on a page and a badge in the builder
  — instead of the counter example, which is what it writes without them. Flags that cannot make an element (a type that
  is not one, an event every element already fires, a name used twice) are refused with how to write them, and the files
  are written as the project's Prettier writes them.

  ## Skills that say their version, and `plitzi skills update`

  The skills `plitzi create` copies into a project carry the version of the package they came from (`version:` in
  `SKILL.md`). `npm run author` says when the authoring skill is older than the `@plitzi/sdk-authoring` installed, and
  `plitzi skills update` replaces each Plitzi skill with the installed package's — whole, leaving any other skill alone.
  The CLI skill's references for `create --from` / `pull` and for a space's functions are files of their own now, read
  when a task names them.

  ## `plitzi explain`

  What a name means when authoring, in a few lines: an element (its attributes and their values, what it fires and
  answers, its slots), a step (its params and the function that writes it), a trigger (what it hands its flow, what fires
  it), a problem's code (what was wrong, what to write instead) or a transformer. `--list steps` names every one of a
  kind, `--json` answers in one object, and over MCP it is the resource `plitzi://explain/{name}`. Read from the same
  catalogues the checks use (`explain`, `explainList`, `explanationText` in `@plitzi/sdk-authoring`).

  ## `plitzi check` and `plitzi shot`: a page in numbers before pictures
  - **`plitzi check / --width 1440,390`** says whether a page of the running project is whole, in text: every element the
    space owes it on screen (or why not), no broken image, no sideways scroll, no text in the colour behind it, no console
    error, no refused request — per width, `--json` for a tool. A space in code is checked against what each page owes;
    any other, against what every page does.
  - **`plitzi shot`** takes the picture, and `--compare <url>` puts the same page of another site beside it — the
    differences in red, and the share that differs in each landmark (`section#plans 14%`); `--frames 4 --every 500` says
    what moves; `--wait-for` and `--reduced-motion` set it up. The comparison runs in the browser
    (`comparePictures`, `pageRegions` in `@plitzi/sdk-authoring`), so nothing is installed for it.
  - Both use the project's own Playwright and refuse a port that answers as another project. A project `create` writes
    installs `@plitzi/cli` and runs them as `npm run check` / `npm run shot`, which replaces its `scripts/shot.ts`.

  ## The builder's problems panel says the fix

  Each problem in the builder's panel shows what to write instead, from the same `AUTHORING_CODES` row `authorSpace` and
  the MCP use — `SpaceIssue.fix` over GraphQL, its code set apart.

  ## Scroll snap, and anchors under a fixed header

  `scroll-snap-type`, `scroll-snap-align` and `scroll-snap-stop` — a row of cards that comes to rest on a card — and
  `scroll-padding-top` / `scroll-margin-top` — an anchor that lands below a fixed header rather than under it — are part
  of the style vocabulary, with a "Scroll snap" section in the style editor.

  ## CSS as a React style object, and a value per breakpoint in place
  - **camelCase keys and numbers:** `{ paddingTop: 8, fontWeight: 800, WebkitLineClamp: 2 }` is `padding-top: 8px`,
    `font-weight: 800`, `-webkit-line-clamp: 2` — a bare number on a length is pixels. The document keeps kebab-case; one
    property written under both spellings is refused (`css-property-twice`).
  - **One property per breakpoint:** `{ fontSize: { desktop: '24px', compact: '18px' }, fontWeight: 700 }` changes the
    size on tablet and phone without splitting the rule set; it mixes with the per-breakpoint form.

  ## A link's mode follows from its href

  `link({ href: '/games/nebula' })` is internal, `link({ href: 'https://…' })` (or `mailto:`, `tel:`) external, and
  `link({ href: 'about' })` a page — `mode` is written only to say otherwise. A link that opens another tab gets
  `rel="noopener noreferrer"`.

  ## `from` and `as`: an element shows its data in a line
  - **`from`** binds the attribute a type shows its data in — a text's or heading's `content`, an image's `src`, a link's
    `href`, a list's `items` — and leaves it empty until the data answers: `heading({ from: 'site.data.hero.title' })`.
    It writes the same binding `bind` does; `bind` keeps the other attributes.
  - **`as`** shows it through a template (`as: '{{ source }} left'`) or a format the space names once:
    `formats: { price: "{{ source|currency('USD', 'en', { trimZeros: true }) }}" }`, then `as: 'price'` anywhere.
  - **New template filters:** `currency('USD', locale?, { trimZeros })` and `percent(decimals?)`, in `en` unless told,
    so a server and a browser in different locales write the same text.
  - Refused: `from` on a type with no main attribute, the main attribute bound twice, a format nobody declared, `as`
    without `from`.

  ## A list in one line: `items` and `row`

  `list({ id: 'grid', items: 'catalog.data.products', row: 'product-card' })` is a controlled list fed by that source,
  placing the component once per item with the row bound to its `item` prop (or its only prop). `row` can also be a
  function handed the row's names — `row: r => text({ from: `${r.item}.title` })`, `r.inTemplate.item` for a template.
  `items` (an array, or a source's name) and `from` make a list controlled without saying so. Refused: a row and
  children at once, a function row on a list with no `id`, a row naming a component that cannot take it.

  ## `activeWhen`, and a list's index is a number
  - **`activeWhen(dot, '{{ list_dots.index == state.slide }}')`** wears a class's `active` variant while a condition
    holds (`idle` otherwise) — the general form of `activeOn`, without a hand-written ternary.
  - **`list_<id>.index` is a number** from 0, so a template counts with it (`index + 1`). `==` compares text and numbers
    alike, so templates that compared it as text read the same.

  ## `cycleState` and `stepState`

  `cycleState({ key: 'slide', length: 4 })` moves a number in state round a cycle — after the last the first, `by: -1`
  before the first the last — and `stepState({ key: 'shown', by: 40, max: 'apiContainer_site.data.total' })` adds and
  stops at its bounds. Both are the `setState` they stand for, with the arithmetic written once; a length or a bound is a
  number or a template expression for one.

  ## `scope()` for what a helper builds

  `scope('promos', ref => container({ id: 'panel', … }))` prefixes every `id` given inside it (`promos-panel`), so a
  helper that builds the same block twice writes two sets of names instead of being refused `id-taken`. `ref('slides')` is
  the full name, for a binding, a step's target or a template; scopes nest. `id-taken` now points at it.

  ## Typed tokens, and `unknown-variable`
  - **`tokens(variables)`** turns the space's variables into the values a rule writes — `t.surface === 'var(--surface)'`
    — so a token that does not exist is a type error where it is written.
  - **`unknown-variable`** warns of a bare `var(--x)` nothing declares (a space variable, a selector's variable, a custom
    property a rule sets, or `customCss`): the browser drops the property and the page shows what it inherits. A
    `var(--x, fallback)` is taken as meant.

  ## Typed sources: `source()` and `twig`

  `const site = source('site', home)` names a provider's source from a sample of its answer — the JSON file it reads,
  imported — so every path is completed by the editor and checked: `site.data.hero.titel` is a type error, and refused
  `source-field-unknown` where the types were not looking. A path is the full source name, so it goes in `from`, `items`,
  `bind` and `visible` as it is, and into a template through `` twig`{{ ${site.data.total} + 1 }}` ``. A list fed by a
  path hands its `row` the item typed (`row: g => text({ from: g.item.title })`). Nothing of the sample is written into
  the space; inside a `scope()` the id is the scoped one.

  ## `tw()`: Tailwind classes as Plitzi styles

  `styles('pill', tw('inline-flex items-center gap-2 px-5 rounded-full bg-slate-950/90 hover:scale-105 md:text-sm'))`
  writes the rules the classes mean when the space is authored — Tailwind v4's scales and palette, arbitrary values,
  `[property:value]`. Its breakpoints become Plitzi's ranges (`md:` tablet and desktop, `lg:` desktop, `max-md:`,
  `max-lg:`), its states the class's states, `group-hover/<class>:` an ancestor's. Composed properties (transform,
  filter, gradient, ring and shadow) are put together once. `createTw({ colors: tokens(variables) })` names the space's
  tokens. What has no exact equivalent (`sm:`, `dark:`, `space-x-*`, `animate-*`) is refused with what to write instead.

  ## `create --template catalog`, and a file per part

  `npx @plitzi/cli create shop --template catalog` writes a complete small site to read and change: a layout with a menu,
  a product card component, `public/data/products.json` read as a typed source, a catalog filtered by category and a page
  per product — each part a short file of its own under `src/site/`, assembled by `src/space.ts`. The template is
  authored by sdk-authoring's tests, and a generated project authors, typechecks and lints clean. The skills point to it,
  and `AGENTS.md` asks for a file per part.

  ## `embed` and `svg` elements
  - **`embed({ src, title })`** puts another page in a frame — a map, a video player — lazily loaded, with `allow`,
    `sandbox` and `referrerPolicy` when it needs them. Only a web address or a path of the site is loaded, and in the
    builder the frame does not swallow the click that selects it. `embed-without-title` warns of one a screen reader
    cannot describe.
  - **`svg('<svg …>…</svg>', { label })`** draws SVG markup inside a box its class colours (`currentColor`): checked to be
    one `<svg>` (`svg-not-svg` otherwise) and sanitised as rich text is, plus what only SVG can carry (`foreignObject`,
    animations writing a `javascript:` link). Decorative unless it has a `label`, then `role="img"`. `{{ }}` tokens
    resolve in it like in any attribute.

  ## Pictures resized by the page server

  `createServer({ images: { domains: ['images.example.com'] } })` resizes other sites' pictures at `/_plitzi/img`: an
  `image` whose `src` is one of them offers a `srcset` from 320 to 1920 px, in AVIF or WebP when the browser takes them.
  Each original is downloaded once and each size made once, both kept on disk; a week on they keep answering while the
  original is revalidated with its `ETag` / `Last-Modified`, so an unchanged picture is never resized again. Only the listed hosts (`*.example.com` for subdomains) are fetched, every redirect is
  held to the list and to the outbound guard, and SVG is refused. `sharp` is an optional peer: without it pictures are
  passed through and kept. `image` also takes `sizes`, and `width`/`height` so the browser keeps the picture's space.

  ## `plitzi check` says what the page holds

  Every `plitzi check` now lists the flows that failed while the page loaded, each with the step that failed and why.
  `--state` adds the page's state and every source by its full name (with the shape of what it holds), and `--element
<id>` one element: what it reads, its own state, how many copies, whether it is on screen and its box. Read from the
  page's dev tools, which keep the flows a page runs before they mount; in a test, `readDevTools(page)` from
  `@plitzi/sdk-authoring` answers the same.

  ## `carousel`

  A structure element for slides that change, a marquee and a row that swipes: `carousel({ id: 'hero', items, row,
autoplay: 5000, children: [arrows, dots] })`. Its `row` is written into a `carouselTrack`, and its other children are
  its controls, reading `carousel_<id>.index`, `.count`, `.item` and `.items`. `mode: 'slide'` shows one at a time
  (`transition` `slide`, `fade` or `none`, back entering from the left); `'marquee'` scrolls the items past at `speed`
  px/s with no seam; `'scroll'` is a snapping row a visitor swipes. Steps `carouselNext`, `carouselPrevious`,
  `carouselGoTo`, `carouselPlay` and `carouselPause`; trigger `onChange`. Autoplay holds still under the pointer, with
  keyboard focus inside, in a hidden tab and for reduced motion, and never in the builder. Slides are announced as "2
  of 5" in a region named by `label`.

  ## `plitzi fix`: the fixes authoring knows, written in your source

  `plitzi fix` shows what authoring would fix — a key the element never reads, `'true'` where a boolean goes, a URL in
  page mode, a `state.` prefix on a state key, a binding nothing reads — as a diff of the project's own source: each
  edit made in the call that wrote the element (found by the line and column it remembers), and only where the value is
  a literal. `--write` writes them, formatted as the project formats, authors the space again in a fresh process and
  keeps them only if every fix is gone and no problem was added; one that would add a problem is put back and said with
  the reason. `npm run author` says how many of its problems have one fix. From `@plitzi/sdk-authoring`, `planFixes`
  returns the plan: every problem, and each fix with its place and edit.

  `fixSpace` now reads an element with the linter's own context, so a component instance's props and slot are no longer
  taken for attributes nobody reads — it used to remove the binding of a list row to its component's `item`.

  `plitzi import <url>` measures a page you own in the project's Playwright and writes it into the project as a place to
  start from: `tokens.ts` (the page's custom properties by name, then its dominant colours, each with the value the same
  place shows in the dark scheme; repeated corners and shadows; Google fonts), `outline.ts` (`container()`s for its
  landmarks and blocks, with their layout per breakpoint as what each narrower width changes), its repeated lists as
  `data/*.json`, `assets.json`, a screenshot per width and `IMPORT.md`. Never its words. It imports only a site that is
  the person's: a verified domain of one of their spaces covering the host (the `_plitzi` TXT record, asked of the
  platform's new `GET /account/domains/covering`), or one served from this machine; `--out`, `--widths`, `--force`,
  `--json`, `--api`. From `@plitzi/sdk-authoring`: `importProbe` (runs
  in the page), `importedFiles` and `darkScheme`.

  A compound element without the part it shows its content through — a `carousel` with no `carouselTrack`, a
  `tabContainer` missing its header or body, a `dropdown` with no `dropdownPopup` — is now refused (`part-missing`):
  it rendered nothing of what it held, without a word. The parts are read off the declarations (`elementPartTypes`, the
  `partTypes` catalog), so the builder's issues and publish gate, the MCP's validate and `authorSpace` all hold to it.
  The MCP guide says how a compound element is written.

  The dev tools catch up. **Elements** shows what is on screen as the trees it comes from — the layouts around the page,
  outermost first, the page, and every component an instance places — at their depth, searched together (a match is kept
  with what holds it), each element outlined on the page while it is pointed at. Selected, its **Runtime** tab is the
  report `window.__plitzi.element()` and `plitzi check --element` give: own state, what it reads, the component it places
  or sits in, copies and box, read again every second. That report now finds an element inside a component, which it
  missed. **Logs** has a `realtime` category: the page's connection opening and dropping, each message in (←) and out
  (→), and every topic the server refused, with why. One hook outlines an element for every tab.

  A `webHook` step that gets no answer at all — offline, refused, blocked by CORS — now fails, with the request and the
  reason, so the flow stops and its `onFailure` runs. It used to succeed with an empty response, and the flow carried on
  as if the request had been made. Any answer is still the step's result, an error status included: a flow reads
  `{{ <step>.response.status }}` to tell a 401 from a 200. `response.data` is typed as what the body parsed to.

  The server checks what a deployment's config hands it in one place (`configSeam`): each action document and connector
  manifest a lookup returns goes through the validator the builder saves with, as it is read — an action that is not a
  document is refused by name, and one in a list is left out and said rather than failing the space's schedule — and the
  database drivers and functions config are checked once, as the server starts. Four unchecked casts are gone.

  `@plitzi/sdk-shared/helpers/eventTarget` reads an event's target as a node (`nodeOf`, `isNodeTarget`) or an element
  (`elementOf`, `isElementTarget`) by its own type rather than `instanceof`, which is false for a target in the builder's
  canvas iframe. The builder, the style inspector and the dev tools use it, and type their change and key handlers by
  the input they listen on; the casts of `event.target` are gone.

  The builder's flag form checks each rule's `when` is a group of conditions before it saves, rather than passing
  whatever the field held.

  The CLI's commands now work the same way: the answer on stdout and errors and sign-in prompts on stderr, so `--json`
  is only the answer (`import --json` printed the sign-in prompt into it); exit 1 whenever a command did not do what it
  was asked (`fix --json` with a problem exited 0); and a flag's value checked where the flag is declared, refused with
  what it takes — `--width abc` or `--scheme darkk` used to check at no width or in light, saying nothing. One flag means
  one thing everywhere: `import --widths` is `--width`, like `check`, and `-o`, `-f` and `-e` are the short forms on
  every command that writes, overwrites or names an environment. `import` no longer repeats a sign-in error. `whoami`
  and `runtime status` take `--json` too; `functions` and `runtime push` refuse outside a project, as every other command
  that works on one does, instead of writing `functions/` into whatever folder they were run from; and every command
  says a finished action the same way, in green.

  The SDK's production build keeps `console.warn` and `console.error`, and drops only `log`, `info` and `debug`. It used
  to drop them all: an override of a flag the space does not declare, or a render that failed, said nothing on a
  published site — exactly where nobody can attach a debugger.

  A link to the page being shown says so: it carries `aria-current="page"` — read from the address the page was rendered
  at, so the first paint has it — and a class dresses it with the new `current` style state (`states: { current: … }`,
  a tab in the style editor, folded from `[aria-current="page"]` rules when a space is exported). A site's header now
  goes in a layout once, instead of a copy per page to mark the right navigation item.

  `notifications` dresses the whole toast, not only its colours: `font`, `fontSize`, `border`, `shadow` and `padding`
  join `radius` — the library's variables where it has them, a rule on the toast where it has none. A space no longer
  writes `.Toastify__toast { … }` into its `customCss` for them.

  A visitor whose machine asks for less motion gets it on every space: the SDK's base layer cuts animations and
  transitions to an instant (each still ends where it would) and turns smooth scrolling off. Spaces used to copy that
  rule into their own custom CSS, and one that did not moved anyway.

  Authoring suggests, beside what it refuses and warns: `authorSpace` returns `suggestions` — a shorter way to the same
  page, each with its code, the elements it is about and how many it would save, the largest first. The same header in
  every page is a layout (`repeated-on-pages`, which also names the `current` state when the copies differ only in the
  active link), one structure copied with other words a component or a list (`repeated-shape`), a `text` alone inside a
  button or a link the element's own `content` (`content-attribute`), and `customCss` that a class's states, the SDK or
  `notifications` already say (`custom-css-*`). Copies are compared by what they read too — a block reading its own
  provider is still one block, two pagers over two lists are not — a block only some pages of a layout carry is offered as
  a component rather than a layout of its own, and a text that is a shape drawn inside a button is left alone.
  `suggestSpace({ schema, style })` gives them for any document; they never block. `plitzi_validate` and `plitzi_apply`
  answer with the ones a batch opened up, `npm run author` prints them under the warnings (and `--json` carries them), and
  the authoring skill's new `reference/efficiency.md` teaches the short way first.

  A `link` has words of its own: `content`, drawn before or after its children (`contentPlacement`), as a button's — a
  link with only a label no longer needs a `text` inside it.

  A style that writes its rules beside `states`, `variants` or `ancestors` — `{ desktop: { … }, ancestors: { … } }` — is
  refused with what to write (`rule-set-mixed`: the rules go under `css`), instead of reporting `desktop: [object Object]`
  as a CSS value it could not read.

  `plitzi explain` and `plitzi://explain` name a suggestion's code `suggested`, with its short way, instead of calling it
  `warned`. The MCP server's guide teaches the short way first — a link's own `content`, the `current` state for the link
  to the page being shown, a component for a block only some pages of a layout carry — and how to read the
  `suggestions` `plitzi_validate` and `plitzi_apply` answer with.

  The MCP server dresses the notifications too: `patchSettings { notifications: { background, border, … } }`, merged
  field by field (`null` removes one), and `plitzi://settings` reads them apart from the space's own `customCss` — the
  same rule authoring writes for a space's `notifications`, kept when either changes. The builder's Export gives that
  rule back as `notifications` instead of leaving it in `customCss` (`splitNotificationsCss`, `withNotificationsCss`).

  A `button` and a `link` draw an icon beside their words: `icon` (Font Awesome classes, `'fa-solid fa-arrow-right'`) and
  `iconPlacement` (`before` or `after` the words), dressed through a new `icon` slot; it takes the size of the words and
  no space of its own — the box's `gap`, or a margin on the slot, separates them. One element instead of the element, a
  `text` and a `fontAwesome`; alone, with a `title`, it is an icon button. The builder offers the icon picker in both
  elements' settings (shared now with `fontAwesome`'s), and the `content-attribute` suggestion points at a plain
  `fontAwesome` beside the words too.

  The builder lists the suggestions: `SpaceIssues` answers `suggestions` beside `errors` and `warnings`, the problems
  panel shows them last — the short way, how many elements it saves, and each element it is about, a link to it — and
  the header's issues button, with nothing wrong, shows a light bulb and how many there are.

  The builder edits the notifications' look in the space settings (Notifications: surface, text, accents, radius, font,
  size, border, shadow, padding), checked as it is typed; the custom CSS editor shows the space's own CSS without the
  rule they are stored as, and keeps it. The mechanism moved to `@plitzi/sdk-shared/style/notifications`
  (`notificationsCss`, `notificationsProblem`, `splitNotificationsCss`, `withNotificationsCss`); `@plitzi/sdk-authoring`
  re-exports it, refusing a spec that is not sound as before.

  ## Motion that waits for the page to wake

  The SDK's root carries `data-hydrated` once the page is hydrated, so a space can hold decorative motion that runs on
  the main thread — a custom property, a `background-position`, a `top` — until then, when it would stutter behind the
  hydration's long tasks: `animation-play-state: paused` on the element, and `[data-hydrated] .x { animation-play-state:
running }`. Opacity and transform animations run on the compositor and need no gate.

  Hydration is lighter on the way: the fonts' Google URLs sort their families by code point instead of `localeCompare`,
  whose first call built a collator in the middle of the page's first render, and twig's compiled-template cache holds
  1024 templates instead of a number a large space outgrew, compiling the same ones again on every render.

  Good practices for motion, said wherever a space is written: `docs/en/motion.md`, the authoring skill (a rule in
  `SKILL.md` and `reference/colours-and-motion.md`), the MCP server's guide and quickstart, and the website's styling
  docs — animate `opacity` and `transform`, never blur, a shadow or a size; fake the expensive ones with the cheap ones;
  hold main-thread decoration until `data-hydrated`; short entrances, one slow loop per screen, no `transition: all`.

  `heavy-animation`, a new suggestion: keyframes that something runs and that animate a size or a position, a blur or a
  shadow — or, in a loop, a colour, a gradient or a custom property — are named with each property and the way out of
  its cost. A loop that starts `paused` and runs under `[data-hydrated]` is let through, a property that only switches
  (`visibility`) is not counted, and keyframes nothing runs are not mentioned. It reaches `authorSpace`, `npm run
author`, `plitzi_validate`/`plitzi_apply`, `plitzi explain` and the builder's problems panel like every suggestion. The
  stylesheet scanner `customCss` folding used is shared now (`style/stylesheet`), and reads at-rules' blocks.

  `authorSpace` suggests `heavy-animation` for keyframes something runs off the compositor — a size, a position, a
  blur, a shadow every time; a colour, a gradient or a custom property in a loop — naming each property and the way out
  of its cost. A loop that starts `paused` and runs under `[data-hydrated]` is let through; a property that only
  switches (`visibility`) is not counted. It reaches `plitzi_validate`, `npm run author` and the builder's problems
  panel like every suggestion, and never blocks. The scanner `customCss` is read with is shared now
  (`style/stylesheet`), so the fold and this read the same segments.

  `@plitzi/plitzi-ui` 1.6.29: every field is labelled by its `label` and described by its error message, the code
  editor included.

  ## A layout grid over the canvas

  The builder's header has a layout grid switch beside the element outlines: the columns a page is laid out on, drawn
  over the canvas — twelve on a desktop, eight on a tablet, four on a phone, with their gutters and margins — so an
  element is lined up by eye with the rest of the page — switching at the page's own breakpoints. It follows the canvas
  zoom, lets every click through, and is remembered between visits like the outlines.

  ## A QA tab in the dev tools

  The dev tools — wherever debugging is authorized, a pre-production deployment included — have a **QA** tab for whoever
  checks a build in the browser it will be used in. A bar of tools over the page: an **inspector** — point at any element
  for its box model, type, colours and their contrast; click to keep it in the tab with its computed box, type, classes
  and every CSS rule that reaches it as written (copyable); hold Alt over another to measure the distance between them —
  the builder's layout grid, every element's outline, the order the Tab key walks the controls in, the viewport's size
  and the breakpoint showing, animations paused, the page with reduced motion, and the page as seen without one kind of
  colour, in grayscale or out of focus. Beside it, six checks that outline what they find and scroll to it: whatever
  sticks out past the page's sides, controls and pictures with no name, text under AA contrast, pictures stretched past
  their pixels or far bigger than shown, a heading outline with no h1 or a skipped level, and touch targets under 24 × 24
  px with another too close (WCAG 2.2). The tab lays the checks and the inspector side by side when the panel is wide.
  Folding the panel away stops the inspector and the checks; the views — grid, outlines, vision — stay, in this browser.
  The tab is offered where `DevToolsContainer` is given `qa` — the SDK does, over its page; an application shell such as
  the builder does not, so its own UI is never walked by the checks. Its settings are kept under a key of their own
  (`plitzi-sdk-dev-tools-qa`), the checks run when the page is idle, and the tab order is worked out again only when the
  page changes.

  The layout grid and the breakpoints are one definition in `@plitzi/sdk-shared/style` (`LAYOUT_GRIDS`,
  `layoutGridLook`, `layoutGridCss`, `DISPLAY_MODE_MIN_WIDTH`, `displayModeAt`), which `@plitzi/sdk-style` compiles its
  media queries from and the builder's grid draws with. The SDK's stylesheet applies its reduced-motion rule under the
  class `plitzi-reduced-motion` on the document too, from the same mixin as the media query.

- Updated dependencies [8d1cc02]
  - @plitzi/sdk-authoring@0.37.10

## 0.37.9

### Patch Changes

- 3ae61a4: ## Components replace segments

  - **What a component is:** a reusable block written once and placed anywhere as an instance. An edit to the component
    is an edit to every instance.
  - **Where it lives:** in the space document, as `schema.components`, one tree per component and never in
    `schema.flat`. It is published, rolled back, copied by templates and exported with the space.
  - **Props and slots:**
    - A component declares props (`type`, `description`, `required`, `default`, `options`). An instance hands them in
      as its own attributes, so templates and bindings reach them. Inside, they are read as `{{ props.<name> }}`.
    - Slots are elements an instance fills; each child names its slot in `attributes.slot`.
  - **A prop an instance leaves out prints nothing.** It is its `default`, or `null`. `props` is a settled source:
    - `processTwig` takes `{ settled }` in place of `keepEmptyTokens: true`.
    - Every other empty token is still kept for a later pass.
    - `COMPONENT_PROPS_SOURCE` names the source.
  - **Fixed: a flow in a list row or a component instance acts on its own copy.** A step's target resolves in the
    replica the flow fired in first, then outwards. It used to reach whichever copy registered last.
  - **Fixed: an instance's own `visible` hides it in preview.** The same goes for an element reference.
  - **Fixed: a list row keeps its state with its record.** Rows are keyed by each record's unique `id`, so filtering no
    longer moves one row's state onto another.
  - **Closed scope:** inside, a component reads only its props and the globals. The validator, `lintSpace` and
    `authorSpace` each refuse a read of the page around an instance. Components nest, and a cycle is refused.
  - **Where to use them:**
    - In code (`@plitzi/sdk-authoring`): `SpaceSpec.components` and `component(id, { props, children })`.
      `specFromSpace` and `specToSource` read and write both.
    - In the builder:
      - a Components panel lists them, and an open component becomes the canvas;
      - an element becomes a component with **Save as component**;
      - in an instance's settings, an instance gets its props and slots, or is **detached** back into a copy.
    - In the MCP: `upsertComponent` and `deleteComponent`. Element ops work inside a component through `pageRef`.
  - **Schema helpers:** `@plitzi/sdk-schema` gains `addComponent`, `updateComponent`, `removeComponent`,
    `detachInstance`, `renameElement`, `treeOf`, `flatMapOf` and `documentIds`.
  - **GraphQL and live events:** `SpaceAddComponent`, `SpaceUpdateComponent`, `SpaceRemoveComponent` and
    `SpaceDetachInstance`, each with a live event. History records a declaration change as a `component` entry.
  - **Breaking: segments are removed.** This covers:
    - `@plitzi/sdk-shared`'s segment types, queries, mutations, context and `SEGMENT_*` events;
    - `referenceType: 'segment'`;
    - the `Segments` builder module;
    - `Space.segments` and the `Segment`/`Segments` queries;
    - `CommonState.prevSchema`.
  - **Breaking: `ElementLayout` and `LayoutBody` change shape.**
    - `ElementLayout` is `{ slots, rootId, type }`; it was `{ containerId }`.
    - `LayoutBody` takes `bodies` keyed by slot.
    - `reference`'s `referenceContainer` attribute is removed.
  - Guide: `docs/en/components.md`.

  ## Functions ask for the time they need
  - **What changes:** a task can ask for more CPU or wall time than the default with `limits`, in milliseconds. Example:
    `limits: { cpuMs: 1000, wallMs: 20_000 }`. `defineFunctions({ limits })` asks it for every task and route at once,
    and a task's own limits win over those.
  - **What a run is given:** what it asked for, or the default (100 ms of CPU, 10 s) when it asked for nothing. Never
    above the space's plan or the deployment's ceiling.
  - **Deployment ceilings:** `functions.limits` sets them. `DEFAULT_FUNCTION_CEILINGS` covers each unset one, at 2 s of
    CPU and 30 s.
  - **Asking for more than the ceiling** is a problem when the functions are saved; it is never quietly cut down.
  - **Manifest:** carries what each task asked for, and the builder shows it beside the task.

  ## Functions answer under `/fn`, not `/api`

  A space's routes are served at `/fn/<path>` (`FUNCTION_ROUTES_PREFIX`). `/api` is a slug a site wants for a page of its
  own. A page under `/fn` is refused instead (`page-route-reserved`).

  ## The builder's Functions panel

  Rebuilt around the code. The panel reads `defineFunctions` as it is typed and writes into it, so the code stays the one
  place a function is declared.

  - **Layout:** the tasks, routes and files on the left, the code in the middle, the selected task on the right.
  - **Live list:** tasks and routes are listed as the code declares them, including tasks imported from another file.
    A task you have written but not saved says so. Tasks built by calling something are counted, and listed once saved.
  - **Code and panel follow each other:** clicking a task or a route opens its file at its line. Putting the cursor inside
    a task's code selects that task.
  - **New task:** + in Tasks asks for its namespace, action and title. The task is written into `defineFunctions` with a
    `run` to start from, in the file's own quotes, and the editor opens on it.
  - **Time limit:** each task gets a slider from 100 ms to 1 s of CPU per run, with presets. The value is written into
    the task as `limits: { cpuMs }`. "Use default" takes it out. `DEFAULT_FUNCTION_TIME_LIMITS` in
    `@plitzi/sdk-shared/actions` is the default both the panel and the server use.
  - **Test:** fills a task's params the way its step does, from their defaults: a select, a switch or text. JSON stays a
    toggle away. With unsaved changes, the button reads "Save & run": it saves, then runs. If the save fails, it says why.
  - **Header:** shows Saved, Unsaved (and in how many files) or the number of problems the last save found. ⌘S saves.
    **Discard** asks first, then puts every file back to what was last saved, or back to nothing for functions never
    saved. Removing the functions is a quiet button beside Save.
  - **Problems:** clicking one opens its file at its line.
  - **Editor:** each file has its own editor and undo history. Opening another file no longer marks the one you left as
    changed. Before this, it could also write the newly opened file's text into the one you left. The cause was in
    `@plitzi/plitzi-ui`'s CodeMirror, fixed in 1.6.25, which every package now depends on. That release also sets code
    editors (several lines) in a monospaced face again. Long lines scroll inside the editor, and the line numbers stay
    in place.

  ## A space's own functions are their own category of steps

  In the action editor's step picker, the space's own functions are listed under **Functions**, apart from the
  platform's **Tasks**. The other headings now read Callbacks, Global callbacks and Utilities. The saved step is still a
  `task` node.

  - `@plitzi/sdk-server`: every registered task has an `origin`, `'deployment'` (shipped with the server or a native
    function) or `'space'` (from the space's functions). `describeCatalog`, `/_action/catalog` and the builder's
    `SpaceActionTasks` carry it (`ActionTaskDescriptor.origin`).
  - `@plitzi/sdk-shared`: an `InteractionCallback` may name the `group` the picker lists it under.

  ## Fixed: preview no longer breaks a builder that is embedded in a page

  When the builder is mounted inside a Plitzi page (the platform's `/spaces/:id/update`), going to preview with a page
  that has SEO turned on left the builder unstyled. The previewed page wrote its title and description through a head
  manager of the builder's own, and that manager rewrote the host page's head, removing the builder's own stylesheet.

  - `@plitzi/sdk-shared`: a new render setting, `ownsHead`, says whether the page may write the document head. It is on
    by default (`DEFAULT_RENDER_SETTINGS`).
  - `@plitzi/sdk-elements`: `Page` writes its SEO only where `ownsHead` is on.
  - Builder: sets `ownsHead: false` for its canvas. A page drawn there is in a frame, and the document head is the
    editor's. The canvas's own `HelmetProvider` is gone.

  ## Fixed: the builder's plan usage panel shows the space being edited
  - **The 404 is gone.** Opening Plan usage said "The account breakdown could not be read (The server answered 404.)".
    The panel asked `/account/usage`, which went away when accounts became workspaces.
  - **Only this space.** The panel listed every space of the workspace. It now reads `/spaces/:spaceId/usage`, which
    now also answers the space's own `pages` (the heaviest ten), `pagesTotal` and `periodEndsAt`. The plan's ceilings
    stay on top. Anyone who can edit the space can read it, including a guest of another workspace.
  - **It scrolls.** A long breakdown scrolls inside the modal, where it used to overflow.
  - **`getKeyDecoded(webKey, true)` reads the token's subject.** The function, in `@plitzi/sdk-shared`, looked for
    `data.spaceId`, which space tokens no longer carry, so every space decoded as 0. The builder asked about space 0, and
    the builder and the SDK kept every space's persisted state under the same key on a host. Pages served without a
    `webKey` (SSR) still decode as 0, which is what their painted-state cookie is named after.

  ## Fixed: a remote plugin in the builder reads the canvas it sits in

  The builder carries its own copy of the Plitzi runtime. A remote plugin imports `@plitzi/plitzi-sdk`, which the page's
  import map resolves to the SDK's copy. Each copy made its own React contexts, so on the builder's canvas a plugin read
  none of the canvas's providers. In the builder embedded in Plitzi's site, it read the site around the builder instead:
  the site's element as its own, the site's live mode (so it stayed interactive while being edited), and the site's store
  and interactions.

  - `@plitzi/sdk-shared` gains `sharedContext(name, default)`: a context made once per page and handed to every copy of
    the runtime that asks for it.
  - The runtime's contexts now go through it, so a provider from any copy reaches a consumer from any copy:
    - `@plitzi/sdk-shared`: service, component, schema, network, theme scope, dev tools, builder.
    - `@plitzi/sdk-elements`: element, element parent, layout body.
    - interactions, plugins, event bridge, auth, variables and style.
  - The store's contexts need `@plitzi/nexus` 1.4.0, which does the same. Every `@plitzi/*` package now asks for
    `^1.4.0`, which is published.

  ## The source of plugins and runtimes is kept on the space

  What a plugin or a runtime is built from now goes up with it, so a space can be taken back out as a project
  (`plitzi create --from`, below).

  - `@plitzi/cli`:
    - `plitzi pack plugin` writes the plugin's source beside its zip: every file of the project its elements import,
      `import type` included, and the packages they need. `--source-root` names the project those paths are relative to.
    - `plitzi upload plugin` and `plitzi runtime push` keep that source on the space, in its private bucket.
    - `plitzi pack source` writes it to a file.
    - A source that cannot be kept (a file outside the project, an undeclared package, a credential in the code) never
      stops the upload or the push: they say why, and the artifact is kept built only.
  - `@plitzi/sdk-shared/source`: the snapshot's format, the paths it may hold and the credential check, shared by the CLI
    and the platform.

  ## `plitzi create --from` and `plitzi pull`: a space on Plitzi as a project of your own

  The way back from everything the CLI puts on Plitzi. `plitzi create my-board --from pizarra` writes a server project
  holding what the space is made of, and runs it with nothing of Plitzi's: neither its servers nor its CDN. `plitzi pull`
  keeps it in step with the space. See `docs/en/projects-from-spaces.md`.

  - **What lands in the project:**
    - its pages as authoring code;
    - its server actions as `defineAction` code — JSON, with the reason said, for one that would not read back exactly;
    - its plugins and runtime as the source they were uploaded from, and its functions;
    - its files, downloaded into `public/`, with every CDN address rewritten to the project's.
  - **`src/main.ts`** serves all of it, the runtime in the same process.
  - **`.env`** gets a key made for the project's actions to sign with, and the names of the variables and credentials
    the space had. Their values stay on Plitzi.
  - **Who may run it:** the person must be signed in and able to change the space (owner, administrator or writer).
  - **Plugins** are rebuilt against the project's SDK. One uploaded before sources were kept runs as it was built, from
    `vendor/plugins/`, and the report says to upload it again.
  - **The end of `create`** says what came across differently, including a space whose visitors sign in with Plitzi.
  - `--source cloud` keeps the pages on Plitzi and runs the rest locally.
  - **Any version:** `--environment` and `--revision` take out a published snapshot — its latest, or one revision pinned
    — instead of the draft, with the source its plugins and runtime were built from then. A cloud project serves that
    revision pinned.
  - **`plitzi pull`** writes what changed on the space, keeps what changed in the project, and writes nothing when a
    file changed on both — naming them, with `--force` to take the space's copy. It never touches `.env`, only adds to
    `package.json`, and keeps `plitzi functions push` working from the project. It follows the version the project was
    made from, and `--environment`/`--revision` move it.
  - `@plitzi/sdk-authoring`:
    - `actionSpecFromEntry` reads an action document back into its `defineAction` declaration, only when the round trip
      is exact, and `actionToSource` writes it as a module.
    - `defineAction` takes `limits`.
    - `specToSource` takes `importExtension: '.ts'`, for split files that Node imports as they are.

  ## The builder shows what a snapshot holds

  **Make Snapshot** lists what it will freeze — pages, layouts and elements, server actions, connectors, functions, the
  runtime and the plugins, each with whether its source is kept — and what no snapshot freezes: the space's files, its
  variables and credentials. A space's components are part of its document, so they are frozen with its pages. **Publish Snapshot** lists what the chosen environment's snapshot holds.

  ## Fixed: a space read from Plitzi kept its server elements
  - **What happened:** a page server reading its space from Plitzi (`createCloudAdapters`) never ran an element's
    `render` action, and a browser-rendered space ignored `loadStrategy`. The space's GraphQL answered neither
    `runtime` nor `loadStrategy` of an element, nor the space's `rsc` settings.
  - **Now:** the platform answers them, and the SDK, the builder and the cloud adapters ask for them.

  ## A plugin the deployment registers is not looked for elsewhere

  `@plitzi/sdk-server` used to fetch the manifest of every plugin the space lists on its CDN, even one the deployment
  registers itself, and logged a warning when the CDN was out of reach. It now asks only for the ones it does not have.

  ## Fixed: inline code in Markdown carries nothing of the syntax tree

  A `markdown` element wrote every inline `` `code` `` as `<code node="[object Object]">`: `react-markdown` hands its
  renderers the syntax-tree node as a prop, and the inline branch spread it onto the tag. Fixed in
  `@plitzi/plitzi-ui` 1.6.26 (with a test), which every package now asks for.

  ## Dev tools hear about the render run the page stopped waiting for

  When a server element's action ran past the section's budget, the page was answered without it. The run ended a moment
  later, after the page's runs had been sent, so the dev tools never showed the one run that needed debugging. It is now
  told the moment the page stops waiting, as `aborted`, with the reason.

  ## Fixed: a tab you come back to no longer loses its session
  - **What happened:** a page left in another tab past its access token's life signed its visitor out on return. A
    reload put them right back in.
  - **Why:** the browser drops the cookie carrying the access token the moment the token expires, and the background
    tab's renewal timer had not run. The first check on return was told `missing`, which the client took as no
    session at all.
  - **Now:** a `missing` refusal is renewed instead whenever the browser can still renew, meaning it holds a refresh
    token or a session hint whose renewal window is open. The session ends only if that renewal fails.
  - **Requests made in that moment:** `reportAuthFailure` now answers whether it renewed the session. A read refused
    as the tab came back is asked again, once, once the session is renewed. This covers an api container's read and a
    server section's refresh, so they no longer show a 401 that only a reload cleared.

- Updated dependencies [3ae61a4]
  - @plitzi/sdk-authoring@0.37.9

## 0.37.8

### Patch Changes

- 4d10e0a: ## Fixed: an api container could not read a file from a CDN

  - **What happened:** the api container sent `Content-Type: application/json` on every request, including a GET with no
    body to describe. That made every read a non-simple cross-origin request, so the browser asked the host's
    permission first.
  - **Who it hit:** hosts that allow plain cross-origin reads (GET and HEAD from any origin, the usual CORS of a public
    bucket, the space's own CDN among them) refused that preflight. The file never loaded. Tremor's world outlines on
    `cdn-dev.plitzi.com` are one example.
  - **What changes:** a read now sends `Accept: application/json`, and `Content-Type` goes only with a body, unless the
    author set their own. Headers the author adds still make the request non-simple, as they must.

- Updated dependencies [4d10e0a]
  - @plitzi/sdk-authoring@0.37.8

## 0.37.7

### Patch Changes

- 4d10e0a: ## CDNs with several buckets

  A CDN is the customer's own storage account — S3 or R2, which they run and pay for — and now holds any number of
  buckets, each with its own configuration: its name at the provider, its region, `public` (served at its domain) or
  `private` (no domain, read only by the platform with the CDN's credential).

  - `Cdn` carries `buckets: CdnBucket[]`; `domain`, `visibility`, `bucketName` and `region` moved from the CDN to its
    buckets. `Resource.bucketIdentifier` names the bucket a file is in.
  - `SpaceAddCdn(name, provider, endpoint, buckets)` creates the account with its buckets; `SpaceUpdateCdn` changes the
    account only. New `SpaceAddCdnBucket`, `SpaceUpdateCdnBucket` and `SpaceRemoveCdnBucket`.
  - `SpaceResources`, `SpaceAddResource`, `SpaceRemoveResource` and `SpaceMoveResource` take `bucketIdentifier`.
  - Server code — functions and runtime — goes in the space's oldest private bucket. A bucket that keeps code a version
    runs can be neither made public, pointed at another bucket nor removed, and neither can its CDN.
  - Builder: Resources shows each CDN with its buckets — add, edit and remove buckets, upload and browse per bucket; the
    account (name, provider, endpoint, credential) is edited apart. Saving an element as a template picks a public
    bucket (`elementAsTemplate({ cdnIdentifier, bucketIdentifier }, …)`).
  - CLI: `plitzi upload plugin --bucket <identifier>` (with `--cdn` to narrow); only public buckets are offered, a private
    one is refused.

- Updated dependencies [4d10e0a]
  - @plitzi/sdk-authoring@0.37.7

## 0.37.6

### Patch Changes

- d6c2a21: ## Server code on a private CDN

  - **A CDN has a visibility**: `public` (the default — its files served at its domain: plugins, images, templates) or
    `private` (no domain, read only by the platform with its credential). The builder's CDN form asks for it, and every
    CDN now has **Settings** in Resources to change its configuration — until now a CDN could not be edited at all.
  - **A space's server code is kept on its private CDN**, not in the platform's database: its functions' source and
    bundle, and its runtime's packed code, named by what they hold. Saving functions or pushing a runtime to a space with
    no private CDN is refused with how to add one (`FunctionsRefusal.limit: 'storage'`). Resources lists them under
    **Server code** with the versions that run each (`Resource.usedBy`, `ResourceType` `server`); one in use cannot be
    removed. A private CDN cannot take a page's file, and `plitzi upload plugin` offers only public CDNs.
  - **A space made from a template** gets the template's functions as an offer (`FunctionsDraft.offer`): the Functions
    panel installs them (`SpaceInstallTemplateFunctions`) once the space has a private CDN.
  - Types: `Cdn.visibility`, `CdnVisibility`; `SpaceAddCdn` / `SpaceUpdateCdn` take `visibility` and a nullable `domain`.

- Updated dependencies [d6c2a21]
  - @plitzi/sdk-authoring@0.37.6

## 0.37.5

### Patch Changes

- a32a5a2: ## `@plitzi/sdk-shared`'s GraphQL documents are text

  - **Every document is a plain string marked `/* GraphQL */`**, the builder's as the SDK's already were, and the client
    parses what it sends — the builder with Apollo's `gql`. A server importing the package no longer loads a GraphQL
    parser or parses 115 documents at boot; `graphql` and `graphql-tag` are no longer dependencies.
  - `BuilderQueries` and `BuilderMutations` are typed `Record<keyof …Map, string>`, and every operation is named as its
    file is: `SpacePublish`, `SpaceDeploy`, `SpaceFixIssues`, `SpaceUpdate`, `SpaceUpdateSchema`, `SpaceUpdateElement(s)`,
    `SpaceRemoveElement`, `StyleUpdate` and `SegmentPublish` gain their `Mutation` suffix, and the space's subscription,
    anonymous until now, is `SpaceEventSubscription`.
  - **Breaking:** `BuilderQueries`, `BuilderMutations` and `SpaceEventSubscription` are strings, not `DocumentNode`s —
    pass them through `gql` for Apollo.

- Updated dependencies [a32a5a2]
  - @plitzi/sdk-authoring@0.37.5

## 0.37.4

### Patch Changes

- cadd1b9: ## `@plitzi/sdk-shared` loads without Apollo

  - **The root entry no longer needs `@apollo/client`.** It re-exported every builder query, mutation and subscription,
    written with `gql` from `@apollo/client/core` — a package it never declared. Inside the monorepo the builder's copy
    answered for it; a server installing the published packages (`@plitzi/sdk-server` and anything else that imports
    `@plitzi/sdk-shared`) failed at boot with `ERR_MODULE_NOT_FOUND: @apollo/client`. The documents are now written with
    `graphql-tag`, which Apollo's `gql` already was, and `graphql` is a dependency.
  - **The two helpers that do run Apollo leave the barrels**: `createAuthFailureLink` is imported from
    `@plitzi/sdk-shared/auth/authFailureLink` (no longer from `@plitzi/sdk-shared/auth` or the root) and
    `createStripTypenameLink` from `@plitzi/sdk-shared/helpers/stripTypename`. `@apollo/client` is an optional peer, for
    those two alone.

- Updated dependencies [cadd1b9]
  - @plitzi/sdk-authoring@0.37.4

## 0.37.3

### Patch Changes

- cadd1b9: ## Authoring: nothing renders wrong in silence

  - `authorSpace` reads every template with the runtime's own parser and refuses what it would read past: an operator it
    does not implement (`matches`), an unknown filter, function or tag, a stray character, an unclosed bracket.
  - Binding templates and attribute tokens are held to what is in scope: a name nothing answers to, a short source name,
    or a source read from outside the element that publishes it is refused with the name it should have been.
  - Children on a type that holds none (`heading`, `text`, `paragraph`, `image`, `formControl`…) are refused.
  - A text template feeding an attribute that holds a list (a list's `items`) is refused; `returnMode: 'value'` fixes it.
  - Warning `default-content-beside-children`: a `button` whose placeholder "Button" would print beside its children.
  - New: `bindTemplate(to, source, template, { category, returns })`; `visible: { source, template }`; a `compact`
    breakpoint key (tablet and mobile at once); handles flag `repeated` (inside a list row) and `boxless` (a provider
    with no tag); catalogues `elementLeafTypes` and `elementDefaultAttributes`.
  - Defensive by default: every field of a space, page, layout, element, binding and step is checked against what its
    type declares — an unknown key, an enumerated attribute outside its values (`subType: 'h7'`, declared per element with
    `valuesOf`), text where a flag or a list is read, an unknown binding category or transformer, a step or transformer
    param its catalog does not take (or of the wrong type), a flow with no trigger, a link or `navigate` to a page id that
    does not exist, a URL/`mailto:`/`tel:` in page mode, a controlled list with nothing to render, two pages at one
    address, an empty id, and a CSS value that is empty or breaks out of its declaration are all refused. An attribute a
    built-in element never reads is now refused (was a warning). New warnings: `unknown-element-type` (name plugin types
    with `authorSpace(space, { pluginTypes })`), `overlay-starts-open`, `provider-without-source`, `colour-without-dark`.
  - `computed` on a space: values declared once and read anywhere as `{{ computed.<name> }}` (published as the global
    source `computed`). `notifications` on a space: the toast colours and radius.
  - `didYouMean` also suggests a candidate that contains what was written (`template` → `twigTemplate`).
  - The decompiler drops a step param its action does not take, moves `settings.computed` to `computed`, and repairs a
    full URL in a page-mode link to `mode: 'external'`, each reported as a correction.
  - The skill gains `lists.md`, `plugins.md`, `authoring-errors.md` and a Recipes section (held by a test), and corrects
    the attribute template scope, the Twig subset, the filter list, trigger payloads, offline data, `isEmpty`,
    `loadStrategy` and `keepState`.

  ## One linter for every writer
  - `lintSpace({ schema, style }, catalogs)` is the document linter everything is held to: `authorSpace` (through
    `validateSpace`), `validateTemplate`, the MCP and the server's publish gate read a space with the same rules and the
    same messages. The per-rule checks that `authorSpace` and the MCP each kept are gone.
  - New rule `binding-target-unknown`: a binding onto an attribute its element never reads (`data-*`, a misspelt name)
    is refused — the value arrived and nothing showed it. `className` stays bindable.
  - The MCP lints the draft of every batch (`lintDraft`) and holds each element it touches to it; an issue already there
    is labelled pre-existing. A binding onto an element that does not exist is now refused there too (the structural pass
    runs with the source catalogue). Its own attribute and `{{ variable }}` checks for built-in types are gone — the lint
    knows every attribute — so an unknown prop or an unknown variable is an error, not a warning.
  - New rule `callback-key-unknown`: an element `setState`/`toggleState` writing a field its target never reads (or a
    state other than `visibility` / `styleSelectors.<selector>`) is refused. The params of the callbacks every element
    answers to are held to their spec (`vocabulary.sharedCallbacks`), and step params are read with their defaults
    filled in, as the runtime reads them — `autoDismissTimeout: 'soon'` is caught though `autoDismiss` was left out.
  - `lintSpace` has one test per code, and a test that fails when a rule is added without one.
  - `validateTemplate` tells a binding onto a provider left behind once (`TEMPLATE_BINDING_OUT_OF_SCOPE`), no longer also
    as `UNRESOLVED_BINDING_SOURCE`.
  - `@plitzi/sdk-schema`: `REFERENCE_ERROR_CODES` and `isIntegrityError` tell a reference left dangling from a broken tree.
  - MCP: `plitzi_validate`, `plitzi_apply` and `plitzi_render` share one pipeline (`draftBatch`), so validate answers
    exactly what apply would. A structural error a batch introduces blocks it wherever it lands; one already in an
    untouched element no longer blocks every edit. Its own checks that the lint now makes (first node a trigger, param
    types, a missing step target, a setState key on a built-in type) are gone.
  - Builder: a write the server refuses is now put back in the editor (the check never matched, so a refused change
    stayed on screen and the next save built on it); only a write the server never answered is retried. The unused
    `urgent` queue — which nothing ever processed — `count` and `getIsProcessing` are gone.
  - Builder: a problems button in the header lists what is wrong with the saved space (re-read whenever the save queue
    drains); each issue selects its element. Snapshot opens that list instead of publishing while there are errors, and
    shows it when the server refuses a publish with `SPACE_INVALID`. New builder query `SpaceIssues` (`TSpaceIssue`,
    `TSpaceIssues`).

  - `fixSpace(documents, catalogs?, codes?)` and `FIXABLE_CODES`: the issues with a single reading are fixed on a copy
    — a URL in a page-mode link or `navigate`, an attribute or step param that is a typo (renamed) or is never read
    (dropped), `'true'`/`'false'` where a flag is read, a global callback on the wrong module, a utility on an element,
    a visibility binding in `attributes`, a binding onto an attribute nothing reads, a misspelt transformer, an overlay
    that starts open, a state key with `state.` in it — each reported as a line. Held by a test per code. The builder's
    problems list offers "Fix N automatically" (server mutation `SpaceFixIssues`; each issue says whether it is
    `fixable`).
  - The linter's source scope is what the runtime walks: an element sees the providers around it and, past its page,
    the layout around the slot it renders in — no longer any provider anywhere in a layout.
  - Builder: a template that cannot be read is said under the field while it is typed, in the binding transformer and
    flow step editors.

  ## One tree walk, one tree writer
  - `@plitzi/sdk-schema/helpers/elementTree`: `parentChain`, `renderContext` and `descendants`, cycle-safe. The runtime's
    data-source visibility, the builder's reveal, `authorSpace` and the linter all walk the tree through it.
  - `FlatMap` loses what nobody called: `validate`/`isValid`/`assertValid` (the validation lives in `validateSchema`),
    `getElement`, `elementIdConflict`, `takenIds`, `renameConflict`, `parentTree`, `childTree` and the unused statics.
    `moveElement` refuses a move into the element's own subtree without walking forever on a cyclic document, and a move
    into another page or layout carries the subtree's `rootId`.
  - The MCP writes the tree through `FlatMap` (create, move, delete) like every other writer; a move into the element's
    own descendant is refused with the reason.
  - `schemaToWire`/`schemaFromWire` (sdk-shared `network/spaceEvents`): a whole schema on the live channel has `flat` as
    a list; the builder reads `SPACE_UPDATED` through `schemaFromWire`.

  - `FlatMap` no longer goes through lodash `get`/`set` with string paths: every read and write is typed. `addElement`
    and `moveElement` share one placement step and validate before they write — an insert that is refused leaves no
    element behind, and an anchor its parent does not list is refused rather than landing the element before the last
    sibling. A template's base element has no `parentId` (it was `null`, which the type does not allow).
  - Removed what nothing used: the MCP's `isActionOp`/`isConnectorOp`/`pageStylesUri`; in the builder the empty module
    barrels, the pending `Integrations` stub, `PluginSettingsForm` and the code commented out around it,
    `useInfiniteGraphQL`, a second `formatTime`, `ToggleItem`, `ButtonVoice`, and `SpaceContext`/its provider.
  - Builder resources: one preview (`ResourceContent`) for a resource on its way up, in the list and in its details — the
    list's own copy of the plugin card is gone — and one card for images and videos (`ResourceMedia`). A video was
    dragged as an image and kept its remove button under the cursor while dragged, and so did any other file; both fixed.
  - `elementsByRoot` (and `RootElements`) in `@plitzi/sdk-schema/helpers/elementTree`: the element count grouped by the
    page or layout that holds it. The builder's quota panel and the server's usage API each carried a copy.
  - Builder: a plugin removed from the resources leaves the elements panel while it is open, and one installed shows up in
    it (the panel read the component registry once); removing a plugin no longer takes every other plugin's stylesheet
    with it. Asking to remove a plugin that is still placed says on which pages, and how many of its elements will show
    as not found.
  - `rootName` in `@plitzi/sdk-schema/helpers/elementTree`, and `elementsByRoot` takes an optional filter: the same
    per-page grouping, narrowed to the elements asked about.
  - Builder: the model picker's ↑/↓ and ↵ do what its footer says (they were swallowed). Gone: the space setting `head`,
    which was never wired, a connectivity listener that only logged, and commented-out code across the builder, the SDK
    app and the packages.
  - The plugin marketplace is removed. Nothing in the builder opened it any more; a space's plugins are still installed
    from its resources. Gone with it: the builder's `Marketplace` module and the `integrations` placeholder panel,
    `PluginsContextValue.fetch`, and the builder query `Plugins` (`@plitzi/sdk-shared/network/graphql/builder/Queries/PluginsQuery`).
    The server drops the catalog behind it — the `Plugins`/`Plugin` queries, `/api/plugins` and its six tables.
  - No debug logging left in shipped code: `stringToArray` logged every call and the transition editor every change;
    `BlockJsx` and plugin loading report their failures as errors.

  ## Runtime
  - Attribute `{{ tokens }}` resolve against every source around the element — a list row, a provider, `state`, `auth`,
    `navigation.currentPageId` — not only variables and route params. Only authored values are interpolated: a value a
    binding wrote is data and is never evaluated.
  - The `twigTemplate` binding transformer takes `returnMode: 'value'`, answering a single `{{ expression }}` with its
    value (`processTwigValue`): a filtered array, a number, a boolean.
  - `keepState` no longer deletes what it kept on the next load: before the `auth` source is published the owner is
    unknown, not "the browser".
  - A `formControl` outside a `form` renders and works on its own (own value, `onChange`, follows `defaultValue`), and
    its hooks no longer run conditionally.
  - Modals and dialogs are fixed to the viewport, as tall as their content up to the screen; their close control is a
    button. `openModal` metadata that parses as a non-object (`'42'`) is kept as `content`.
  - `button` no longer takes its accessible name from `content`.
  - `apiContainer.isEmpty` reads a plain `query` answer by what arrived.
  - `container` accepts `h1`–`h6` tags, for a heading made of parts.
  - `setState` keeps decimals for `number` and has a `json` type for objects and lists; `runServerAction.input` and
    `webHook.body` are declared as the objects they take (param type `json`).
  - `addNotification`'s `appearance` is spelled correctly (was `appeareance`; existing flows need the key renamed).
    Notifications follow the space's theme and font.
  - An `image` accepts `loadMode: 'auto'`, which the builder offers.
  - `getStateManager()` gains `subscribe`.
  - Routes: a slug with more than one `{{param}}` matches (only the first was converted).
  - A plugin with several elements (`plitzi pack plugin` with more than one folder) draws each of them: every element but
    the main one rendered the main element's component, since all of them load from the one module.
  - `createServer({ allowPrivatePluginHosts })`: a schema plugin may be read from a private address — a development
    machine's bucket on localhost. Off by default: a plugin's address is typed by whoever edits a space.
  - Dev tools: with the panel collapsed, the page scrolls the document as it does in production.
  - The base stylesheet has no invalid declarations: `markdown` fills its box (`height`/`width: 100%` were quoted
    strings the browser dropped), and `text` no longer declares a size it never applied — it still inherits its own.

  ## Twig
  - `starts with`, `ends with`, `//`, `**`, `?:`, `a ? b`, subscripts on array and hash literals.
  - `format` is sprintf: flags, width, padding and precision (`'%02d'`, `'%.2f'`, `'%-8s'`).
  - `date` tokens `D`, `y`, `h`, `g`, `A`, `a`, and `\` to print a character as it is.
  - `inspectTemplate(template)` reports what a template would read past and the names it reads.

  ## CLI
  - With nobody at the terminal (an agent, CI), `create` stops and prints each missing choice — package manager, mode,
    source, and the key for a cloud project — as a question the agent must put to the user, and offers no way around
    it: it used to end with "or with --yes to take the defaults", and agents took that exit instead of asking. `--yes`
    now only answers for a person at a terminal; a script passes the flags.
  - Every project gets `tsx`, so `npm run author` works on a fresh checkout, and `npm run shot -- /path --width 390
--scheme dark` takes a full-page screenshot.
  - The generated visual test skips list rows and providers with no tag.
  - The example plugin takes its props as attributes; in a client project its numbers come from `public/data/stats.json`
    through a provider — the offline-data pattern.

  ## Examples: `browser` and `self-hosting`
  - `examples/` is two folders: `browser` (a space on your page, no server) and `self-hosting` (a server of your own,
    from a server-rendered page to a space's runtime). What a space on the platform does — Ceniza, Tremor, Fieldnotes,
    Pizarra, the server and render actions, a template — is a seeded space on the platform rather than an example here.

  ## A space's visitors: signing in, and what they may do
  - `settings.visitorRoles`: a space declares its visitor roles and what each gives (`{ author: ['postPublish'] }`),
    published and exported with it. `authorSpace` refuses a malformed one; `checkVisitorRoles` / `visitorAccess`
    (`@plitzi/sdk-shared/auth/visitorRoles`) are the one reading of them.
  - `userProvider: 'server'` (`ServerAuthProvider`): a space whose people sign in THROUGH its page server, by redirect —
    the session is a cookie on the space's host; `login` goes out, `logout` asks the server.
  - `createServer({ signIn })`: `GET /auth/sign-in` and its callback — register this host with an OAuth 2.1 authorization
    server, PKCE, state in a `__Host-` cookie, the code redeemed server to server and handed to `exchangeCredential`.
  - OAuth: `issueToken` is told the grant's `redirectUri`; a server mounted under a prefix sends people back to, and posts
    its grant screen to, its own `/authorize` (it resolved `/authorize` against the issuer and dropped the prefix).
  - `safeRedirectTarget` refuses `/\host`, which a browser reads as `//host`.
  - `spaceKvPatterns(spaceId)` (`@plitzi/sdk-server/actions`): every key a space's `kv` holds, to let them all go.
  - Builder: a **Visitors** panel — the space's roles, and who holds them, given by email.

  ## MCP: what the agent is told
  - The guide explains every operation `plitzi_apply` takes — moving and deleting elements, schema variables, design
    tokens and fonts had no word in it — and names every resource the server registers, `plitzi://fonts/{env}` (now
    registered, so it can be discovered), the layouts, the server tasks and the render guide among them. A test fails when
    an operation, a resource or a global source is missing from it.
  - The global binding sources, the transformer names and the data-sources scope note are generated from
    `@plitzi/sdk-authoring`, the catalogs the linter checks a save against. They listed `collection` and `space`, which
    no longer exist, and missed `variables`, `host`, `theme` and `computed`.
  - The guide says what an `apiContainer` publishes in each mode: through a connector `.records`/`.record`/`.pageInfo`,
    with a browser `query` the body under `.data` and the HTTP `.status`; both `.isLoading`, `.isEmpty`, `.hasError`.
  - Server actions have their own section; the tool list names `plitzi_preview`, `plitzi_screenshot` and
    `plitzi_render`; the co-worker prompt lists the layouts, fonts, connectors and actions.
  - The guide's connector examples read a record's fields under `values` (`list_posts.item.values.title`,
    `.record.values.<field>`), which is where the engine puts them; they bound to nothing as written.
  - The `plitzi-render` skill's first example no longer sets the `min-width: 0` its own rules say is unneeded; the
    authoring skill lists `host` and `computed` among the globals.
  - New guides: `docs/en/mcp.md` — connecting an agent, how it works a space, what the server guarantees, what is
    deliberately left open — and `docs/en/connectors.md`, which only existed in Spanish. RFC 0002 is removed now that it
    shipped. The repository READMEs, `claude.md`, onboarding and repository-structure list `apps/mcp`, `apps/cli`,
    `apps/desktop` and `sdk-authoring`, and no longer `sdk-collections`.

  ## Preview a published revision
  - The draft preview takes an optional `revision` (`PreviewRequestBody.revision`, carried by `PreviewClient.render`):
    a published revision of `env` rendered instead of its latest, so a capture can show one exact version — the one a
    reviewer approved rather than whatever was published after. Ignored for `main`; a revision that is not a positive
    integer is a 400.

  ## Builder: the server's reason, not "network not available"
  - A query the server refused shows the server's own message in its toast — "the storage provider refused this CDN's
    credential", "there is no bucket …" — where it used to say "Query … Failed" and, wrongly, "Network Not Available".
    Only a request that got no answer is reported as a network problem.
  - A CDN that cannot be listed says so in its panel, with the reason and a way to choose or fix its credential, instead
    of an empty list that read as "nothing uploaded".
  - Every builder preview renders again — element templates from a CDN, directory items, transformer and AI previews.
    The preview's render-settings scope inherited nothing (a nexus scope is isolated unless `inherit="live"`), so it held
    `render` alone and each element failed with "Element … not found". `useRenderOverride` now says the scope must be
    live, and a test holds it.

  ## Interactions: "Propagate Event" does what it says
  - A click, hover or focus trigger with **Propagate Event** off — the default — now answers the event for the elements
    around it too: a button inside a clickable card runs the button's flow and not the card's as well. It used to decide
    only `preventDefault`, so every clickable ancestor ran its flow after the inner one.
  - The DOM event itself is not stopped: a component's own handler (a dropdown opening from a click inside it), the dev
    tools' element picker and anything listening above the space still receive it. `preventDefault` is unchanged.
  - To keep the old behaviour on one element, turn Propagate Event on for the inner trigger.

  ## Change history
  - Every save of a space's schema and style is recorded by the server — who made it (a person, an agent, the co-worker,
    the autofix), from where, and each element, class, token or font it touched, before and after. Read-only; kept per
    plan. See `docs/en/history.md`.
  - Builder: a **History** panel — the timeline, newest first, with saves folded into rows, each unfolding into a
    field-by-field diff that links to its element; filters by who made it, the selected element, and since the last
    snapshot; each row numbered (`#50`), and each published revision marked right above the last change it includes
    ("Revision 4 · includes up to #50") — `upToSeq` on the snapshot markers `SpaceChanges` returns.
  - `@plitzi/sdk-shared/history`: `diffSchema`, `diffStyle`, `describeChange` (a save as lines: "Added text “hero” to
    page “test”", with the parent's bookkeeping left out), `fieldChanges`, `sameValue`, `jsonCopy` and the
    `SpaceChange` vocabulary; builder query `SpaceChanges` (`TSpaceChanges`, `TSnapshotMarker`).
  - `@plitzi/sdk-mcp`: `saveSchema`/`saveStyle` receive an `SSRWriteContext` (the member, one batch per tool call), and an
    optional `getChanges` adapter serves `plitzi://changes/{env}` and `plitzi://changes/{env}/{id}`.

  ## Kept state: what is never kept, and where keeping is decided
  - New space setting **`transientState`**: top-level `runtime.state` keys that are never kept, even with `keepState` on.
    They are not written, not brought back — an entry kept before a key was declared transient does not restore it —
    and a value one of them holds survives the restore, which lands late (after hydration, once auth settles) and used
    to undo anything set before it. Built on `@plitzi/nexus` 1.3.0's `partializePath`/`mergePath`; every `@plitzi/nexus`
    range here is `^1.3.0`. Covered by
    `e2e/tests/sdk/keptState.spec.ts` across a real reload. For demos, open panels, walkthrough steps: state that must start fresh every visit.
    `authorSpace` refuses a list that is not one, an empty key and a dotted one (naming the top-level key to write), and
    warns `transient-state-without-keep-state` when `keepState` is off. The builder's State Settings has the field, and
    the MCP's `patchSettings` takes it.
  - **A page no longer takes `keepState` / `stateStorage`.** The runtime only ever read them from the space's settings,
    so on a page they promised something nothing did. `authorSpace` refuses them with where they go; reading an older
    document back drops them and reports it.
  - The authoring skill no longer suggests resetting kept state from `onPageLoad` — the restore lands in the middle of
    that flow — and the MCP guide describes `keepState` as what it is: `runtime.state`, not element state.

  ## A step's params keep their type, and a failure can say why
  - **A param is its value's own type, never one guessed from its text.** Step params — the browser's flows and a
    server action's steps alike — were rendered to text and read back as JSON, so a text field holding `1234` reached
    the next step as the number 1234: a password field declared `text` then saw no password at all, and a board's lock
    was REMOVED where one was being set. One resolver now serves both sides (`processTwigParam` in
    `@plitzi/sdk-shared/helpers/twigWrapper`): a param that is one `{{ expression }}` is that expression's value as it
    is; a JSON filter alone (`{{ saved|json_encode }}`) is the value it encodes; text around the tokens is JSON only
    when it makes an object or array document, and otherwise text. Converting is left to whoever declares a type —
    `setState`'s `type`, an action's input fields — which already did. **Behaviour change:** a template that renders a
    number-looking string now hands on the string (`'{{ flag ? "1" : "" }}'` is `'1'`, not `1`).
  - **A failed server action can tell the page why.** A step's own error message still never leaves the server — it
    can hold a query or a credential's name — but a task may now throw **`ActionRefusal`** (from
    `@plitzi/sdk-server/actions`) with a message written for the person on the page, and `flow.fail` takes
    **`tellCaller`**. The run answers `status: 'failed'` with that message as `error` (in a stream's last frame too),
    and `runServerAction` hands it to the flow as `{{ step.error }}` — as it now also does for a refusal before the run
    began. The step's preview lists `reason` and `error`, so the builder offers them.
  - **One resolver for a step's params, in the browser and on the server** (`resolveStepParam`). The server only
    resolved what `hasValidToken` calls a token, so a param written as a condition or an object literal
    (`{{ { "id": run.id }|json_encode }}`) reached its task as the template text — an action's `output` built that way
    failed with "not valid JSON". Both sides now run any template syntax, keep the value's type, and read a value that
    is itself a template again up to the same ceiling.
  - **Fixed: a value with a quote or a line break broke a param written as a JSON document.**
    `{ "city": "{{ values.city }}" }` gave the step its raw text instead of the document when a visitor typed `Say "hi"`
    or pressed Enter. A value printed inside one of the document's string literals is now escaped for it; a value
    printed outside them is printed as before — it IS the JSON value there.
  - **`when` around a step that already has a `when` adds to it.** It used to replace the inner condition, so the step
    ran whenever the outer one held and nothing said so. Two `and` groups become one; otherwise both are kept, nested.
  - The schedules example's first-paint test assumed the digest was less than a day away, and failed at weekends.

  ## A page with many elements keeps its frame rate
  - **`useEventBridge` stopped re-subscribing on every render.** Its `callbacks` and `params` defaulted to `= {}` in the
    signature — a new object each render, and both are the effect's dependencies — so every element on a page (each
    subscribes through `withElement`) took its subscription off and put it back on every render it went through.
  - **`EventBridge.off` is constant time.** Whether a module had events left was a `for…in` over its keys, which still
    enumerates all of them on an object that constant deletions have turned into a dictionary: N elements
    re-subscribing cost N × N. A count per module replaces it. `EventBridgeProps.events` is typed as the bridge holds
    it — only the modules and events that have a listener — and the package has tests now.
  - **A flow reads a space's computed values once per change, not once per step.** `liveSources` evaluated every
    computed value before every step and every `when`; it now keeps the last evaluation and reuses it over the same
    snapshots of the state and the global sources.
  - **An element subscribes to the paths it reads, not to the sources they are in.** A binding on `computed.tool`
    rendered its element again whenever any computed value changed — on a board, the tool in hand changing was the
    whole page drawn again. Bindings, `when` rules and attribute templates now subscribe to each path they name
    (`templatePaths` in `@plitzi/sdk-shared/helpers/twigWrapper`). **Fixed** on the way: a binding whose template also
    read another source (`{{ theme.resolved }}` beside the bound value) and a binding shown while a `when` held were
    never told those changed.
  - **A computed value that comes out the same keeps its object.** Every computed value is evaluated again whenever the
    state changes, and a list or a record came out a new object each time, so every element reading one rendered again
    for a change to something else: on Pizarra, the elements library's hundred and sixty stars reading the favourites.
    `evaluateComputed` takes the previous evaluation and keeps each value that is deep-equal to it, and the whole when
    none changed. Switching tools there rendered 1,375 elements; it renders 19. Drawing a shape: 2,833 → 129.
  - **A step that finishes synchronously hands over to the next at once.** Every step used to wait a microtask, so a
    flow of synchronous steps rendered once per step; React now batches them into one.
  - Measured on Pizarra with 300 notes and a marquee over all of them: from 27 frames over 50 ms (the worst 330 ms,
    React's development build) to 60 fps with one 88 ms frame when the selection panels mount (production build).
  - **A test can count what an interaction renders.** `inspectRenders(page, act, { max })` in
    `@plitzi/sdk-authoring` answers every element that rendered, how often, what changed for it and which store paths
    were written; over `max`, `problems` names the elements that rendered most. It reads the render tracing the SDK
    already keeps under `debugMode`, now published as `window.plitziTracing` while it is on (`TracingReader` in
    `@plitzi/sdk-shared/store/tracing`: `lastCommitId`, `commitsSince`). The skill's new `performance` reference says
    what makes an element render, what a flow costs and where to look when something is slow.
  - **`pressShortcut(page, 'mod+z')`** presses a shortcut written as `onKey` writes it, with the keys the PAGE listens
    for: `mod` from its user agent. A driver's "Control or Meta" asks the machine running the suite, so a Mac driving an
    emulated desktop Chrome pressed ⌘ at a page listening for Ctrl.

  ## Conditions, and what authoring catches
  - **Behaviour change: a visibility, once its data answers, is a yes or a no.** A value written to `visibility` by a
    binding is now read the way `not` reads it — `false`, `0`, an empty text, an empty list are a no — and a no is
    written too. Before, only a truthy value was written, so an element shown once stayed shown when its condition came
    back empty, and a template that printed `0` showed it. A condition's template no longer needs `? 'true' : 'false'`:
    `{{ source is defined and source is empty }}` is enough. A source that has not answered yet still leaves the element
    as it starts, so a flag nobody has set keeps what it controls on screen, as spaces rely on.
  - **New warning `form-value-compared-to-blank`.** A `when` asking whether a submitted field (`….values.x`) `=` or
    `!=` `""`: a field nobody typed in is not in `values` at all, so it never matches. The warning names
    `operator: 'empty'` / `'notEmpty'`, which take a missing value and `""` alike.
  - A `when` with `isBinding` comparing a computed value with a path from the trigger is pinned by a test.
  - The examples write their conditions without `? 'true' : 'false'` — a flag is `visible: 'computed.presenter'`, its
    inverse `'!computed.hasFrames'`, a condition its own expression — and author with no warning: Pizarra's chat no
    longer sends an empty line (`notEmpty`, which the new warning found), and the blog's sidebar stops sticking on
    phones (`tablet-rule-skips-mobile`).

  ## Builds and caches
  - **`apps/sdk`'s production build no longer deletes the vendor bundles.** `emptyOutDir` emptied `dist`, where
    `vite.vendor.config.ts` builds React and its kin: a production build left pages whose script 302'd to HTML. The build
    now empties what it made and leaves the vendor files.
  - **A cached plugin is rebuilt when its source changed, whatever its version says.** The plugin manager records a
    content digest of every file a bundle was built from and compares it when a process first finds the bundle — in
    production as in development. A deployment rebuilt from new source under the same version used to serve the
    previous bundle. Bundles cached before this are built once more.
  - **A space's plugins are kept by what they are, not by their name and version.** The page server kept every plugin a
    render named — a space's external plugins, a deployment's `pluginSources` — under `name@version`, and the first
    source to arrive held that key while the process ran: a plugin published again under the same version was served
    from its old, missing URLs until a restart, and two spaces each with a `board@1.0.0` of their own were both served
    whichever the process had met first. The key now carries the source's identity (`name@version+<digest>` of where
    its files are, how they are served and its props); invalidating a release covers those keys too, and a plugin named
    by a render never answers for a bare name, which stays the plugins the server was set up with.
  - **The examples are linted** with the packages' rules (`examples/eslint.config.mjs`, a `lint` script in each), and
    what the rules found is fixed — among it, index reads the types called defined, a hook-named step helper, and the
    Permissions API assumed present. `docs/` and the skills' markdown are hand-wrapped and listed in `.prettierignore`.

  ## Kept state the first paint shows is drawn by the server
  - Kept state lives in web storage, which only the browser reads, and is restored after hydration — so anything kept
    that changes what is DRAWN (the tool a toolbar shows as last picked, a name in an avatar, a panel left off) was
    painted with the space's defaults and swapped a moment later. New space setting **`paintedState`**: the kept keys the
    first paint shows. They are written to a cookie as well (`plitzi_<webId>_painted`, with the port in the name as the
    debug cookie has it); `prepareRender` reads it, renders with the declared keys only and hands the page the same
    values as its starting `runtime.state` (the SDK's `state`), so it hydrates onto them and nothing is swapped. The HTML
    cache is keyed by that cookie. `e2e/tests/server/ssr/paintedState.spec.ts` checks the raw HTML and the hydration.
  - The cookie carries its owner, like the kept entry in web storage: the server cannot tell whose it is for a space with
    its own sign-in, so once auth has settled the page drops what it rendered with from somebody else's cookie, and an
    account change no longer returns to them. Over 3 KB it is not written (the dev tools say so), and the stale one is
    removed.
  - `authorSpace` checks it like `transientState` — a list of top-level keys — refuses a key that is both painted and
    transient, and warns `painted-state-without-keep-state`. The builder's State Settings, the MCP's `patchSettings`
    (validated the same way), its guide, the authoring skill and `docs/en/authoring-spaces.md` describe it.
  - One cookie reader for both halves of the SDK (`cookieFromHeader` in `@plitzi/sdk-shared/helpers/cookies`), which the
    theme cookie now uses as well.

  ## Testing an authored space: one call, every problem
  - **`inspectPage(page, handles, options?)`** (`@plitzi/sdk-authoring`): the open page, checked whole — every element it
    owes present and visible (its own and those of the layouts around it), images arrived, nothing scrolling sideways, no
    text in the colour painted behind it. Returns every problem at once, each naming the element and why
    (`display:none on "panel"`), and retries like an assertion. Driver-agnostic (anything with `evaluate`), no new
    dependency. `inspectDocument(page)` runs the page half for a page whose space is not in hand.
  - `onScreen(handles, page, { elements, ignore })`: what a freshly opened page owes. Page handles carry their `layout`,
    layout handles theirs.
  - `singlePageSpace(body, space?)` and `withElement(spec, id, patch)`: a one-page space, and the same space with one
    element changed — on the SPEC, so a variant is validated like any space.
  - `authorSpace(spec, { allow: [{ code, element, why }] })`: a fixture that breaks a check on purpose names that break.
    It comes back in `warnings` with the reason; an entry that matches nothing is refused.
  - Fixed: `defineAction` with several triggers chained them one after another, so a run through the first executed the
    second as a step. Every way in now heads the same chain.
  - Fixed: `provider-without-source` warned on a provider that names a `connector`.
  - The image element says when it drew its fallback: `data-plitzi-failed="<src>"`. The fallback loads, so to a browser
    a broken image looked loaded. The fallback is now state, keyed by the source: a new `src` gets its own attempt.
  - The CLI's generated visual test uses `inspectPage`.
  - The sample space (`examples/shared-space`) no longer sizes itself by the window: embedded beside a host's sidebar
    (`03-react-component`) it overflowed by the sidebar's width. Its RSC section is named `rsc-section`.

  ## A page server that starts in less memory
  - `sdk-shared` imports date-fns one function per subpath, and its locales one by one: `from 'date-fns'` loaded all
    826 of its modules (and `date-fns/locale` every language) wherever the date helpers were imported, which is on every
    page server — the largest single cost of starting at all.
  - `isDate(value, format)` moved to `@plitzi/sdk-shared/helpers/isDate` (still exported from `@plitzi/sdk-shared/helpers`):
    it needs date-fns `parse`, which alone costs about 100 MB, and nothing that only formats dates should load it. It is
    no longer exported from `helpers/formatDate`.
  - Needs `@plitzi/plitzi-ui` with the same fix in its `formatDate` (the QueryBuilder evaluator a server loads imported
    date-fns whole, and `parse` for one fixed format). Measured on the SSR example: resident memory at rest 308 → 177 MB.
  - Everything a page runs is in `plitzi-sdk.js` again, with no `withElement-<hash>.js` or `rolldown-runtime-<hash>.js`
    beside it. The plugin loader's dynamic imports split a chunk off, which every host serving the SDK by name had to
    know about. The vendor build has `codeSplitting: false`; the SDK's keeps every module its entry reaches statically in
    the entry (see "A lighter SDK" for the one chunk it does split).

  ## A page server that fits in half a CPU and 256 MB
  - **Fixed: a page server leaked on every request until it ran out of memory.** The auth/deployment middleware chain
    was rebuilt per request, and `basicAuthMiddleware` starts a credential cache with a sweep timer — each request left
    one behind that its timer kept alive for good (about a kilobyte a request; a 256 MB container died after a few
    hundred thousand). The chain is built once per server, and the credential cache finally caches.
  - **A cached page is compressed once.** The render cache keeps the Brotli and gzip bodies beside the HTML, so a hit is
    a copy instead of a compression — which was 87% of a hit's CPU. `res.send(body, { compressed })` takes the store to
    fill; `CompressedBodies` and the cache's `CachedPage` are exported.
  - **Log levels: `logLevel` (`silent` < `error` < `warn` < `info` < `debug`).** One threshold for everything a server
    says, process-wide. Default `error` — in production only what went wrong is written — and `info` with `devMode`.
    - Requests below the threshold are not turned into events; a 5xx or a request that threw is an `error`, the rest
      `info`. A refused action is a `warn`, a run that did not complete an `error`.
    - The server's own lines (`listening on`, plugin builds, manifest fetches, failures in adapters, RSC, actions, auth
      flows) are `kind: 'message'` events on the same `logger`, where they used to go straight to the console. With
      no `logger` they still go to the console.
    - The dev metrics line is `debug`.
    - `serverLog` (`error`/`warn`/`info`/`debug`/`enabled`/`emit`), `logLevelOf` and `isLogged` are exported.
      `createRunLogger`/`createRejectLogger` are held to the same threshold.
  - **`createJsonAdapters` parses a file once per version of it**, not once per request (a tenth of a render's CPU on a
    real space). A file edited by hand is read again by its mtime and size; a save drops the copy it replaced. Every
    request shares the parsed space, as they already did with `createCloudAdapters`.
  - A server with `devMode` off that runs without `NODE_ENV=production` says so once, at `error`: React chose its
    development build from `NODE_ENV` when it was imported, and renders about 40% fewer pages a second with it. The
    README no longer claims `devMode` defaults from `NODE_ENV` — it defaults to off.
  - `@plitzi/sdk-server` and `@plitzi/sdk-mcp` no longer bake `process.env.NODE_ENV` in at build time. The published
    build always read `"production"`, whatever the process was started with; a server reads it from its process now.

  ## Static files compressed, and compressed once
  - **Fixed: static files went out uncompressed.** Every body sent as a `Buffer` skips compression (the rule that
    keeps fonts and images intact), and static files were read as Buffers — so the SDK bundle, its vendor and its
    stylesheet travelled whole: 2.7 MB, 1 MB and 220 KB on a first visit. Text files (scripts, stylesheets, JSON, SVG,
    plain text) are compressed now; images and fonts still go out as the bytes on disk.
  - Each is compressed once per version of the file and kept, within 16 MB, least recently served first out — and read
    from disk only when an encoding it has not been compressed to yet is asked for. `res.send` takes a function for such a
    body: `send(() => read(), { compressed })` reads it only when the stored form is missing.
  - **Two Brotli qualities.** `compression.brotliQuality` (default 2, was 4) is for a body compressed on every request;
    `compression.keptBrotliQuality` (default 6) for one compressed once and kept — a cached page, a static file. Measured
    on a quarter core: 4 cost a tenth of the pages a second to save half a kilobyte each; 6 makes the SDK bundle 10%
    smaller than 4 for the same memory, where 9 needs ~40 MB more than a 128 MB server has.
  - The space embedded in a rendered page is serialized once per space object instead of on every render — a tenth of a
    render's CPU spent producing the same string.
  - `sdk-shared`: the dev-tools console no longer keeps logs on a server, where nobody could ever receive them and they
    held other visitors' state; and stamps a log by hand instead of through date-fns. A page renders ~25% faster on a
    quarter core with both.
  - Examples: the servers take `HOST` (still loopback by default) and derive `devMode` from `NODE_ENV` — a copy of an
    example run in production no longer runs in development mode.
  - `bench/` (private): load and footprint benchmarks of the self-hosted servers under hardware profiles, with
    baselines — `yarn bench`, see its README.

  ## Self-hosted servers run compiled, without a transpiler
  - **`plitzi create` (server mode) runs on Node alone.** `start` is `node src/main.ts` — Node 22.18+ strips the types
    itself — and `tsx` is gone: its loader thread cost a page server more memory than the server, ~270 MB to start where
    the same server starts in ~90. For production, `build` (`tsc -p tsconfig.build.json`) emits `dist/` and `start:prod`
    runs `node dist/main.js`: stripping types keeps a TypeScript transformer in the process for its whole life (~10 MB),
    compiled JavaScript does not. The project's `tsconfig` holds the code to what stripping needs
    (`allowImportingTsExtensions`, `verbatimModuleSyntax`, `erasableSyntaxOnly`), `engines` says `>=22.18`, relative
    imports name their `.ts` file, the plugin path resolves from the project root (the same from `src/` and `dist/`),
    and the server listens on `HOST` (loopback by default).
  - The examples run the same way: `node src/main.ts`, `node --watch-path=./src` while editing, no `tsx`.
  - `@plitzi/nexus` 1.3.1, now required (`^1.3.1`) by every package that uses it: `useStore` runs one set of hooks for a
    single path and a list of paths, instead of both side by side with the idle one disabled (a page allocates about a
    quarter less to render); `useStoreGetter` reads a function entry from the latest render instead of an earlier
    closure with the same source; and the path caches no longer evict every path of a page of a few hundred elements
    just before reading it again.
  - `bench/`: `cli-server` measures a project as `plitzi create` writes it, built and run with `start:prod`; portals are
    mounted into the container and recorded in every result; `edge-96` and `edge-64` probe the floor.
  - `sdk-elements`: an element that binds nothing no longer resolves bindings on every render, and one whose attributes
    hold no template no longer builds template data and copies its attributes to interpolate none — the work every
    element of a page did on each render, for nothing, however few of them bind or template.
  - `bench/`: the memory probe is compiled to JavaScript before a run (loaded as TypeScript, it put Node's type stripper
    into every server measured, ~10 MB counted as the server's); `--repeat N` starts a target cold N times and keeps
    each phase's median run, since on Apple silicon a container runs on a fast or a slow core for its whole life.

  ## A page server on every core
  - **`workers`: one process per core.** Node renders on one thread, so a server used one core however many the
    machine had. `workers: 'auto' | <n> | false` (and `SDK_SERVER_WORKERS`) runs the server in that many processes on
    one port; `'auto'` is the default under `NODE_ENV=production`, one process anywhere else. The count follows the
    cores the process may use — a container's CPU quota included — and a number above them is lowered, with a warning.
    One process (workers off, one asked for, one core) is the server exactly as before: nothing forked, nothing wrapped.
  - **The workers are one server.** The in-memory defaults — an action's `kv`, the job queue, draft previews, the
    sign-in rate limit — are kept once, by the process that was started, and every worker reaches the same copy over
    the cluster channel; a store the deployment supplies is used as it is. The scheduler and the job consumers run in
    one worker. `server.cache.invalidate()`, `server.plugins.register()` and `server.plugins.invalidate()` reach every
    worker. Plugins are built once, before the workers start, and their files are written atomically (a temporary file
    renamed over the target), so no process reads a half-written one.
  - **A worker that dies is replaced**, and takes its jobs with it to the replacement. Past one death per worker a minute
    the replacements wait longer each time (half a second, doubling, up to thirty), so a crash on every request is not a
    fork loop; a replacement that cannot start is retried while the others keep serving. A worker that dies before any
    has served stops the server with a non-zero exit, and a server killed outright takes its workers with it.
  - **Fixed: `server.cache.invalidate({ spaceId | environment | hostname })` matched nothing.** It read the page cache's
    key by positions it no longer had once the key gained the visitor's token, theme and dev-tools choice in front; a
    publish webhook that invalidated a space cleared no page. The key is now read by the same list that writes it.
  - `PluginManager.forget(name?, version?)` drops what a process remembers of a plugin and leaves the files: what an
    invalidation in another worker does.

  ## Fewer silent failures, less friction for an agent
  - **New lint warnings**, each with the fix in its message, held by `authorSpace`, the builder's problems list, the
    publish gate and the MCP server alike:
    - `server-data-without-rsc`: a `runtime: 'server'` provider with a `connector` or `action` in a space that does not
      turn server data on — it rendered its mock data and nothing said why. Add `rsc: { enabled: true }`.
    - `route-param-undeclared`: `navigation.routeParams.x` read on a page whose slug has no `:x` — always empty. Prose
      elements that only mention one are not read.
    - `form-control-unnamed` / `form-control-name-taken`: a control in a form with no `name` never reached the form's
      values, and two with one name wrote over each other.
    - `overlay-never-opened`: a modal or dialog that starts hidden and that no step opens.
  - **New lint error `list-items-ignored`** (fixable): a `list` with items (bound or written) and a `source` other than
    `'controlled'` rendered its children once and never read them — one empty row where the rows should be. `fixSpace`
    sets `source: 'controlled'`. It found the Feature Lab seed's catalogue rendering one blank card.
  - **The page server logs a plugin it has nothing for**: a `custom` element whose `renderType` has neither a component
    in the render nor a bundle for the browser is reported at `error`, once per space and type, naming the element and
    `plugins` + the deployment's `pluginNames`. It used to render "Custom Component … Not Found" and say nothing.
  - **A `webHook` that writes with an empty body sends `{}`**, not the JSON text `""` a JSON endpoint refuses with a 400.
  - **`webHook` takes `headers`** (by name; a template per value): an API key, an `Accept`, an idempotency key.
    `Authorization` stays `authorizationToken`'s and the content type follows the body, so neither can be named twice.
    Headers are part of what a cached read is keyed by.
  - **Fixed: a `webHook` sending a file could not be read by any server.** It set `multipart/form-data` by hand, without
    the boundary the parts are split by; `fetch` writes the type itself now.
  - `sdk-authoring`: **`setFieldValue(target, name, value)`**, the step that fills one field of a form — clearing a code
    field after a failed attempt, prefilling one from a binding.
  - **Fixed: a step parameter like `"012345"` reached the step as the number `12345`.** A value is read as a number only
    when it reads back as the same text; a code, a postcode or an id with leading zeros stays text.
  - `fixSpace(space, catalogs, codes, elements)`: `elements` narrows the fixes to some elements. It now clones only the
    elements it changes, and with nothing to fix answers the schema it was handed.
  - **MCP `plitzi_apply` / `plitzi_validate`:**
    - What was already wrong with an element a batch changes is fixed on the way, where it has one reading, and every
      fix is said in `warnings`. The fixes run on the space before the batch, so the batch's own mistakes are still
      refused.
    - An old issue is told from a new one by its code on its element, not only by its message, so a page rename or a
      changed suggestion no longer makes an old issue on an untouched element look new and block the batch. One more
      of an issue than before is still the batch's.
    - The space as it was is read only when the result has something to classify: ~15% less time a batch on the
      largest spaces.

  ## A server-rendered page carries its stylesheet once, and its data as JSON
  - **The compiled stylesheet no longer travels twice.** The runtime `<style>` a page renders already holds
    `style.cache`, verbatim, and the hydration payload carried it again. The server now leaves it out
    (`styleCacheInDocument: true` in the payload) whenever the page gives it back byte for byte — no `{{ token }}`, no
    `<`, no `\r` or `\0` — and `render()` reads it back from that `<style>` before hydrating, so the browser draws the
    same stylesheet and the store holds the same cache. The cache sits between two CSS comments in the stylesheet it was
    always in: the element, its place in the tree and the cascade are unchanged. `plitzi.com`'s home: 2.82 → 2.53 MB,
    350 → 313 KB with per-request Brotli.
  - **The payload is a `<script type="application/json">` block**, parsed with `JSON.parse` and removed once read,
    instead of a JavaScript literal inside the bootstrap module. On a first load of that page Chromium parses it in
    6.7 ms instead of 15.4 ms; the page no longer holds the space twice.
  - `sdk-shared/style`: `markStyleCache`, `styleCacheTravelsInDocument`, `styleCacheFromDocument`, `RUNTIME_STYLE_ID`.

  ## The account console, and telling devices apart
  - **`auth.plitzi.*/account` is an account console**, no longer a column beside the sign-in's brand pane: identity along
    the top, sections down the side (tabs on a phone) — **Profile** (username, and email changed through a link to the
    new address), **Security** (password, and closing the account), **Devices**, **Connections**.
  - **Devices are listed by device, not by session.** `GET /devices/sessions` groups sessions by what they were created
    from and answers this device apart; a browser that signed in forty times is one row saying "40 sessions". The list
    had shipped and drawn every session — 1,218 for one account a test suite signs in as — inside a box that scrolled.
  - **Every device is named for what it is**: the application as it registered over OAuth (`Plitzi CLI on dev-laptop`,
    `Plitzi Desktop on studio`), a browser and its system, an automated client (Playwright, headless Chrome) — never a
    raw user agent. Sessions record their address and **when they were last used** (at most every five minutes, on the
    lookup a request already makes). A sign-in deletes the account's dead sessions.
  - **AI connectors are one per application**: Claude and ChatGPT granted the same space are two connectors, each named
    and disconnected on its own (`GET /devices/connectors`).
  - `sdk-server`: **`issueToken(user, target, context)`** — the OAuth layer tells a deployment which application a
    credential is for (`client_name`, `software_id` kept from registration), the request it is issued on, and on a
    renewal the credential it **replaces**, so a native client renewing daily stays one session. **`revokeToken`**, new
    and optional: `/revoke` now ends what the grant issued, not only its renewal — signing the CLI or the desktop app out
    removes it from the device list at once. Sessions carry `app` and `lastActiveAt` (`SessionApp`,
    `SESSION_ACTIVITY_RESOLUTION_SECONDS`, `activityDue`); the MySQL store migrates to schema step 4. The session's
    address is recorded (Express `req.ip`, or the proxies' headers); `SSRRequest.ip`.
  - `sdk-server`: **`deletionBlockers(userId)`** — an account is refused deletion (409, with the list) while it owns
    something that would be lost with it. `plitzi-sdk-server` refuses while it is the only owner of a workspace holding
    spaces, other members or a live plan; an empty personal workspace is deleted with the account.
  - **Fixed: a flow's `navigate` to a page in a folder went to the wrong address** — `/security` for `/account/security`,
    and the home page for a folder's index page. It resolves the page's full path now, as a link does
    (`navigationTarget` in `sdk-shared/navigation`).
  - **Fixed: changing your email sent a mail with no body** (the `email-change` template did not exist) and a link to no
    page. It has both now (`/confirm-email` in the auth space).
  - **Fixed: account emails interpolated values unescaped** — a username with markup in it arrived as markup in a mail
    sent from Plitzi.
  - The visual suite signs every test's session out when it ends; it had left over a thousand on one account a day.

  ## Two-step sign-in
  - **An account can turn on a second step** (an authenticator app, TOTP) from Security in the account console: a QR
    code drawn by the server, the key to type by hand, one code to confirm it works, and ten recovery codes shown once.
    Turning it off asks for the password. `GET /account/mfa/setup` answers the QR of an enrolment in progress, never of
    one already confirmed, and is never cached. The secret is encrypted at rest (`user_mfa`) and recovery codes are kept
    as digests, each good once.
  - **Signing in then asks for the code** on its own page (`/two-factor` in the auth space), which takes a recovery code
    as well. `sdk-auth`: a login answered with `mfaRequired` is a **`MfaChallenge`** (`{ ok: false, reason: 'mfa',
mfaToken }`), not a session — the provider read it as one and ended signed out. The space names where the code is
    sent with **`mfaUrl`**; the `auth.login` step's mode **`'mfa'`** sends `{ mfaToken, code }` there.
  - **Fixed: an AI connector ended from the account console came back.** Ending it — one connector, "sign out everywhere
    else", or the space's own credentials — deleted its row, and the host's next renewal put the row back. A renewal of
    a connector that has been ended now ends too (`invalid_grant`).
  - **Fixed: a new account made by signing in with GitHub or Google could not use its session.** It was created active
    but not verified — the column's default — and an unverified account holds no session, so every request after the
    sign-up answered 401. The provider verified the address, so the account is created verified; a migration verifies
    the accounts already created that way. The credential exchange made accounts the same way and is fixed with it.
  - **Fixed: a code could sign in twice.** A TOTP code is valid for its whole window, and nothing remembered that one had
    been used: seen over a shoulder or lifted by a phishing page, it opened a second session within that window. The
    step of the last code accepted is kept (`MfaRecord.lastUsedStep`; `totpStep(secret, code)` in `sdk-server/auth`
    says which step a code matched) and nothing up to it is taken again — the code that confirms the enrolment
    included (RFC 6238 §5.2). The MySQL store migrates to schema step 5 (`account_mfa.last_used_step`).
  - **Fixed: an account with a second factor was locked out by signing in often.** A right password answered with a
    challenge was not reported as a success, so the sign-in limit counted it as a failure (ten in five minutes).
  - `sdk-server`: a numeric field in an `/auth` body is read as its text (a code typed into a number field was dropped
    as missing).
  - **Fixed: signing out of the auth space could loop between two pages** (over a thousand navigations in six seconds):
    for a moment the session published to the page was still the one the provider had just ended. Once the provider says
    nobody is signed in, the page is told nobody is (`publishedSession`).
  - Builder: the space's provider settings take **`mfaUrl`** and **`sessionExchangeUrl`**; both could only be set from
    code.

  ## Requests from other sites
  - **Fixed: any website could act as a signed-in person against the api and server roles.** CORS answered every origin
    with `Access-Control-Allow-Credentials`, and the session cookie is `SameSite=None`: a page the person visited could
    read their account and write to it. Credentialed CORS is now for `PLATFORM_ORIGINS` only; every other origin is
    still answered, without the person's cookies. A published site calling its own space is unaffected — it presents
    its space credential, and a customer domain's sign-in exchange is served by its own page server, same-origin.
  - **A write carried by a session cookie from another site is refused** (403, `reason: 'foreign'`), judged by Fetch
    Metadata and the exact `Origin`: CORS keeps another site from reading, but a plain form POST needs no preflight.
    Platform origins pass, and so do the origins the request's space credential declares. Bearer requests carry no
    victim's cookie and are never asked. `sdk-server`: **`createOriginGuardMiddleware(csrf, { allowedFor, exempt,
errorKey })`** and `csrf.crossSite(carrier, alsoAllowed?)`; `plitzi-sdk-server` runs it on both roles and refuses
    to start with CSRF switched off.
  - **Analytics beacons are sent as text** (`text/plain`), which the collector reads as JSON. A beacon always goes with
    credentials, and a JSON one is preflighted: from a customer's domain it would have been refused with the rule above.
    As text it needs no preflight. **Fixed:** the `fetch` fallback (a batch over the beacon's size) arrived empty — in
    `no-cors` the browser sends text whatever the header says, and the collector did not read it.
  - **Fixed: the CSRF middleware answered 500 on Node 24.** It built its carrier by spreading the request, and `headers`
    there is a getter on the prototype that a spread does not copy. The carrier is built field by field (`carrierOf`).

  ## Plugins from the CLI
  - **`plitzi add plugin [names...]`** adds elements of your own to the project you are in — one, several at once, or one
    at a time as the need comes. It asks what to call each, what the builder shows and what it is for, checks every folder
    is free before writing any, and writes a folder per element the way `@plitzi/sdk-elements` writes its own:
    the component, `declaration.ts` (its `type`, the `triggers` it fires, the `callbacks` it answers to and the element
    the builder adds — data only), `Settings.tsx` (its builder panel) and `index.ts`
    (`Object.assign(Component, declaration, { pluginSettings: Settings })`). Each kind of project is answered as itself:
    - a project `plitzi create` wrote gets it in `src/plugins`, registered by itself (`start:dev` restarts onto it); when
      its space lives in Plitzi, it is told to place it in the builder;
    - a project from before plugins were found by folder is told the exact line its `src/main.ts` list needs;
    - a plugin package gets it in `src/` and in `src/elements.ts` / `src/declarations.ts` — rewritten only while they are
      still the lists the CLI wrote;
    - any other project is asked for the folder (`--dir`) and told how to register it for `render()`,
      `<PlitziSdk.Plugin>` and a page server.
      A name that would make a built-in element's type (`button`, `form`) is refused.
  - **`plitzi create [directory] --plugin`** writes a plugin package: its elements, a Vite preview that renders them
    inside a space, and a visual test of each. A package holds as many elements as it needs (`--elements
legend,price-tag`, or asked): the first is published as the plugin, the rest as its `plugins`. It builds nothing
    itself — no bundler config, no build dependency — since `plitzi pack plugin` is the one place a plugin is built.
    It ships its source (a page server compiles an element from it) and exports `elements` for a project registering
    them itself. `--name`, `--title`, `--description` and `--owner` answer what it otherwise asks; inside a repository it
    offers the folders that repository keeps its packages in, installs with its package manager and leaves its install
    settings alone. It replaces the `plitzi-plugin-template` repository, which is deprecated.
  - **`plitzi pack plugin [folders...]`** builds a plugin — a package's elements, or element folders of any project, a
    self-hosted one included: one ES module (esbuild; React and the SDK kept out for the page to provide, images and
    fonts kept in, since a page imports it from a blob URL), `plugin-manifest.json` written from the elements'
    declarations with each file's integrity hash, and the zip the builder takes under Resources — checked against how
    the upload and the builder read it. A package also gets its type declarations, written with its own TypeScript. A
    declaration missing what the manifest needs is refused by name.
  - **`plitzi login`, `logout`, `whoami`, `space` and `upload plugin`.** The CLI signs in the way the desktop app does:
    in the browser, through the platform's native OAuth (loopback redirect, PKCE), keeping the session and a refresh
    token in `~/.config/plitzi/connection.json` (0600), renewed on its own and revoked on `logout`. It is connected to
    **one space at a time**, chosen on the grant screen (`plitzi space`, the `space` scope) — choosing again replaces the
    connection and revokes the one before, and no command takes a space of its own. `upload plugin` puts the zip
    `pack plugin` left on one of that space's CDNs and installs it, signing in or choosing the space in the browser
    first when either is missing. Every builder open on the space loads the new version on the spot.
  - `sdk-server`: `grantTargets(user, { scope })` — the grant screen offers what the scope a client asked with chooses
    among — and the token response carries the chosen `target` (RFC 6749 §5.1), on renewal too, so a native client knows
    what it was granted.
  - `plitzi-sdk-server`: the native sign-in offers the person's spaces to a client asking with the `space` scope, and
    re-checks access to the chosen one whenever it issues a session — a refresh after losing access ends the grant.
    `GET /spaces/:id/cdns` lists a space's CDNs (never their credentials) and `POST /spaces/:id/cdns/:identifier/plugins`
    takes a plugin's zip, uploads it the way the builder does (one `uploadResource` now serves both) and installs it on
    `main`, keeping the settings of a plugin already there; the change is recorded in the space's history as the person's.
  - **Plugins change live in every builder open on the space.** Adding, updating or removing one — from a builder, or
    from `plitzi upload plugin` with none open — is announced on the space's one channel (Redis pub/sub and the GraphQL
    subscription every other edit travels on), as `SPACE_ADD_PLUGIN`, `SPACE_UPDATE_PLUGIN` and `SPACE_REMOVE_PLUGIN`.
    The other builders load, swap or drop it, its sub-plugins and its stylesheet included; the builder that made the
    change does not apply it twice.
  - **Fixed: a plugin's settings could not be saved.** `SpaceUpdatePlugin` required the plugin's address and wrote the
    settings empty every time. Both are optional now and what is not sent is kept; settings that are not an object, or
    a plugin the space does not have, are refused.
  - **Fixed: a plugin uploaded from Windows was refused** ("Type file not supported"). Chrome and Edge on Windows send a
    zip as `application/x-zip-compressed`, and both the builder and the upload accepted only `application/zip`.
  - **A project `plitzi create` writes registers every folder of `src/plugins` by itself**, under its name in camelCase
    — `readdirSync` in server mode, `import.meta.glob` in client mode — so a new element needs no line of `src/main.ts`.
  - **A new project is formatted by its own Prettier** once installed, so the first commit is already in its style. Only
    into a folder that was empty: `--force` never reformats work that was there.
  - `sdk-shared` / `plitzi-sdk`: **`PluginDeclaration`**, the declaration type of an element of somebody's own — what
    `ElementDeclarationData` says of any element, plus the `content` a manifest publishes. Exported as a type from
    `@plitzi/plitzi-sdk`.
  - **Fixed: a plugin on its own host rendered "Not Found".** `fetchManifest` sent `Content-Type` on a GET, which made the
    browser ask the host's permission first; a host that allows plain cross-origin reads — the usual CORS setting of a
    bucket — refused, and the element never loaded. It asks with `Accept` now, and answers nothing for a 404 rather than
    for a body that failed to parse.
  - `sdk-authoring`: `blankSpaceSource({ plugin: { as: 'element' } })` hosts a plugin as an element of its own type — how
    the builder adds one and how a space loading it from its manifest renders it, and takes a list to host several.
    Strings in the copy are quoted the way
    Prettier quotes them (`"Today's"`, not `'Today\'s'`), and a name with a backslash no longer breaks the file.
  - e2e: `plugin-server` generates a package with the CLI, builds it, publishes it on a host of its own and checks a page
    loads it from its manifest.

  ## Export as code: spaces from an older builder
  - `sdk-authoring`: **`specFromSpace` reads a document an older builder keyed by ObjectId.** Before an element's id was
    its name, `flat` was keyed by a Mongo ObjectId and the name lived in `idRef`; reading one kept the ObjectId, and
    `authorSpace` refused it ("not one a binding, a template or a test can name"), so the builder's Export failed on
    every such space. Each element takes its `idRef` back as its id — a positional `<type>-<n>` where it has none and
    its key is not a valid id — with every reference repointed, and the rename is reported as `legacy-element-id`.
    `withNamedIds` is exported so a caller comparing what it read compares it under the same names.
  - `sdk-authoring`: a space with no pages is refused up front with a reason a person can act on, instead of the
    authoring error about writing one.
  - Builder: Export sends the space's plugin types, so an element a plugin provides is no longer reported as unknown.

  ## Outbound requests stay outside the cluster
  - `sdk-server`: the `http.request` task and the connector engine refuse private destinations however they are written.
    An address is judged by range, so private IPv4 written as IPv6 (`[::ffff:127.0.0.1]`, `[::]`) is refused, and so
    are the multicast, CGNAT and reserved ranges. NAT64 and 6to4 addresses are judged by the IPv4 address they carry,
    so an IPv6-only cluster still reaches public IPv4 APIs. A DNS name is no longer refused just because it starts like
    an IPv6 prefix (`fcbarcelona.com`).
  - Redirects are followed one hop at a time, and each destination is checked before anything is sent to it. A public
    URL that redirects into the cluster is refused. A redirect that leaves the origin drops `Authorization` and `Cookie`.

  ## The grant screen says who is asking
  - `sdk-server`: the OAuth grant screen names the client and the host the grant is sent back to ("an app on this
    computer" for a loopback client). Anybody can register a client under any name, so the host is the part a person
    can check. `OAuthConsentView` carries it as `client: { name, redirectHost, loopback }`.
  - New `OAuthConfig.loopbackRedirectsOnly`: only `http://127.0.0.1` / `localhost` redirects are accepted, when a client
    registers and again at `/authorize`. Turn it on when every client is a native app, above all with `directTokens`,
    where the grant is the person's session.

  ## Draft previews: a secret, and one space
  - `sdk-mcp`: the `/__preview` endpoint refuses every request when preview is enabled without a `secret`, and compares
    the secret in constant time. It lives on the page server the public reaches, so "no secret" used to mean "no check".
    **A deployment with preview on must set `preview.secret`**, and every caller must send it as `x-preview-secret`.
  - `sdk-server`: a draft is only rendered for the space it was made from. `DraftPutOptions` and `DraftEntry` carry
    `spaceId`, and a token presented under another space's host is ignored. A custom `DraftStore` has to keep it.

  ## One outbound rule, everywhere
  - `sdk-server`: `@plitzi/sdk-server/kernel` exports `isBlockedHost` and `assertOutboundAllowed`, the rule the
    `http.request` task and the connector engine follow.
  - `sdk-mcp`: the widget proxy judges addresses with that rule instead of its own copy, which let IPv4 written as IPv6
    (`[::ffff:127.0.0.1]`) through.
  - `sdk-server`: a space's external plugin manifest is fetched through the same rule, redirects included.

  ## A signed-in visitor is rendered signed in, the day after too
  - `sdk-server`: a page asked for once the access cookie has expired but renewal is still possible (the session hint
    says so) is sent to renew first and comes back signed in, so the server renders the visitor the browser will end up
    with. The HTML used to be the guest page, swapped for the signed-in one after boot, and a guest-only page was shown
    and then redirected away from instead of answered with a 302.
  - New `createServer({ sessionRenewal: { url } | false })`. On by default with `auth` (its own `/refresh`); without it,
    name the endpoint — an absolute URL when another host serves `/auth`.
  - The endpoint is `GET <basePath>/refresh?redirect=<page>`, served by `createServer({ auth })` and now also by
    `mountAuthRoutes` (34 routes). It renews with the refresh cookie, writes the new session or ends a dead one, and
    always sends the browser back — to a path, or to a host sharing the session's cookie domain (`/` otherwise).
  - Only whole-tab navigations (`Sec-Fetch-Dest: document`) take part, on both halves: a renewal rotates the session,
    and an `<img>` or a frame on another site must not be able to. Anything else on `GET /refresh` is a 405. A short
    `<cookie>_renewing` cookie keeps a renewal that failed without ending the session from sending the visitor round
    again.
  - New in `@plitzi/sdk-server/auth`: `parseSessionHint`, `readSessionHint`, `sessionReturnTarget`,
    `isDocumentNavigation`, `renewForNavigation`.

  ## Scheduled jobs: a store hiccup is not an incident
  - `sdk-server`: a schedule sweep, reconcile, job claim or heartbeat that fails is reported by how long it has been
    failing. The first failure is a one-line warning with its reason (it runs again by itself, and every pass is safe
    to repeat); a pass still failing a minute later is the error, with the cause; the pass that ends such a streak says
    so. A Mongo driver resetting its pool while the host was busy used to print an error with a stack on every pass it
    caught. A deployment's own `onError` still receives every failure.
  - Tests that ran slow under a busy machine: the CLI's type-declarations test (a real compile) has a timeout of its own,
    and the workers test waits for every worker to listen rather than a fixed number of requests.

  ## Plugins held to their declarations, and fixes a full example found
  - `authorSpace(space, { plugins: [declaration] })` (also `validateSpace`, `lintSpace`, `fixSpace`): a plugin handed over
    as its declaration is checked like a built-in element — authored as its own type or hosted by
    `custom({ renderType })`. A flow on an event it never fires, a step sent to an action it does not answer and an
    attribute it does not read are refused, naming what it declares. `pluginTypes` stays as the lighter form.
  - New step builders typed from a declaration: `declaredTrigger(declaration, 'onPick')` and
    `declaredCallback(declaration, 'reset', { on: 'seats' })` — a name the declaration lacks is a compile error.
  - A `custom` host whose component was not declared is no longer refused for flows on the component's own events: the
    plugin template `plitzi add plugin` writes (`onCount`) could not be used in a flow as generated.
  - `setState` accepts `type: 'json'` in authoring, as the runtime and the docs always did; a test holds the two lists
    together.
  - The plugin cache rebuilds when a plugin's entry moved (`Widget.ts` → `Widget/index.ts`) or a file it was built from
    was deleted — a missing file used to count as unchanged, and a versioned plugin served the old bundle for good in dev.
  - A plugin handed to the SDK after mount — one the server could not import, passed once hydration is done, or a
    `<PlitziSdk.Plugin>` added later — now renders: the component registry was built once and never learned of it.
  - `dropdown`: a click inside the popup no longer reaches the trigger and closes the menu (`closeOnClickPopup: false`
    now keeps it open), and `closeOnClickBackground` closes on a click outside even without the blocking background.
  - A space's `style.theme.default` is applied: the server paints a first visit in it, and the SDK starts there. The
    theme cookie now records only a visitor's CHOICE — the theme a surface merely started in is not written — so a space
    that changes its default reaches everybody who never chose.
  - `button`, `text`, `markdown` and `heading` default line heights are ratios that land on the same pixels at their
    default sizes, so a class that resizes the text keeps the proportion instead of a fixed 24px line.
  - Skills: `plitzi-authoring` gains `reference/validation.md` (how `authorSpace` checks — first refusals one at a time,
    then the linter's list at once — a one-file author script, and what it cannot see) and plugin guidance; `@plitzi/cli`
    ships a `plitzi-cli` skill, copied into every project `plitzi create` writes and every plugin package.

  ## A flow's steps read the page as it is when they run
  - **Behaviour change.** Every step of a flow reads the sources again when it runs, instead of the page as it was when
    the trigger fired. A `when` or a `{{ state.x }}` after a `setState` sees the new value; one after a `delay`, a
    server action or anything else that waits sees what changed meanwhile, including what the person did. `computed`
    is evaluated again for each step over the state as it is then — read from the store, not from the copy the last
    render left in `runtime.sources`.
  - What this breaks: a toggle written as two `setState` steps under opposite `when` guards on the same key now flips
    and flips back. `authorSpace` warns about it (`state-toggled-in-branches`) and names `toggleState`. The Plitzi
    website's sidebar toggle was the one stored flow of that shape, and is one step now.
  - `liveSources(sources, state, computedDefinitions)` (`@plitzi/sdk-shared/dataSource`) is what an element hands a
    running flow.

  ## Keyboard shortcuts: `onKey`
  - A trigger every element has, `onKey`, with one param: `keys` — one shortcut or several with commas (`'f'`,
    `'shift+f'`, `'mod+k'`, `'plus, ='`, `'escape'`). Heard on the window while the element is mounted; ignored while
    somebody types in a field unless Ctrl/⌘/Alt is held or the key is Escape; a matching press does not also do the
    browser's default. The flow reads `{{ <step>.key }}`, the key pressed.
  - Authoring: `onKey(keys)` refuses a shortcut that cannot fire where it is written; `lintSpace` reports one written in
    the builder (`trigger-keys`).
  - `@plitzi/sdk-shared/helpers/keys`: `parseKeys` and `keyPressCombo`, the two halves of matching.

  ## `plitzi create` projects check their own plugins
  - A local project keeps `src/plugins/declarations.ts`, and every place it authors the space — the server or the
    browser entry, `npm run author`, the visual test — passes it to `authorSpace(space, { plugins: declarations })`.
    `plitzi add plugin` adds each new plugin's declaration to it (or, when the list was changed by hand, says what to
    add). A flow on an event a project's plugin never fires is refused at authoring, as it is for a built-in element.

  ## Templates: `same as`, `divisible by`, and `null`
  - `x is same as(y)` and `x is divisible by(n)` (with their `is not` forms) are Twig tests the interpreter now reads.
    Before, `same` was read as a variable nobody set, so `x is same as(false)` held exactly when `x` was UNSET — silently
    the opposite of what it says.
  - `null` and `none` are literals, as in Twig, instead of names that resolved to nothing. After `is` they are still the
    test (`x is null` holds for an unset value too).

  ## `whileRunning`: what a trigger fired again while its flow runs does
  - A trigger's `whileRunning` is `skip` (the default and what always happened: the firing is ignored — no double
    submit), `queue` (it runs after the one in progress, in order) or `parallel` (it runs at once). Authored with
    `whileRunning('queue', onClick())`, offered on the trigger in the builder, carried by the MCP and by the export to code.
  - The guard is now per FLOW rather than per event: one flow on a click still running no longer holds back another flow
    on the same click.
  - `lintSpace` refuses `whileRunning` on a step that is not the trigger, or an unknown value (`while-running`).

  ## A trigger fired while the page mounts runs its flow
  - A flow starts one microtask after its trigger fires, once the commit that fired it has run all its effects. The
    page's sources (`state`, `navigation`, the actions) register from effects React runs after those of the elements
    under them, so a plugin firing an event from its first effect used to run a flow whose steps found nothing
    registered — and did nothing, silently. `onLoad` and `onPageLoad` had each worked around it on their own.
  - An element unmounted — or mounted again, as React does twice in development — before its flow starts does not run
    it for the subscription that is gone. An element that only re-rendered keeps its subscription: `useInteractions`
    subscribes once per mount and hands new callbacks to `InteractionsManager.update`, so a form marking itself
    submitted as it fires `onSubmit` still runs the flow.

  ## Realtime channels
  - A space declares `channels` — topic patterns (`board:{id}`) with an access rule, who may send (`clients` or only
    the `server`), `presence`, `maxMessageBytes` and `messagesPerSecond`. An undeclared topic is refused by the server,
    by `authorSpace` and by `lintSpace` (`channel-topic`).
  - `sdk-server` serves `/_realtime`: one Server-Sent Events connection per page for every topic it listens to, and a
    `POST` to publish. Every message is authorised, size- and rate-checked, and stamped by the server (`from`, `user`,
    `at`); presence (`$presence`, `$join`, `$leave`) is kept by the connections, nothing stored.
  - Transport is a `PubSubAdapter` the deployment picks: `createServer({ realtime: { pubsub } })`. `createMemoryPubSub`
    (the default, across a server's workers) and `createRedisPubSub({ publisher, subscriber })` ship; anything else is
    one object of two methods. `realtime: false` turns the endpoint off.
  - A server action announces what it did with the `realtime.publish` task (`ctx.publish` for a deployment's own task).
  - On the page: the `channel` element (source `channel_<id>`: `connected`, `me`, `members`, `messages`, `last`;
    `onMessage`, `onJoin`, `onLeave`; `publish`, `setPresence`), and `useChannel` for a plugin that moves at the speed
    of a cursor. `onJoin` is somebody who came after the page, once they announced who they are, and `onLeave` somebody
    who went — both with `from`, `user` and the `state` they announced, so a flow says who (`useChannel`'s `onJoin` /
    `onLeave`, `trackPresence`'s `onArrive` / `onDepart`). Authoring: `channel(...)`, `publishOn`, `announceOn`, and `channels` on the space.
  - A page is one connection and one member per topic, however many elements and plugins listen; a publish waits for
    the connection that includes its topic, so one made right after a navigation is not refused.
  - Two transports at the same address: Server-Sent Events plus a `POST` per publish (`sse`, the default), or one
    WebSocket both ways (`realtime: { transport: 'websocket' }`), where a publish is a frame answered by an `ack`. A
    page falls back to the stream on its own where a socket cannot open (HTTP/2, a proxy that drops upgrades). A socket
    from another origin is refused unless listed in `realtime.allowedOrigins` — CORS does not protect a WebSocket.
  - Upgrades go through the same pipeline as any request (space, auth, then the realtime stage); an upgrade on any other
    path is a `404`. `makeHandler(label, buildContext, stages, { compression, upgrades })` takes an options object.
  - Channel declarations are checked in one place, `channelProblems` (`@plitzi/sdk-shared/realtime`): authoring refuses,
    `lintSpace` reports `channel-declaration`, and the MCP's `patchSettings` takes `channels` (merged per pattern, `null`
    removes one) and answers with the same sentence. The agent's guide has a "Realtime channels" section.
  - Pizarra, a collaborative whiteboard built on all of the above — channels, server actions, a canvas plugin, an agent at
    `/mcp` — is a seeded space on the platform (`pizarra.plitzi.app`) whose server code is its runtime, not an example
    here. See `docs/en/realtime.md`.
  - `lintSpace`'s `channel-topic` skips an element whose `topic` is bound: its topic is only known on the page.

  ## A page on its way out keeps what it showed
  - A server-driven section (`apiContainer` with `runtime: 'server'`, anything reading `useRscData`) on the page being
    left kept rendering its last answer. A navigation asks for the destination's payload before it goes, and the page it
    leaves is still drawn over that payload for a moment — first while it lands, then while the next page renders — with
    no slice for anything on it: every section drew itself empty on the way out (a list turned into its empty state on
    the click that opened one of its items). An element on a layout, which is on every page, is never held back.

  ## Links open where they are asked to
  - A `link` to a page of the site with a `target` of its own (`blank`…) opened in the same tab — the click was always
    taken over for in-place navigation. So was a click held with ⌘, Ctrl or Shift, or with the middle button. Only a
    plain click to the same tab navigates in place now; the rest is the browser's.

  ## `navigation.href`: the page's whole address, from the first paint
  - The navigation store (and the `navigation` global source) carries `href` — origin, path and query — beside
    `origin`, on the server as in the browser. A text or a code built from "this page's link" is right in the first
    paint, where one filled in by the browser once mounted showed its placeholder first. The builder answers it for the
    host being tested.

  ## A server provider pages, and searches, where it is
  - What a refresh of a server-driven provider asks for besides its page — the next page of a "load more", the input it
    was reloaded with — reaches what resolves it. `/_rsc` read only the query of the page's `location` and dropped the
    rest, so a provider paged in place (`pagination: 'append'`, `goToPage`) was answered its first page every time.
  - `performQuery` (authoring: `reloadApi(id, input)`) takes an `input` for a server-driven provider — a search, a
    filter, how many to show — and the provider keeps it for the pages and refreshes after it: "load more" of a search
    is more of the search, and a live refresh does not lose it.

  ## The server names a page's origin with its port
  - The origin a page is rendered with (`navigation.origin`, `location.origin`) lacked the port on the server: a site on
    `:4016` was `http://127.0.0.1` in the first paint and `http://127.0.0.1:4016` once hydrated — a text built from it
    did not hydrate, and a link built from it pointed nowhere until then. It is taken from the request's authority,
    guarded as before against a forged Host.

  ## `onPointerDown`: the press, before it is a click
  - Every element fires `onPointerDown` (authoring: `onPointerDown()`), beside `onClick`, `onHover` and the rest: the
    press itself, where a drag away from the element starts — a tile taken to a canvas, a handle pulled. Let go where it
    went down, it is a click too and `onClick` follows.

  ## `formControl` takes the focus as it appears
  - `autoFocus: true` focuses a control each time it is shown — as it mounts, and again whenever it or anything around
    it goes from hidden to shown, so a search box a shortcut opens is typed into at once however many times it opens.
    Text inputs and textareas alike; never in the builder.

  ## Elements move as they show and hide: the `hidden` style state
  - A class's `states` take `hidden`: how an element looks while its `visible` says no — where it goes as it hides and,
    written as its `@starting-style` too, where it comes from as it shows. With a transition that includes
    `display … allow-discrete`, a panel fades or slides instead of blinking, with a pace of its own each way (the base's
    transition is the way in, the one in `hidden` the way out). `ancestors` take it too, for what is inside something
    that hides. The builder's style editor has it as a tab, like `hover`. The SDK's hidden class is exported as
    `HIDDEN_CLASS` (`@plitzi/sdk-shared/style/styleStates`).
  - `transition-behavior` is in the style vocabulary, and `transition` reads `allow-discrete` into it.
  - A layered `transition`, `animation` or `background` whose layers do not all say the same things expanded the missing
    ones to `initial` — which is not allowed inside a list, so the browser dropped the whole declaration (a second layer
    without a delay voided the first one's). They are now filled with each longhand's initial value, and
    `background-color` is taken from the last layer only.

  ## `formControl` of `subType: 'color'`
  - A form control can be the browser's own colour picker: `subType: 'color'`, its value `#rrggbb`. Its `onChange` fires
    as the colour is picked, like any other control's.

  ## A render reads what a call wrote
  - `createServer` built the actions module for `render` elements on a different config object than the one the
    endpoint used — two modules, so two in-memory `kv` stores and two sets of single-flight guards. With no `kv`
    configured, what a call saved was missing from every render. Both now share one module.
  - The runner, the guards and the module's own `kv` share one default store instead of a Map apiece.

  ## `json_encode` prints JSON for every value
  - `json_encode` and `to_json` encoded objects only: `null` printed as nothing and a string printed bare, so a JSON
    document built around them — a server action's `output`, a `realtime.publish` step's `data` — stopped being JSON the
    moment a value was `null` or text, and the step failed at the end with the work already done. They now do what Twig
    does: a string is quoted and escaped, `null` and an unset value are `null`. `object_as_json` is unchanged.

  ## Keyboard shortcuts leave a text field its own editing
  - With ⌘/Ctrl held a press in a field still reaches `onKey` (so `mod+k` opens a palette from a search box), but the
    field keeps ⌘A, ⌘Z/⌘⇧Z/⌘Y, ⌘C/⌘X/⌘V and moving or deleting by word and line (`isFieldEditing`): a space binding
    `mod+a` to "select all shapes" no longer steals "select this text".

  ## Usable without sight: screen readers and browser agents

  Screen readers and browser agents (Claude in Chrome) find a page's controls in its accessibility tree. The elements
  now put the right things there, authors can say the rest, and the linter says when they have not. See
  `docs/en/accessibility.md`.

  - `modalContainer` / `dialogContainer` are a `dialog` / `alertdialog` with `aria-modal`, named by their title. They
    take the focus as they open, keep Tab inside, close on Escape (a dialog is turned down, never accepted) and give the
    focus back as they close. Their footer buttons are `type="button"`.
  - `tabContainer` is a `tablist` of `tab`s (`aria-selected`, `aria-controls`) and `tabpanel`s, with one tab in the Tab
    order; the arrow keys, Home and End move between tabs, Enter and Space select.
  - `formControl`: a control breaking a rule is `aria-invalid` and described by its message (`aria-describedby`), which
    is an `alert`. The password eye is a real button, "Show password", with `aria-pressed`. New `hideLabel`: the label
    stays out of sight and still names the field.
  - `fontAwesome` is `aria-hidden` unless its new `label` gives it a meaning (`role="img"`).
  - `image` takes `decorative`: `alt=""` whatever `alt` says. The builder's settings can now write `alt` at all.
  - `container` takes `label`: a landmark's name, a `section` becomes a region, a `div` a named group
    (`NAMEABLE_CONTAINER_TAGS`).
  - `pagination` is a `nav` named by its new `label` ("Pagination"); the current page is `aria-current="page"`.
  - The segmented `themeToggle` is a named `group` whose options carry `aria-pressed`.
  - `link`'s `label` can be written in the builder. `button` takes a `label` too (`aria-label`), for a button whose words
    do not say what it does — a key hint, a count.
  - `dropdown` marks the control that opens it (`aria-haspopup`, `aria-expanded`); opened from the keyboard the focus
    moves to the popup's first control, and it goes back to the trigger when the popup closes with the focus inside.
  - `container` takes `decorative`: an illustration built from elements, `aria-hidden` whatever it holds.
  - The SDK's button base no longer removes the focus ring for everyone: only for a pointer
    (`:focus:not(:focus-visible)`).
  - New warnings in `lintSpace`: `control-without-name`, `image-without-alt`, `click-on-static-element`,
    `dropdown-without-control`, `heading-level-skipped`, `label-ignored`, `control-in-decorative`. Nothing inside a
    `decorative` container is held to them. The blank space and the examples author with none.
  - `plitzi_screenshot` takes `view: 'accessibility' | 'both'`: the page's accessibility tree as an outline, and every
    control or picture with no name (`unnamed`). `ScreenshotInput.views`, `ScreenshotResult.accessibility`; the HTTP
    client reads the screenshot service's Puppeteer tree (service ≥ 0.1.9), the local client Playwright's or Puppeteer's.
    `outlineOfTree`, `outlineOfSnapshot` and `unnamedControls` are exported.
  - The MCP guide, its quickstart, the server instructions and the co-worker prompt teach it; so does the authoring skill
    (`reference/accessibility.md`, a recipe, the review checklist).

  ## A server with pages open shuts down
  - `close()` — and so `closeOnSignals` — waited for every open connection to end, and a realtime WebSocket, an event
    stream or an agent's listening MCP stream never does: with a page open, the first Ctrl+C or SIGTERM hung until a
    second one, or a SIGKILL, cut it. Now the server stops taking connections, the realtime hub closes its connections
    (a socket with 1001, going away), any other event stream is ended, requests being answered finish, and what is
    still open after `SHUTDOWN_GRACE_MS` (10 s) is cut. `HttpServerParts.onClosing`; `RealtimeConnection.end`,
    `hub.closeAll()`, `hub.connectionCount`.

  ## A lighter SDK

  `plitzi-sdk.js` (production) goes from 1141 KB to 766 KB minified, 342 KB to 239 KB gzipped. Nothing a page does
  changed.

  - No Apollo in the SDK. It sends three queries, always to the network, and carried a GraphQL client with a normalized
    cache, `graphql`'s parser, rxjs and optimism for them — a quarter of the bundle. A `fetch` sends them now
    (`createGraphqlClient`, `GraphqlRequestError` with `failure: 'network' | 'http' | 'graphql'`), a 401 still reaches
    the auth-failure channel, and a page that cannot load says what it said before ("Access not authorized", "Service
    not available"). `SdkQueries` in `sdk-shared` are strings rather than `gql` documents, typed
    `Record<keyof SdkQueriesMap, string>`; the builder's documents are unchanged. `@apollo/client` and `graphql` are no
    longer dependencies of `@plitzi/plitzi-sdk`.
  - The dev-tools panel is a chunk of its own, `plitzi-sdk-devtools-<hash>.js`, beside `plitzi-sdk.js`: a page loads it
    when it is allowed to debug and shows the tools, and no other page does. `DevToolsContainer` loads its badge and panel
    lazily (they were never drawn before hydration), so the builder splits them off too. The chunk imports the SDK as
    `@plitzi/plitzi-sdk` — the name every page's import map already gives it for plugins — so the panel inspects the
    page's own stores, not a second copy the `?v=` cache-buster would have loaded. The build fails if anything else ever
    splits off.
  - `date-fns-tz` is gone from `sdk-shared`: `formatDateUTC` and `formatUTCToLocal` need no time-zone library.
    `formatUTCToLocal` printed the hour that repeats when daylight saving time ends an hour off; it no longer does.
  - The SDK's demo page and the static deployment template map `react/compiler-runtime`, which the bundle imports and
    only the page server's template mapped: a statically deployed space failed to start with "Failed to resolve module
    specifier".

  ## Two writers at once, and private channels

  What an app with more than one person in it had to build for itself, now the platform's — Pizarra, the whiteboard
  example, was built on the lack of them and is simpler for it.

  - **`kv.setIf`**: writes only if the key still holds the value the flow read, and answers `written: false` when somebody
    got there first; empty `expected` = only if nothing is there yet (claim a seat, a username). `ActionKvStore.swap` for
    a deployment's own tasks.
  - **Lists**: `list.put` (one entry per id, highest score first, `keep` the top N — answering what it `dropped` — and
    `higherOnly` to keep a higher score already there), `list.range`, `list.remove`. At most 500 entries and 128 KB.
    `ActionKvStore.listPut` / `listRange` / `listRemove`.
  - **`flow.rateLimit`**: at most N runs every so many seconds, per person or for everyone, refused with its message.
  - **The `kv` adapter has a sixth operation, `swap`** (compare-and-set) — a breaking change for a deployment with its
    own adapter. Memory, the worker fleet's shared copy, MySQL, Mongo and the examples implement it; **`createRedisKv`**
    ships in `@plitzi/sdk-server/actions`, so a deployment on Redis writes no adapter at all (plitzi-sdk-server uses it).
    All of them pass one contract, racing writers included.
  - **Private channels**: a channel declared `grant: true` opens a topic only for a page that brings a grant for it —
    handed out by the `realtime.grant` task (or `ctx.grant`) after the flow decided the visitor may be there. Refused
    otherwise (`ungranted`), however well the topic's name is known. Grants live in the store the actions use, so they
    work across replicas with nothing new to configure; a day by default, thirty at most. The `channel` element and
    `useChannel` take a `grant`, the realtime client's `grant(topic, grant)` sends it; `lintSpace` reports a private
    topic opened with none (`channel-grant`).
  - **Revoking**: `realtime.revoke { topic, grant }` (or `ctx.revoke`) takes one grant back — or, naming none, every grant
    for the topic, the ones not used yet too. Whoever is on it with one, on any replica, is let go of it at once: their
    page hears `$revoked`, the others hear them leave, `useChannel` says `connected: false`; a new grant opens it again.
  - **MySQL `kv`**: a key is bytes (`VARBINARY(764)`) — `Board` and `board` were one key here and two in Redis and in
    memory — and a value a `MEDIUMTEXT`, where a `TEXT` refused, or cut short, anything past 64 KB. An existing table is
    brought up to it on first use, and only when it needs it; `mysqlJobSchemaUpgrades()` for a deployment that migrates
    its own tables (`createTables: false`).
  - Pizarra: its gallery is two of these lists — the featured boards and the rest, 200 kept, the one dropped forgotten;
    every board is written on its own with `swap` instead of one lock for all of them across every replica;
    its rate limits are `flow.rateLimit` steps in its actions; its board and room channels are private, opened with the
    grant `board-load`/`board-open` answer — a locked board's topic no longer carries a secret, only its password's
    version.

  ## Functions: a space's own server code

  A space can have its own server code: TypeScript whose **tasks** are steps in its actions and whose
  **routes** answer under `/api/` on its host, run by the platform in a sandbox. See `docs/en/functions.md`.

  - **The contract**, `@plitzi/sdk-server/functions`: `defineFunctions({ allow: { hosts }, tasks, routes })`, `ctx`
    (`kv`, `fetch` to declared hosts only — a credential NAMED and written in by the platform, its value never in the code
    —, `publish`/`grant`/`revoke`, `user` without its session, `log`, `emit`, `signal`), web-standard only.
    `dist/functions-api.d.ts` is the contract rolled up in one file, for editors (`@plitzi/sdk-server/functions-api.d.ts`).
  - **Breaking: `action.tasks` is gone.** A deployment's own tasks are functions loaded natively:
    `createServer({ functions: { native: [defineFunctions({ tasks })] } })` — the same shape a space's are. Their routes
    are served too.
  - **`loadFunctions(dir)`** (`@plitzi/sdk-server`): a `functions/` folder built as the platform builds a space's and
    loaded natively — what a self-hosted server passes to `functions.native`, and what a `plitzi create` server project
    now does with its own `functions/`. Which files are the source is one rule, `readFunctionsSource` /
    `isFunctionsSourcePath` in `@plitzi/sdk-shared/actions`, used by it, the build and the CLI.
  - **The runner**, `@plitzi/sdk-server/functions-runner` (`isolated-vm` and `core-js@3` are optional peers):
    `startFunctionsRunnerService` — its own process, one V8 isolate per invocation from a snapshot (~2 ms), CPU / wall /
    memory / output / calls limits that hold, behind a shared secret, warmed before it listens so no request pays the
    first isolate; `createRemoteRunner` — the page server's client, one WebSocket per invocation with the code's calls
    answered on it, abandoned past the invocation's wall time plus `graceMs` (5 s) even when the runner never answers;
    `createIsolateRunner({ concurrency, cacheBytes })` — compiled bundles kept by size (64 MB), least recently used out;
    `createLocalFunctions`. Isolates need Node started with `--no-node-snapshot` (isolated-vm crashes beside Node's
    startup snapshot): without it they refuse to start, naming the flag; `plitzi functions dev` re-runs itself with it.
  - **A run carries the bundle by reference**: `FunctionsBundleRef { id, load }` in `FunctionInvokeRequest` and
    `SpaceFunctions` — a runner asks for the code (`needBundle`) only when it does not keep that bundle, so a lookup never
    reads it on the way to one. `functionsInHand` makes one from a bundle already in memory.
  - **Wired into actions**: `lookups.getFunctions(spaceId, at)`; `registryFor(spaceId, at)` — the catalog, the check and
    the runs of a space see its tasks; `prepareFunctions(source)` builds, reads and checks a source before it is stored;
    `functions.limits`, `functions.admit`, `functions.onUsage` for a deployment's ceilings and budget. A run only asks for
    a space's functions when a step names a task the deployment does not have.
  - **`ctx.log`** for every task: a step's lines are kept on it (`ActionRunStep.logs`, redacted, at most 100), shown by
    a Try and in the run history. Builder test runs return `steps`.
  - **Routes** under `/api/`: the visitor's `cookie`/`authorization` never reach the code, `Set-Cookie` is dropped, a
    failure answers 500/503 with its reason in the server log only. `lintSpace` refuses a page under `/api`
    (`page-route-reserved`); the prefix is `FUNCTION_ROUTES_PREFIX` in `@plitzi/sdk-shared/actions`.
  - **Builder**: a Functions panel — the files, TypeScript that knows `ctx` in a worker of its own
    (`dist/plitzi-functions-worker.js`, loaded only when the panel opens; the host passes `functionsWorkerUrl`), Save with
    the problems where they are, what the code declares, and Try. Needs `@plitzi/plitzi-ui` 1.6.24 (`CodeMirror`
    `mode="ts"` and `extensions`).
  - **CLI**: `plitzi functions pull | push | try | dev` — `functions/` as a working copy of the space's, refused rather
    than overwritten in either direction; `dev` runs it on the machine with the project's own `@plitzi/sdk-server`.
  - **MCP**: the `upsertFunctionFile` / `deleteFunctionFile` operations (saved first in a batch, so a problem refuses
    it all), `plitzi://functions/{env}` and `/{+path}`, and `plitzi_try_function`.
  - **`crypto.subtle` derives keys**: PBKDF2 (`importKey('raw', password, 'PBKDF2')`, `deriveBits`, `deriveKey` to an
    HMAC key) beside digests and HMAC, so a space can keep a password. The runner derives, at most 1,000,000 iterations
    and 1024 bits a call, and charges what it took to the run's CPU. A key is held to the usages it was imported for.
  - **`ActionRefusal` from `@plitzi/sdk-server/functions`**: a function refuses with a reason for whoever asked — the
    page reads it as `{{ step.error }}`, a route answers `400 { error }` — natively and in the sandbox alike (the bundle
    prints the platform's class; a refusal crosses the runner as `FunctionFailure` reason `refused`). Anything else a
    function throws still stays in the run's record.
  - **`ctx.kv.change(key, change, lifetime)`**: read, change and write back, again when somebody wrote first — the loop
    every concurrent edit needs, now one (lists stand on it too; the sandbox runs the same function). **`ctx.rateLimit`**
    counts with `flow.rateLimit`'s counter and answers `{ allowed, count, remaining }`. **`ctx.sign` / `ctx.verify`**:
    HMAC with a per-space, per-environment key derived from the new `action.signingSecret`, which the code never holds.
  - **Space runtimes**, `@plitzi/sdk-server/runtime` ([docs](../docs/en/runtimes.md)): a space's own server code run as a
    process of its own beside the platform — `defineRuntime({ start })` answers its `functions` (run with the platform's
    `ctx` over the runners' protocol) and `endpoints` (web handlers, streamed). `startSpaceRuntime` hosts one,
    `createRuntimeProxyStage` forwards a space's endpoints to it, `serveRuntime` loads one into a server of its own;
    `packRuntime` / `inspectRuntime` / `loadRuntime`; `SpaceFunctions.runner` sends a space's tasks to its runtime. One
    driver for the sandbox and runtimes alike (`createFunctionsDriver`, printed into the guest). CLI: `plitzi runtime
push | status | vars`. Builder: a Runtime panel — each environment's state, and write-only variables.
    `examples/self-hosting/10-runtime` is the smallest one — a task, a route and a stream held open — served by its own
    `main.ts`; Pizarra, on the platform, is a whole product built this way. A runtime runs at a size — small, medium or large, each a plan feature
    — shown and chosen per environment in the Runtime panel and with `plitzi runtime size`. One nobody uses for a
    week — on the platform — stops by itself until started again (Start in the panel, `plitzi runtime start | stop`, a
    push or a publish) — its status says `starting` or `stopping` meanwhile; the builder's header warns a day before,
    with a way to keep it running. `createRuntimeProxyStage` takes `onForward`, told of
    each request it forwards — what counts as a runtime used. `reachSpaceInside` (the host's `insideUrl`)
    sends a runtime's `fetch` and `WebSocket` to its own space's address to an inside one — a cluster's ingress — instead
    of out through the edge and back.
  - **Authoring writes one form of each**: a trigger that `whileRunning('skip', …)` is written as the default it is, and
    `bind: []` writes no `bindings` — a document read back into code is the one written.
  - **Shared types**: `FunctionsManifest`, `FunctionsDraft`, `FunctionsProblem`, `FunctionsSaveResult`; the builder's
    `SpaceFunctions`, `SpaceSaveFunctions`, `SpaceRemoveFunctions`, `SpaceTryFunction`; `ChangeDocument` `functions`
    with entries of kind `file`; `SSRAdapters.getFunctions` / `saveFunctions` / `tryFunction`.

- Updated dependencies [cadd1b9]
  - @plitzi/sdk-authoring@0.37.3

## 0.37.2

### Patch Changes

- ## Authoring and agents
  - **A step's params are templates in full.** Only a bare name (`{{ post.slug }}`) used to be recognised, so a
    condition or a loop in a `setState` or a webhook body was handed on as its own text — a flag set to
    `{% if … %}1{% endif %}` stored the template, a non-empty string every later check read as true. Any `{{ }}` or
    `{% %}` in a param is now evaluated; what it resolves to is data and is not evaluated again.
  - **Twig tests work.** `x is defined`, `is empty`, `is null`, `is iterable`, `is even`, `is odd` (and `is not …`) used
    to be read as comparisons with a variable of that name — `x is defined` answered true exactly when `x` was not
    defined. Anything else on the right of `is` still compares.
  - **A group takes an access chain.** `(rows|find('id', 3)).title` read the whole row; the key after the parenthesis
    was never parsed.
  - **An expression that chose to be empty renders empty** under `keepEmptyTokens`. A kept token is for a name still
    waiting for a value; `{{ on ? 'active' : '' }}` said "nothing" on purpose, and handing back its text made the
    empty branch a non-empty string.
  - **Checkbox params written as text are booleans.** `dateConverter({ isUnix: 'false' })` read `'false'` as yes and
    gave an ISO date back raw. Every utility's checkbox params are normalised before its callback runs.
  - **`condition-starts-visible`** warns about a visibility computed from data on an element that starts on screen: it
    is drawn until its provider answers and then hidden — an empty state or a "get started" card flashing past on
    every load. `visible: false` makes it wait hidden. The export reads a visibility binding back in its place, so a
    space whose condition is not its last binding round-trips unchanged.
  - **A source named by its short id inside a binding's template is refused** with the full name, as it already was in
    a flow: `{{ stats.total }}` resolved to nothing and the element showed its empty branch.
  - **`activeOn(class, pageIds)`** marks a menu's current entry from `navigation.currentPageId` — one binding for a menu
    kept in a layout. `variantFrom` now says `append: 'true'`, which is what it did.
  - **Two elements with one id** name where the first one was written. **`template-never-resolved`** warns about a
    condition left in an attribute, which only resolves `{{ name|filter }}` tokens.
  - **The authoring skill is a folder**: `SKILL.md` plus references for layouts, data and visibility, templates,
    flows, structure, testing and a review checklist. `plitzi create` copies all of it, and writes an `AGENTS.md`
    (imported by `CLAUDE.md`) pointing any agent at it.

  - **A new space starts on a page worth keeping.** The space `POST /spaces` and `plitzi create` both begin from is
    redesigned: a top bar with the theme switch, a hero with two calls to action, and six guides — each a card linking to
    its page of the docs (`https://plitzi.com/docs/…`). Every link used to be `#`, and one promised a course that does
    not exist. The palette is a set of light/dark tokens in Geist, the guides are one list mapped to one card, and the
    bands of the page share a `shell` class — the page is written the way the authoring skill asks a space to be.
  - **The copy `plitzi create` writes passes its own project's lint.** An import of the package that would not fit
    120 columns is wrapped one name per line, as the project's formatter would wrap it.

  ## Server actions and scheduled jobs

  **Scheduled jobs across replicas, out of the box, on the database a deployment already runs.** The scheduler and the
  workers were already the package's; where the jobs wait was left to each deployment to write — and a queue is the part
  that is easiest to get subtly wrong. Two helpers now build the adapters over a store the deployment owns, without the
  package opening a connection or keeping data of its own:

  - `@plitzi/sdk-server/mongo` — `createMongoJobQueue({ db })` and `createMongoKv({ db })`, over a `Db` (or a getter for a
    client that reconnects). Creates the indexes its queries need; `mongodb` is an optional peer, used for its types.
  - `@plitzi/sdk-server/mysql` — `createMysqlJobQueue({ pool })` and `createMysqlKv({ pool })`, over a `mysql2` pool.
    Each job is claimed by a single-row compare-and-set, so replicas claiming at once never deadlock. Creates its three
    tables on first use, or hands them to your own migrations through `mysqlJobSchemaStatements()`.

  Every instant is the database server's, never a replica's. The in-process queue and both helpers pass one contract test
  suite: exactly-once enqueue, atomic claims, leases that lapse and are reaped, heartbeats, settlements ignored from a
  worker that lost its claim, refunded hand-backs, schedules advanced by compare-and-set, operator retry and cancel.

  **`closeOnSignals(server, { afterClose })`** closes the server on SIGTERM/SIGINT and exits only once it has — so a
  deploy finishes the jobs a replica is running and leaves the waiting ones for the next. A second signal exits at once.
  Opt-in: a host with its own signal handling calls `server.close()` itself. Projects from `plitzi create` use it.

  **A replica that is told to stop finishes the jobs it is running — and only those.** `server.close()` (and the job
  worker's `stop()`) now waits for every running job to end however long past its lease that is, and keeps renewing
  their claims while it waits. It used to stop renewing the moment the drain began and give up at the lease: a job longer
  than its lease was taken over by another replica and run a second time while the first was still finishing it, and the
  process exited in the middle of it. What is still waiting is not touched — it stays in the shared queue for the replica
  that is staying or the one the deploy starts — and a job claimed in the instant the stop arrived is handed back with its
  attempt refunded, never started. A run is bounded by its own timeout, which is the number an orchestrator's grace period
  has to cover.

  - **An every-minute schedule fired every other minute.** After producing a fire, the scheduler asked for the next
    one from `lateness + 1 minute`, and `cronNextFire` rounds up to a whole minute — so a sweep that ran even a second
    late (with the default 15-second sweep, nearly all of them) skipped the minute it should have produced. It now asks
    from the minute after the one the sweep ran in. Only expressions with consecutive-minute fires were affected;
    hourly and daily schedules were not.
  - **A job that gives up says which step failed and why.** Its `error` and the failed attempt in its history used to
    read "the flow ended failed" for every failure there is; they now read `step "<id>" failed: <message>`, taken from
    the run's outline — already redacted of every credential the run resolved, so nothing reaches the job that the
    run history would not show.
  - **`apiContainer` takes `refreshSeconds`**: it asks again on its own every N seconds, for a page showing something
    still moving — a queue, a feed, a status board. It is the same refresh `performQuery` runs, so it works for both
    runtimes (a browser request is sent again; a server provider asks for its own RSC slice again). It pauses while
    the tab is hidden and never starts a refresh while the last one is in flight. `0`, the default, never does. Before
    this a live server provider needed a plugin element of its own to call `useRscRefresh` on a timer: `onApiSuccess`
    never fires for a server provider, so there was no way to author the loop. The builder shows it as "Refresh every
    (s)" for either runtime.
  - **`onApiSuccess` / `onApiError` fire for a server provider.** The declaration offered them for every
    `apiContainer`, but they were decided from the browser request alone — which a `runtime: 'server'` provider never
    makes — so a flow wired to them never ran. They now fire when the provider's slice arrives (or the payload arrives
    without it), and again on each refresh, the same as a browser refetch. A payload resolved for another page fires
    neither. **A space that wired a flow to one of them will now see it run.**
  - **The theme toggle shows one icon by default.** It renders both — which one is right depends on stored state, and
    markup that depended on it would differ between the server and the browser — and until now every space had to copy
    ten lines of `customCss` to hide the other; one that did not showed a sun and a moon side by side. The SDK's base
    layer now shows the icon of the scheme in use, and a space's own rule still wins.
  - **`variantFrom(cls, source)`** in `@plitzi/sdk-authoring` binds which of a CLASS's variants an element wears to a
    value in the data — a status pill that is amber while a job waits and green once it is done. Written by hand the
    variant key is the trap: it names the selector the variants belong to, and the element's type (`text.base`) is a
    different selector from its class (`statusPill.base`), so the element rendered with no variant and nothing
    reported it. The helper takes the key from the class declaration.
  - **`authorSpace` refuses a flow template that reads a source by its short name.** A binding completes the prefix
    (`jobRows.item.id` → `list_jobRows.item.id`), so the short form is the one an author learns first; a step's params
    are read as written, and there it resolved to nothing — a row's button posted an empty id and every layer below
    reported success. The error names the full source. A root that is a step of the same flow is left alone.
  - New example, [`05-with-server-actions/05-schedules`](../examples/05-with-server-actions/05-schedules): scheduled and
    delayed jobs on a self-hosted server, with the `ActionJobQueue` and `kv` seams written out in full over one SQLite
    file, two replicas sharing it, failover when one is killed, and a board that watches it happen.

  ## Rendering, data and styles
  - **A server element inside a layout is resolved.** `collectServerElements` walked the page alone, so a
    `runtime: 'server'` provider in a layout — a dashboard's sidebar, a section's header — was never resolved: the RSC
    payload came back empty and the element rendered with nothing. It now walks the page and every shell in its layout
    chain.
  - **The twig `date` filter reads an epoch.** `new Date("1790143200000")` is Invalid Date, so an epoch in milliseconds
    handed over as text — how an attribute passes one — formatted as nothing. A number, or a string of digits, is now
    read as milliseconds.
  - **An action is called by its name, not by its trigger kind.** `actionName` took the first trigger's title, and a
    trigger nobody named is titled with its kind — so every rendered action in a workspace read "render" and every clock
    "schedule". A title that only repeats the kind is no longer a name, and `defineAction` titles each trigger with the
    action's name.
  - **`variant` on an element that wears a class is that class's variant** when the class declares it and the type does
    not. Keyed by the type, `text({ class: avatar, variant: 'violet' })` named `text--violet`, a selector nothing wears,
    and rendered with no variant at all. Exporting a document back to authoring reads the same key back into `variant`.
  - **`variantFrom` takes `{ slot, template }`**, where `template` turns a value into a variant name for data that does
    not already speak in them — `"{{ source == 'code' ? 'on' : '' }}"`. The third argument was the slot name alone.
  - **Entry declarations no longer alternate with `export {}`.** In `@plitzi/sdk-server` and `@plitzi/sdk-mcp` a repeated
    `build:dev` left some `dist/<entry>.d.ts` as a ten-byte `export {}`, and consumers saw "has no exported member". The
    cause was `insertTypesEntry` writing a types entry over the real declaration of the same path; it is gone.
  - **Signing in keeps what a guest was doing.** `runtimeStatePersist` reset `runtime.state` whenever its owner changed,
    and a guest becoming a user is a change — so a sign-in screen that remembered where to send somebody (`?redirect=`)
    forgot it the moment the session arrived, and the sign-in ended on the fallback page instead. Only a change FROM an
    account resets now: one account's state still never reaches the next, and a guest has no account to protect.

  **A value with functions inside functions is written as it was given, and fast.** A CSS value was split into layers
  at commas by a pattern that could only see one level of parentheses, so `var(--bg, light-dark(#fff, #111))` was cut at
  its inner comma and half a function went on into the stylesheet. The half was then tokenised by an expression that
  nested one quantifier inside another and backtracked exponentially on it — nearly two seconds for thirty characters,
  on every generation of that selector's cache. Both are now one linear scan that splits only outside parentheses and
  quotes. Generated caches keep the spacing the value was written with inside functions (`repeat(3, minmax(0, 1fr))`,
  `color-mix(in oklab, oklch(…) 50%, transparent)`), where they used to drop it after the first comma.

- Updated dependencies
  - @plitzi/sdk-authoring@0.37.2

## 0.37.1

### Patch Changes

- v0.37.1
- Updated dependencies
  - @plitzi/sdk-authoring@0.37.1

## 0.37.0

### Minor Changes

- - A `button` takes a `title`: shown as a tooltip, and its accessible name when it has no text of its own — an
    icon-only button without one was announced as nothing. The builder's settings offer it as "Tooltip". The JSON export
    is two files, `schema.json` and `style.json`, shown as tabs; each group of changes in the export folds away.

  - `BindingTransformer.params` is `Record<string, string | number | boolean>`: a param the builder draws as a checkbox
    (`styleVariant`'s `append`) is stored as the boolean it is and read as one, so the type now says so. The MCP compares
    such a param with its catalog options as text. A `container` may be an `li`, for the rows of a list. The export
    keeps every element id with `keepIds`, and the header's Publish dialog opens wider.

  - **The builder exports the space on screen — on paid plans.** **Export** in the header opens a wide dialog: the
    format as tabs (TypeScript in one file, TypeScript with a file per page as a `.zip`, or JSON), generated as soon as
    it is picked, shown read-only in CodeMirror — beside a file list when there are several — with one row of actions,
    **Copy** and **Download**. What the export tidied is a one-line note that unfolds into readable groups. On the free
    plan the dialog explains what export is instead; the server refuses the code with a 402 (`limit: 'spaceExport'`)
    whatever the builder shows. `useSpaceExport` is the one way into it, for anything else that needs the space as files.

  - **A space document can be read back into code.** `specFromSpace(documents)` turns a `{ schema, style }` pair — a
    builder export, a seed checked in as JSON — into the `SpaceSpec` that authors it, and `specToSource(spec, { exportName })`
    writes that spec out as the TypeScript a person would write: one factory call per element, the attributes a type
    already defaults to left out, the longhands the document stores written back as `padding: 10px 20px`, and every class
    something names as a `styles()` declaration held in a variable. `split: true` writes one file per page and per layout.
    `compareSpaces(expected, actual)` proves the round trip: it lists every way two pairs render differently — the tree,
    the attributes, the rules that apply to each element whatever its selector is called, bindings, flows, pages, layouts
    and settings — and nothing else. A selector used by one element becomes that element's own `css`; one shared, or
    spelled out anywhere in the document (a `customCss` rule, a template), stays a class under its own name; an element id
    nothing refers to is left out and derived again.

    What an older builder left behind is repaired on the way, and every repair is reported in `corrections` rather than
    made silently: element types that no longer exist (`navbar` → a `list` laid out in a row, `navbarItem` → `listItem`),
    a hover stored as a class of its own (`card:hover`) folded into the class, fields and attributes no component reads,
    a setting nothing reads, a link `target` of `_blank` (the component adds the underscore, so it rendered as `__blank`),
    `null` or an empty list where an attribute is unset, a binding to a source nothing publishes, a flow with a step that
    runs nothing, and a global callback registered on the wrong module. A CSS property the style editor cannot hold is
    kept in `customCss` under the same selector, so the page still renders it.

  - **What a spec can say grew to what a document holds.** A selector carries its states and variants beside its rules —
    `styles('card', { css, states: { hover }, variants: { active } })`, and `states` on an element's own `css` — and the
    selector cache is now written by `processSelector`, the function the style editor writes it with. An element type's
    defaults (`elements`) take states, variants, per-breakpoint rules and `slots` for its other selectors (a modal's
    `rootContainer`). A space declares `layouts` — shells that pages render inside, named by `layout: { id, slot }` on a
    page or on another layout, with the slot checked to be inside the shell — and a page takes `keepState` and
    `stateStorage`. `visible: false` starts an element hidden for a flow to reveal, and `loadStrategy` is carried through.
    An element's own selector never takes the name of a declared class any more, however that class happens to be called.

  - `elementAttributeNames` lists, as data, the attributes each built-in element can be authored with — `null` for one
    that takes any. It is generated from the elements' attribute types (`yarn generate:attribute-names`) and a type test
    fails when the two disagree. `defaultAttributes(type)` and `defaultLabel(type)` expose what a factory fills in.

  - `CustomAttributes` accepts any attribute, because the component a custom element's `renderType` names reads its own
    attributes off it; and `FormControlAttributes` declares `previewError`, which `withFieldValue` reads.

### Patch Changes

- Updated dependencies
  - @plitzi/sdk-authoring@0.37.0

## 0.36.2

### Patch Changes

- v0.36.2
- Updated dependencies
  - @plitzi/sdk-authoring@0.36.2

## 0.36.1

### Patch Changes

- v0.36.1
- Updated dependencies
  - @plitzi/sdk-authoring@0.36.1

## 0.36.0

### Minor Changes

- - **An `apiContainer` can keep its browser requests in a query cache, the way react-query does.** Moving between
    sections or pages used to ask the API again every time a provider was shown: a provider in a hidden section is
    mounted but disabled, so showing it fired a fresh request, and a page navigation remounted it and did the same.
    With the new `cache: true` an answer is kept for `staleTime` seconds (30 by default) and shared by every cached
    provider asking the same thing — same method, URL, credentials and headers, the token included, so two visitors
    never share one. Past its time the answer is still drawn at once and a fresh one is fetched behind it; an answer
    nobody shows is forgotten after `gcTime` seconds (300 by default). A refused request (`4xx`/`5xx`) is shown but
    never kept. **The cache is off unless an element asks for it**: an uncached provider behaves as before, asking on
    every mount and sharing nothing.

    The cache is `@plitzi/sdk-shared/queries` (`queryCache`, `useQuery`, `invalidateQueries`,
    `invalidateQueriesForWrite`), a nexus store written with the per-path `ttl` of `@plitzi/nexus` 1.2.0, which every
    consumer now requires. It reacts to the store's own freshness events, so anything that expires a query's path
    makes the providers on screen ask again.

    An answer stops counting as current before its time when the element's `performQuery` runs (it always asks
    again), when a flow runs the new global `invalidateQueries` step (source `queries`: `elements`, api container ids
    — a container's requests are tagged with its own id — and/or a `url` prefix), and after a write. Both write steps
    gained `invalidateQueries` / `invalidateElements`: a `webHook` sent with anything but `GET`/`HEAD` refreshes the
    requests to its own site by default, a completed `runServerAction` refreshes all of them by default, and either
    can name containers instead or refresh nothing. A `writeRecord` refreshes all. Providers on screen ask again at
    once; the rest when they are next shown. A sign-in, sign-out or change of account drops everything held. Server-driven
    providers and RSC are untouched.

  - **A `webHook` that reads can be cached** (`cache`, `staleTime`), in the same cache and under the same key as an api
    container asking the same thing. Its declaration now lives beside it (`utility/webHookSpec`) and the authoring
    catalog gathers it instead of keeping a copy. A `HEAD` is no longer sent with a body, which `fetch` refused.

  - **Step params can pick several elements.** A new param type, `elementIds` (with an `elementType` filter), is drawn
    in the flow editor as a picker: the matching elements of the space to add, and the picked ones as chips to remove —
    an id no element answers to any more is kept and flagged. The value is a list of ids, so nobody types a
    comma-separated list; `invalidateQueries.elements` and the write steps' `invalidateElements` use it, and the MCP
    catalog says which element type each such param takes.

  - The dev-tools' Store tab lists the paths a store holds with a TTL — how long ago each was written, what is left
    of it, and a button to expire one or all of them. The query cache appears there as "Queries".

  - `useApi` no longer takes `params`: nothing passed them, and a GET cannot carry a body anyway. A mock now answers
    synchronously, without a loading frame, and a provider whose URL has not resolved asks for nothing.

### Patch Changes

- Updated dependencies
  - @plitzi/sdk-authoring@0.36.0

## 0.35.10

### Patch Changes

- **Breaking:** the space setting that lets a published site open the dev tools is now `settings.debugMode`, and
  `settings.devTools` is gone.

  It was always the same decision the SDK and the page server call `debugMode` — whether the dev-tools panel is
  authorized — and having a third name for it invited confusing it with `devMode`, which is a different thing: it turns a
  deployment into a development server (the unminified bundles, request timings, and the full action trace with every
  step's results). A space can authorize debugging for its own site; it can never make its server a development one.

  A space that stored `settings.devTools` needs it moved to `settings.debugMode`; nothing reads the old key.

- Updated dependencies
  - @plitzi/sdk-authoring@0.35.10

## 0.35.9

### Patch Changes

- Debug a server action's whole flow from the dev-tools, not just its answer.

  A run now reports an OUTLINE of what it did: every step in order, with its task, how it ended, how long it took, and
  the redacted error of the one that broke the flow — the compensation steps `flow.onFailure` ran included. It carries
  nothing a step was given or returned, so it goes to any page whose debugging the deployment authorized (`devMode`, or
  a space that switched dev tools on for its published site) and to no other. The full trace, with each step's results,
  still reaches only an authoring request or a development server.

  Runs the SERVER started while rendering a page — the ones feeding `runtime: 'server'` elements — reach the dev-tools
  too, seeded into the page and added to by every `/_rsc` refresh, under the same authorization: a page nobody
  authorized is not told they happened. A response carrying them is never cached. A run that died on its deadline now
  reports the step it was on rather than nothing at all.

  The Actions tab was rebuilt around it: filters and search over the log, a run list that names the step that broke,
  and a detail panel with the flow's timeline, its compensation shown apart, and what the run carried in and out.

- Updated dependencies
  - @plitzi/sdk-authoring@0.35.9

## 0.35.8

### Patch Changes

- A space can switch the dev tools on for its own published site.

  - **`settings.devTools`** in the space schema, set from the builder's Settings panel ("Dev tools on the published SSR
    site (*.plitzi.app)"). It applies to sites served with SSR — usually a space's `*.plitzi.app` address, or a custom
    domain pointed at it. A page server that left `debugMode` unset now authorizes debugging for a space that asked for it, as it
    already did in `devMode`. A server that sets `debugMode` still decides for every space, and `false` cannot be
    turned around by a space. Preview renders stay undebuggable either way.
  - The space is read from the schema the server loaded, never from the request, and the visitor's cookie can still
    only hide the panel.
  - **The HTML cache keys whether a visitor hid the dev tools.** A cached page on a published environment used to be
    keyed on the theme alone, so on a page authorizing dev tools the first visitor's choice — panel or no panel — was
    served to everybody after them.

- Updated dependencies
  - @plitzi/sdk-authoring@0.35.8

## 0.35.7

### Patch Changes

- An SMTP failure says which credential it was, and a credential's values can be replaced from the builder.

  - **`email.send` names the credential it could not send through:** `Could not send through the SMTP credential
"ceniza-smtp": its SMTP host is on a private network…`. The host used to be in the sentence, and a run's trace
    redacts every value of a credential it resolved, so the message read `The SMTP host "«redacted»"…`.
  - **Credentials can be edited in the builder.** A pencil on each row opens the form with the name and the provider
    fixed and nothing it holds shown: every value is entered again, and saving replaces all of them. SMTP credentials
    are also labelled in the list.

- Updated dependencies
  - @plitzi/sdk-authoring@0.35.7

## 0.35.6

### Patch Changes

- A failed server action can give back what it already did.

  - **`flow.onFailure` ("On Failure") marks where the undo begins.** A run that reaches it has succeeded and ends there.
    A run whose step failed jumps to it and runs the steps after it, in order, each still asking its own `when` — the
    failure may have come before the thing to undo was ever done — with `{{ failure.step }}` and `{{ failure.message }}`
    in scope. The run still ends failed, with the failure it had; an undo step that fails too is added to it.
  - **The undo runs on its own clock and budget:** 5 seconds (or the run's own timeout if shorter) and its own outbound
    request budget, because the run's may be exactly what ran out, and a caller closing the connection does not stop it.
    A run that hit its deadline is undone too.
  - **`defineAction` writes it from `onFailure: [...]`**, after the answer. `validateActionDocument` refuses an output
    step or a second handler after one, warns about a handler with nothing to undo or nothing that undoes, and reserves
    `failure` as a step id. `FAILURE_HANDLER_TASK` is exported from `@plitzi/sdk-shared/actions`.

- Updated dependencies
  - @plitzi/sdk-authoring@0.35.6

## 0.35.5

### Patch Changes

- v0.35.5
- Updated dependencies
  - @plitzi/sdk-authoring@0.35.5

## 0.35.4

### Patch Changes

- v0.35.4
- Updated dependencies
  - @plitzi/sdk-authoring@0.35.4

## 0.35.3

### Patch Changes

- 0211dc4: A form speaks the site's language when it refuses a value.

  - **Every rule of a `formControl` can say what it wants to say.** `requiredMessage`, `minLengthMessage`,
    `maxLengthMessage` and `formatMessage` join `patternMessage` and `matchesMessage`; left empty, each falls back to
    the English sentence it said before. `formatMessage` is said when the value does not have the shape the control's
    type asks for — an address, for an `email` — one attribute for every type that has a shape. Offered in the builder under the rule they belong to.
  - **A `form` can turn the browser's own checks off (`noValidate`, "Skip Browser Validation" in the builder).** Left on
    — the default, as before — the browser answers first for a blank required field and a malformed address, in a
    bubble no style reaches and in the browser's language, while every other rule answers under the control. Turned
    on, the form's rules are the only ones, and all of them answer under the control.
  - **An `email` control checks the address itself,** by the same definition the browser uses, so the format is still
    asked for when the browser's checks are off.

- Updated dependencies [0211dc4]
  - @plitzi/sdk-authoring@0.35.3

## 0.35.2

### Patch Changes

- v0.35.2
- Updated dependencies [470aaf8]
- Updated dependencies
- Updated dependencies [470aaf8]
  - @plitzi/sdk-authoring@0.35.2

## 0.35.1

### Patch Changes

- v0.35.1
- Updated dependencies
  - @plitzi/sdk-authoring@0.35.1

## 0.35.0

### Minor Changes

- v0.35.0

### Patch Changes

- @plitzi/sdk-authoring@0.35.0

## 0.34.1

### Patch Changes

- cba7b8b: `plitzi create` installs on release day under npm, pnpm and Yarn, says why when it cannot, and tests every page.

  Every case below was reproduced by scaffolding a project and installing it, not inferred.

  - **npm: the generated project installs.** It pinned `eslint@^9` beside `@eslint/js@^10`, whose peer is `eslint@^10`,
    so npm stopped on `ERESOLVE` before writing `node_modules`. `eslint` is now `^10`, and a test holds the two majors
    together.
  - **npm: no unreviewed install scripts.** npm 11 lists them on every install and has announced it will block them.
    `package.json` now carries `allowScripts` (esbuild approved, fsevents — a prebuilt binary — refused).
  - **pnpm: the install no longer fails.** pnpm stopped with `ERR_PNPM_IGNORED_BUILDS` over esbuild. The project now
    gets a `pnpm-workspace.yaml` with `allowBuilds: { esbuild: true }` and `@plitzi/*` excluded from
    `minimumReleaseAge`.
  - **Yarn: `@plitzi/*` is not quarantined.** Yarn refuses packages younger than a day (YN0016), which on release
    day is every one of ours. `.yarnrc.yml` now preapproves `@plitzi/*`, and nothing else — and only when the
    installed Yarn is 4.10 or later, because Yarn 4.9 refuses the whole file over a setting it does not know.
  - **A failed install is a failed command.** The summary used to print after the manager's errors and read as
    success. It is now preceded by a red line naming the command, a hint for that manager's usual refusal, and exit
    code 1.
  - **The visual test covers every page a visit can open.** It checked only `/`. It now runs one test per page,
    skipping pages behind a session or with route params, and elements shown only under a condition.

- v0.34.1
- Updated dependencies [cba7b8b]
- Updated dependencies
  - @plitzi/sdk-authoring@0.35.0

## 0.34.0

### Minor Changes

- v0.34.0
- 5aceda0: A command line, with one command that matters: `plitzi init`.

  It scaffolds a server that renders a space living in Plitzi — `package.json`, `tsconfig.json`, `src/main.ts`,
  `.env`, `.gitignore` and a README — so the first run is `npm install && npm start`. Everything it writes was
  already documented, which was the problem: a person had to read four things and write three files correctly
  before they could tell whether any of it worked.

  It never mints a credential. The self-hosting key comes from Credentials in the builder, is written to `.env`,
  and `.gitignore` is written in the same breath.

- 9c3292c: `plitzi create` — a project that renders a space, with nothing to sign up for.

  ```bash
  npx @plitzi/cli create my-site
  ```

  Two decisions shape it: `--mode server|client` (a page server of your own, or the SDK in the browser with no
  server at all) and `--source local|cloud` (the space travels in the project, or is read live out of Plitzi). It
  installs the project and leaves it ready to start.

  **`--package-manager npm|yarn|pnpm`** says which one the project is written for — what it installs with, and what
  every command in its README and its Playwright config names. Omitted, it is taken from the one that invoked the
  CLI, but that is a guess about the _invocation_: running `npx` once to scaffold a project you then work in with
  Yarn is exactly the case it gets wrong. A Yarn project also gets a `.yarnrc.yml` pinning `nodeLinker:
node-modules` — Yarn 4 installs Plug'n'Play by default and a server-mode project cannot start under it, since
  `node --import tsx` dies resolving its own entry.

  **The blank space moved into `@plitzi/sdk-authoring` as a declaration.** It was checked-in JSON inside the
  platform's seeds, which meant anything else that wanted it kept a copy — and a copy of a fixture is a fixture
  that is wrong six months later with nothing to say so. `blankSpaceSpec` is now the source both the platform's
  `POST /spaces` and `plitzi create` author from; `blankSpace()` returns the documents, and `blankSpaceSource()`
  returns the declaration as a file a project can own and edit.

  A local project therefore gets `src/space.ts` — its own copy of that declaration, complete and self-contained —
  rather than an import. It exports `space`, not `blankSpaceSpec`: whoever receives it is looking at their own site,
  not at Plitzi's blank one.

  `blankSpaceSource(name)` takes the name the copy should carry, so the scaffold no longer knows which literals the
  declaration happens to contain — a rename that finds nothing to replace throws instead of quietly handing back a
  space still called "New space", and `permanentUrl` is slugged, since it is a DNS label at the platform and what
  every element id and style selector is derived from. The import rewrite reads the block one statement at a time
  rather than by single-line regex (Prettier wraps a long import, and the old one read that as no import at all,
  dropping names the copy uses), and refuses to return a file that still points at anything relative.

  A browser-rendered project also serves the dev tools' stylesheet. They draw into a shadow root, which cannot see
  the page's styles, so they fetch `/plitzi-sdk-devtools.css` — a path that exists on a server serving the SDK's
  assets and nowhere else, which left the panel unstyled in a Vite app. The generated `vite.config.ts` serves it
  from `node_modules` in development, so it cannot go stale and nothing is copied into the project.

  **A plugin of the project's own.** `src/plugins/StatCard` is a React component the generated space renders
  through a `custom` element — the one thing about Plitzi a page of built-in elements cannot show, and a project
  with no example of it leaves people assuming the catalogue is the ceiling. A plugin's props ARE the hosting
  element's attributes, so a data source pointed at that element later reaches the component with nothing in
  between; it renders `RootElement`, so the element's id, classes and authored CSS land on what it draws. Server
  mode registers it with `action: 'compile'` and activates it through the deployment's `pluginNames` — registering
  a plugin says it exists, the deployment says which ones a space renders with, and leaving the second half out
  renders "Custom Component … Not Found" with no error anywhere. The blank space in `@plitzi/sdk-authoring` is
  unchanged: `blankSpaceSource({ plugin })` adds the host element only for callers that carry a component to fill
  it, because the platform authors new spaces from the same declaration and hosts nobody's plugins.

  **`render()`'s third argument takes a component, not a decorated one.** It asked for `ComponentPlugin` — the type
  carrying `type`, `assets`, `origin` and `content`, all of which `App` stamps on itself from the keys of that very
  object. Nobody registering a component of their own could satisfy it without a cast, which is also why
  `<Sdk.Plugin component>` already declared the plain one.

  **Prettier and ESLint in the generated project**, configured rather than mentioned: type-checked rules scoped to
  the files a type checker can see, Prettier owning layout, and `eslint-config-prettier` last so the two do not
  argue on save. `lint` and `format` are scripts from the first commit, which is the only moment a repository's
  style is cheap to decide.

  **`render()` now returns `{ unmount }`.** A second `render()` into the same element used to create a second React
  root over the first: two live trees on one node, neither aware of the other. Anything that re-renders on its own
  needs to take the first one down, and hot module replacement is the case that forced it — a generated client
  project swaps the space module and remounts, so a save updates the page without reloading it.

### Patch Changes

- Updated dependencies [2c89e00]
- Updated dependencies [5aceda0]
- Updated dependencies
- Updated dependencies [9c3292c]
  - @plitzi/sdk-authoring@0.34.0
