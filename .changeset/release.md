---
'@plitzi/cli': patch
---

## Builder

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

- **Tests is new: record a test by using your page.** Press *Record a test* and do what a visitor would. Each step is
  written with the name of what you pressed, and the builder offers what it changed as checks — the page that opened, what
  appeared, a number that moved — a press away. *Check* picks anything else on the page and offers what may be true of it:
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
- **Tests play in the builder again.** Every one failed at its first step, and Tests opened on *Failed*, wherever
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
- **Choose which fields of a CMS reach your pages.** A connector has *Fields sent to pages*: all of them, as until now,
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
