# Tools for building a site with an agent

An agent once rebuilt a real shop — home, a filterable catalogue of 879 products, a product page — from an empty folder
with `npx @plitzi/cli create --mode server --source local`, no account and no MCP, and wrote down everything that got
in its way. About 40 % of its effort went into friction the product could remove. This guide is what came of it: the
tools a project gives an agent (and a person) for building a site in code, what each is for, and why each is shaped
the way it is.

How to write a space is the `plitzi-authoring` skill (`packages/sdk-authoring/skills`); every command is in
[`apps/cli/README.md`](../../apps/cli/README.md). This page is the reasoning behind them.

**What a space is, authoring answers; the CLI asks it**. The CLI is general — commands any
project and any run use, never one shaped for one case — and it stays with the agent as it works: the loop below, said
at each save. What it needs to know of a space — which page answers an address and for whom (`pageAt`,
`audienceAt`, the router's own decision), which element draws no box (`boxless`), what a flow may not do
(`login-then-leaves`) — is `@plitzi/sdk-authoring`'s, so a builder, the MCP and a self-hoster read the same answer. A
copy of the router once lived in the CLI's `pageFor` and was replaced by it, the same five cases held.

## The loop: author, check, fix, look

| Step | Tool | Answers |
| --- | --- | --- |
| Write | `npm run author` | Whether the space authors: one line when it does, every problem at once (file, line, what to change) when not — and, under the warnings, the suggestions: a shorter way to the same page, with the elements it saves |
| Lint | `npm run lint:space` (`plitzi space lint`) | How the space's source is written, eslint's way, at file:line: files too long, pages in one file, rows of data written in code, colours that are not tokens, CSS copied, a row singled out in a `map`, minted ids, files nothing imports — beside authoring's suggestions at the line that wrote them. `--max-warnings 0` for CI |
| Test | `npm test` (`node --test 'src/**/*.test.ts'`) | The project's modules' own tests, each beside its module — run by `verify` and by a run's every check, so a test left red is said |
| Watch | `npx plitzi space watch --json`, in the background | Every save answered with what it did: the space's changes element by element, the findings and warnings it brought and fixed — or that the space stopped authoring and why. `author` and `lint` without asking, one line an event |
| Upgrade | `npx plitzi upgrade [files\|packages\|skills\|migrations]` | The project brought up to the CLI it has: the CLI's files (replaced where nobody changed them, a diff where somebody did), `package.json` merged, the skills, every change a version made that its source must follow, at its line; `--write` makes it |
| Project | `npx plitzi doctor` | Whether the project the CLI set up is whole, after moving or rewiring files and before a push: where each part lives, packages, the CLI's files and scripts, configs, what Node runs, plugin folders, data files, functions, what its running server says to improve — each problem with its file and fix. Never the space: that is `author`'s. `--fix` repairs the simple ones |
| Repair | `npx plitzi space fix` | The problems — and the suggestions — with a single reading, as a diff of the author's own source; `--write` applies and re-checks |
| Check | `npm run check` (`plitzi page check`) | Whether a page of the running server is whole, in text: elements on screen, overflow, contrast, console, refused requests, failed flows, bindings reading a path their provider's answer lacks, failed providers, rows per list; `--ssr` names what the server's HTML lacks that the hydrated page has |
| Inspect | `plitzi page check --state --element <id>` | What the page holds: its state, every source by name with what each key holds, one element's own state and bindings |
| Look | `plitzi page shot` | A picture of each page named (in `tmp/shots/`, named by page, clip, width and scheme) — `--compare <url>` against another site: each section where it is there, and the texts both have with what each does differently, measured; `--frames` for what moves; a full page has its lazy pictures loaded and its arrivals shown as they end, a sheet pinned over it whole, and in parts too when it is taller than three screens; `--scale` up close |
| Measure | `plitzi page measure`, `page play`, `page outline` | Computed styles in numbers (what an element says of itself — four sides alike as one line, a layer drawn again as `×n`; `--all` the rest, `--only` some; a `::before`/`::after`'s x and y read off Chromium's layout, `DOM.getBoxModel`, as the page has no box of one), an interaction step by step (where each step took the page, what changed), what a page is made of (`--find <word>` for an element by a word) |
| Explain | `plitzi explain <name>` | What an element (and what it writes on its node), a step, a problem code, a style state, a setting or a helper (`bindTemplate`, `motion`…) means, from the catalogues the checks read; any other export of a `@plitzi` package installed, from its published types; a name none of them, what its words describe |
| Start from | `plitzi page import <url or file.html>` | A page the user already has, measured as tokens, an outline, the rules its classes draw (`styles.json`) and lists to write from |

Text first, pictures second. A screenshot costs thousands of tokens and still has to be looked at; `page check` says what is
wrong in a few hundred, and a picture is for when it has said something is.

## Why each tool is the way it is

**The dev server's port.** A server that silently moves to another port breaks `PUBLIC_URL` and every link built from
it, so a busy port is moved only while developing and only when `PORT` was not set — printed, and written to
`tmp/dev-server.json`, which `check`, `shot` and `visual` read. Which server answers is told by `/health`, named
after the space; a port held by another project is refused rather than photographed.

**`plitzi page check` reads the dev tools, it is not a second one.** The panel already shows state, sources and flow runs to
a person. The same data in text is what an agent needs, so the page's dev tools publish it as `window.__plitzi` and
`page check` reads it: the flows that failed while the page loaded are problems on every check, and `--state` / `--element`
print what the page holds. `window.__plitzi.element()`, the panel's **Runtime** tab and `check --element` are one report
(`sdk-dev-tools/src/agentInspector/report.ts`): with what each binding gave the element (`resolved`, worked out from the
sources it sees — what a plugin received, which its template alone does not say), and whether a visitor sees it
(`visible`, `sight`: clipped, under another element, out of the screen, or `taken` — a control drawn over it takes its
press).
The sources it reads are also held to the page: `dataIssues` (`@plitzi/sdk-authoring`) walks every binding of
the page against the answer its provider gave, so a path that answer lacks is said with the keys it has, and a provider
that failed is said once rather than as every element it left empty — and said though everything that reads it is
hidden at that width (a run's check passed a page at 1440 with its lists empty). A failure the page shows — an element
on screen reads the provider's `errorMessage`, `hasError` or `status` — is handled, not a problem: `shownFailures`, said
apart (a page whose purpose is a refusal was failed at every width). A provider that failed on the page server and
was answered in the browser after is a problem too (`server-render-failed`): the SDK keeps why each failed since the
page loaded (`rsc.failures`, `window.__plitzi.serverFailures()`, while developing), so the first paint's failure — logged
on every load — is not lost to the refresh that hid it. What is inside an element the page is not showing
— a `visible` of its own that says no — is not mounted, so `page check` hands those to `dataIssues` (`hidden`) and only their
own condition is read. A list's rows are counted twice: what its source holds (`dataIssues`, before the binding's
transformers) and the copies of its row the page draws, so a filtered list reads `4 of 8 rows`. `sources()` cuts only a
true cycle — a list republishes the array its provider answered — and a row's `{ item, index }`, published under its
list's name, never stands in for the list's `{ items }`. The dev tools' own badge and panel carry
`data-plitzi-devtools` and are hidden while `page check` and `page shot` look — what they report is the page a visitor gets.

**`plitzi space fix` edits the author's source, not a copy.** Every fix `fixSpace` makes says its change in the spec's own
words (`FixChange`); `planFixes` places it at the line and column of the call that wrote the element; the CLI edits only
literals there, with the project's own TypeScript and formatted with its own Prettier. It shows a diff by default.
`--write` keeps the edits only if the space, authored again in a fresh process, has every fix gone and no problem added
— a fix that would add one is put back and said. Anything that needs a decision stays a message with where it is.
A suggestion is planned the same way where it has one reading: `content-attribute` moves a button's or a link's
children — its words and an icon, written as plain `text(…)` and `fontAwesome({ icon })` — to its own `content` and
`icon`, keeping the words as written (`entry.label` stays an expression) and taking out an import it left unused; a
child with an id, options or a class of the space's own stays, said.

**`plitzi page import` reads only a site that is the user's.** Its risk is reuse of somebody else's site, so it carries no
words — tokens, the outline of the blocks with their layout per breakpoint, the rules each set of classes draws
(`styles.json`), the repeated lists as JSON rows to replace, screenshots, and `IMPORT.md` saying what was not carried
over — and it opens a page only when the user has shown the site is theirs: an `.html` file of this machine (served
from its folder on 127.0.0.1 while measured, nothing above it) or a host that resolves to this machine, asking
nobody; or, with `--account`, a verified domain of one of their spaces that covers the host (the `_plitzi` TXT
record, asked of the platform with `GET /account/domains/covering`, signed in). The account is reached only when that
flag asks for it — a local project otherwise reaches none — and the skill tells an agent to run `page import` only
when the user asks, and to ask before `--account`. A domain of the platform's own (`*.plitzi.app`) proves
nothing and is never proof. The dark values of the colours are read where each light colour was seen, not paired by
rank.

**`shot --compare` says why, not only how much.** A percentage alone sent an agent measuring both pages by hand with
scripts of its own. So the comparison loads every lazy picture on both sides before taking them (`loadImages`: eager,
the page walked once for loaders that react to the scroll), unrolls the pane the SDK scrolls in so the whole page is
in the picture (`unrollPage`, the viewport untouched so `100vh` stays one screen), aligns each section of this page with where the same rows
are on the other (`alignPictures`, over row profiles — a page 400 px longer is said once, with the section where the
drift starts, instead of every section under it differing), and pairs the texts both pages have (`pageTexts`,
`compareTexts`): font size, weight, line height, colour, padding, radius, box, and position less the drift of the
section around it. All of it is `@plitzi/sdk-authoring`, for a suite to use as well.

**What a page tool prints is read again on every turn after it.** An agent's context holds each answer to the end of
its task, so a page tool says what is acted on first and the rest on asking: `page measure` an element's own values (its
initial and inherited ones counted, a data URI by its kind and size — whole, a measure ran to tens of thousands of characters), a tall
page's picture in parts a model reads at their size rather than one shrunk to 97 px wide, a look's reasons once each.
`page play` says an element read again as it was `as before`, an action's answer under its step (clipped), and runs an
action at the first width alone — a designer's two widths made two rooms; `task look` names its pictures' folder once; `task show
--full` holds as many diffs whole as one answer does (12k characters, `LARGE_OUTPUT`), the rest a file at a time.
`page check --state <names>` holds only the sources and state keys named (one source's answer was 50k characters of
every one) — a source named by its element's id too (`storms-feed`), and a name nothing on the page holds a problem of
the check, with the names there are (`state-unheld`); `page play` says the state it starts from once (`given`) and then
only what each step changed, fails when a step sets off a flow that fails, and keeps an `action` step's answer whole in
`--json`; `--read 'a b c'` splits by spaces as by commas, and says what a plugin's bindings gave it (`resolved`). `--expect
id~Text` in mixed case holds the words as the space wrote them, whatever capitals a stylesheet sets; `--sight` and
`--expect` read a control another control is drawn over as not seen (`taken`: its press goes there). A press that times
out on a page still settling is tried once more, and one that still fails names what was over it. `task show <task>
<files…>` takes several files; `page measure`'s readings carry `box` in numbers; `page measure` says the viewport it read at, takes a positioned box's `top|right|bottom|left`, and says an
element the space authors with no box of its own (`boxless`, a provider) as one — never "not drawn here" with guesses.
What a browser runs on the page (`page.evaluate`) is self-contained, and tried with the built CLI: tsx wraps a named
function in `__name`, which a page has not. Node 24's undici sets a socket's type of service on every request, and on
macOS that throws from a socket's event (`setTypeOfService EINVAL`) and ends the process: the CLI makes it best effort
(`bestEffortTypeOfService`, `apps/cli/src/http/`) before anything runs.

**One visitor, one way into a page.** Every page command — `page check`, `measure`, `play`, `outline`, `shot`
— and `task look` take the visitor's flags from one group (`withVisitorOptions`, `commands/register/options.ts`: `--as`,
`--guest`, `--timezone`, `--presence`, `--fresh`, `--clock`, `--block`, `--hold`, `--autoplay`, `--storage`, `--url`) and open the page
through one module (`commands/page/visit.ts`): `visitorBrowser` resolves who reads and starts the browser, `prepareVisit`
makes the page ready (its view, the browser's conditions, others' pictures stood in for, signed in first),
`openVisit` opens it as a visitor's browser reads it. `task look` hands the flags on to the commands it runs
(`visitorArgs`). A new page command takes the group and opens through the module — never an opener of its own (four
of them took four different parts of the visitor). **One vocabulary of steps:** `--steps` is parsed and played by
`actingSteps`/`playedOn` (`shot/steps.ts`); `page play` plays it step by step, `page shot` pictures it, `page check`,
`measure` and `outline` play it before they read — no picture there, and another account's (`as …`) only where the
command keeps other visitors' pages. A step `at <widths>` is played or passed over by the window's width as it is
played (`actStep`), so `page measure` plays its steps again at each width when one is (it reads a page played once,
resized, otherwise). The other side of `--compare` is one address rule (`otherPageAt`,
`shot/remote.ts`).

**A page for signed-in visitors is read as one.** A page that sends a guest away — to the sign-in — is read again
signed in as the project's account (`PLITZI_CHECK_USER`, its password in `PLITZI_CHECK_PASSWORD`) by every page command
(`signInWhereSent`, `check/account.ts`), said once on stderr; `--as` names another, `--guest` keeps the guest's view
(`task look` finds the pages that redirect with one). A page that shows a guest a panel of its own, without sending it
anywhere, is read as a guest. **Another person's steps:** `as <account> <step>` plays a step on a page of that
account's own (`shot/visitors.ts`), and `action <id> [json]` runs one of the space's actions as the page's visitor — the
server's data put in the state a check needs. **A save that did not author** leaves the project's server serving the
last space that did: `/health` says why (`spaceStale`), and every page command says it before what it read.

**`--scheme` is the space's theme.** The machine's preference loses to a space whose default is dark, as it would for
any visitor. So `page check` and `page shot` set the `theme` cookie a visitor's toggle writes (`openProjectPage`) when a scheme is
asked for, and otherwise picture the space's default and name the file by the theme the page was painted in.

**Shorter authoring changes nothing in the documents.** Breakpoints per property, camelCase CSS keys, `tw()`, `tokens()`,
typed sources (`source()`), `scope()` for helpers that run more than once — each is accepted beside the form it
shortens and writes the same document. A compound element is written with its parts (`carousel()` writes its own
track); one written without them is refused (`part-missing`).

**Where each part lives is checked once, and said by three.** Nobody reads `.plitzi/README.md` before writing a plugin
folder: they make `src/plugin/Card/`, put the component in `Card.tsx` and no `index.ts`, drop `.env` into `src/`. Each
of those used to be silent — the server registered a folder it could not build and failed later in esbuild's words, or
read no folder at all — so the project half-worked. `checkProjectLayout` (`@plitzi/sdk-shared/project`, pure file
system, no import of the project) is the one place that knows where the CLI puts everything; the server runs it at
boot, `projectAuthoring()` before authoring, and `doctor` in its `layout` area, so the three say the same sentence and
nothing reads what the others refuse. Every error is listed at once, never the first; each names the file, what is
wrong, what to do and the command, and asks about a near miss (`src/Plugins/` works on a macOS disk and not on the
Linux it is deployed to, so names are read as they are written, never looked up). The fixes with one reading are data
(`autofix`: a move, a copy, a file written), made only by `doctor --fix` with the move machinery the older layouts use.
`space lint` does not repeat them — one line that there are some, pointing at `doctor`. While `start:dev` runs, a plugin
folder added broken is said in the terminal and the server goes on: a project half-written is the normal state while
writing it.

### `space watch`: told, in deltas

An agent's loop was edit, `author`, `lint`, read both reports whole, find what moved — a few thousand tokens a save to
learn that one attribute changed. `space watch` answers each save with that difference alone, as `--json` lines an
agent's harness turns into one notification each (Claude Code's `Monitor`; any harness can read the lines of a
process it started). Its shape follows from that:

- **Each pass is a process of its own** (`plitzi space watch-pass`, hidden): the modules of `src/space/` are imported,
  and Node answers a second import of a file with the copy it loaded first. The pass reads the space as `author` does,
  and `space lint`'s findings through the same `spaceFindings` — one reading, two commands.
- **Deltas, never the report again.** A finding is the same one when only its line moved (`code`, file and message are
  its identity), so an edit above it is not "one fixed, one new". The space's changes are `spaceEffects`, the reading
  `element edit` checks its own edits with. After a refusal the next good pass is read against the last pass that
  authored, so fixing a typo is not "every element added".
- **Not pages.** The project's server restarts on the same save, and nothing says when it serves the new space; a
  check run then would read the old one or none. `page check` stays the command for a page.

The space on Plitzi has the same need from the other side — a person editing in the builder while an agent works — and
the same kind of answer: [activity](./activity.md), a cursor and a wait.

## Built for the smallest model that does the work

A smaller model and a smaller context always cost less — down to the point where the agent starts to fail, invent
names or go the long way round, and no further. That point is not chosen: the agent benchmark measures it
([`bench/README.md`](../../bench/README.md) § Agents), and it moves every time a tool takes reasoning off the model. So
the tools carry the work a rule can do, and every surface an agent reads is held to these:

- **A fixed start budget.** What a session loads before its first action has a ceiling held by a test: the MCP's tool
  listing (`apps/mcp/src/modules/mcp/e2e/connector.test.ts`, every raise said in its comment) and each skill's core
  (`skills.test.ts`: a `SKILL.md` is a routing table and the rules that go wrong most; the rest is in references, one
  subject each).
- **Intentions first, operations on demand.** The common work is a tool with few parameters and closed values
  (`plitzi_set_attributes`, `plitzi_set_classes`, `plitzi_bind_attribute`, `plitzi_place_component`, `plitzi_add_page`;
  `plitzi element where` and `plitzi element edit` on a project). The operations stay for what no tool foresaw — their
  schema listed once, by `plitzi_apply`, and one at a time through `plitzi_describe_operation` — so a larger model
  never does worse.
- **Closed vocabularies.** A value from a known set — an element type, a slot, a state, a class the space has — is an
  enum or a list the tool answers with, and anything else is refused naming the nearest. A model never asked to
  recall a name cannot invent one.
- **A mistake costs one round trip at most.** Prevented where it can be (the enum), absorbed where it has one reading
  (`'Heading'` for `'heading'`, said as a warning — authoring corrects aloud, never silently), fixed in one retry where
  it does not: every problem at once, each with the corrected call. A batch refused again is told that sending it
  once more will not change the answer — change what the errors name, or ask the person — and a third refusal says to
  stop (`repeated`): a model is not trusted to notice it is going round in circles. It is run all the same: what
  refused it may have been put right meanwhile (a plan, a page a colleague added).
- **A write proves itself.** Every tool that changes the space answers with the check of what it changed, so "done"
  is the check being clean, never the agent saying so.
- **Bounded, and ending with the next step.** Every output has a ceiling and a cursor for the rest, so none overflows a
  32k window, and names the command that comes next, so a small model follows a path instead of planning one.
- **Text first.** `plitzi page check` and the MCP's check are enough on their own; a picture is an extra, for the
  models that see.
- **Computed when asked.** Where an element is written, what a page holds, what a type is (`plitzi explain <name>`,
  from the `.d.ts` the project installed) — read at that moment, never written down, because people move code.
- **One reading, everywhere.** Each job has one tool, a name says its verb and object, a parameter never changes
  meaning by default, and an input that could mean two things is answered as one and says the other.
- **Less context is not less correct.** What a small context leaves out is one call away and named where it was left
  out — never simply absent, which is what makes a model guess.

A change to what an agent reads or calls enters when the benchmark says no configuration at or above the floor does
worse and some configuration pays less for the same result. The benchmark spends tokens, so it runs at milestones;
between runs, what is free to measure — a listing's size, a skill's budget, a refusal's shape — is held by tests.

## Left open

- **The floor is a context, not yet a model.** The first baseline ran Opus 5.5 alone (`bench/README.md` § The first
  baseline): the rungs below it — Sonnet, Haiku, an open model through Ollama — are what say how small a model the
  tools let do the work, and which tool the next one is.
- **The intention tools' catalogue** grows or shrinks by what those models fail at, not in advance.
- `plitzi page import` measures one page. A site of many pages is many imports, each into its own `--out`.
- What `page import` cannot read stays in `IMPORT.md` for the author: text, scripts, fonts not on Google Fonts, the states
  of a stylesheet of another origin.
