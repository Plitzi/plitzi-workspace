# Data and visibility

## Bindings

```ts
heading({ from: 'posts.title' })                                                  // the element's main attribute
text({ from: 'stats.data.total', as: "{{ source|number_format(0, '.', ',') }} views" })   // through a template
text({ from: 'products.item.price', as: 'price' })                                // a format of the space's, by name
image({ alt: '', bind: { alt: 'posts.title' }, from: 'posts.cover' })             // `bind`: the other attributes
container({ bind: [bindTemplate('width', 'state.xp', '{{ source / 10 }}%', { category: 'style' })] })  // a style
text({ bind: [{ to: 'content', source: 'posts.title', when: { … } }] })             // full form: anything else
```

`from` binds what the type shows — a text's, heading's, paragraph's or button's `content`, an image's `src`, a link's
`href`, a list's `items` — and leaves it empty until the data answers. `as` shows it through a template (`source` is
the value), or a format the space names once in `formats: { price: "{{ source|currency('USD') }}" }` (the
`currency` and `percent` filters). `bind` is for every other attribute. **Its map takes a source's name, nothing else**
(`bind: { alt: 'posts.title' }`): a template is `bindTemplate` in the array — `{ source, template }` is `visible`'s.
`bindTemplate(to, source, template, { category?, returns? })` is the computed attribute — a template over the value
at `source`. `returns: 'value'` hands over what a single `{{ expression }}` evaluates to instead of its text: a list's
`items`, a number, a flag (see [lists](lists.md)). `plitzi space lint --fix` moves the main attribute out of `bind`,
and a plain array into the map.
A colour from data binds a custom property — `[{ to: '--who', source, category: 'style' }]` — that the class reads
(`var(--who, var(--muted))`); a value with `;` or braces is not written.

**A source names the id you gave the element** — `'posts.title'`, `'postList.item.cover'` — and the prefix is
completed from what the element publishes (`apiContainer_posts`, `list_postList`; a `form` publishes under
`apiContainer`). A name nothing answers to, or a prefix that does not match, is refused.

**Inside a template the name is spelled in full** (`{{ apiContainer_stats.data.total }}`): only a `source` is
completed, so the short name in a template is refused.

An element re-renders when anything it reads changes. The globals are `variables`, `navigation` (`routeParams`, `queryParams`, `origin`, `currentPageId`,
`pending` / `pendingLocation` while a link waits for its page's server data),
`auth` (who is signed in, `status` while that is being found out), `state` (what flows wrote), `theme`
(`mode`, `resolved`), `host` (the `hostData` an application embedding the space hands the SDK) and `computed` (below).

## Values computed once

A value many elements show — a score, a level, a count of what the visitor picked — is declared once on the space and
read everywhere as `computed.<name>`, instead of repeating its expression in every binding:

```ts
export const space = {
  …,
  computed: {
    xp: '{{ (state.favourites|length) * 10 + (state.runs ?? 0) * 5 }}',
    level: '{{ computed.xp // 100 + 1 }}'
  }
};

text('', { bind: [bindTemplate('content', 'computed.level', 'Level {{ source }}')] })
```

A computed value reads the globals (`state`, `auth`, `navigation`, `variables`, `theme`, `host`) and the ones declared
above it — not an element's source: bind that on the element. One `{{ expression }}` gives its value (a number, a
list); anything else gives text. `authorSpace` refuses a name read before it is declared.

## Providers

```ts
apiContainer({ id: 'orders', query: '{{apiUrl}}/orders', credentials: 'include', children: [ … ] })
apiContainer({ id: 'board', runtime: 'server', action: 'queue-board' })          // resolved before the HTML
```

- A provider's source is readable by its **descendants** only. Wrap what reads it; a sibling cannot see it.
- It publishes its answer plus `isLoading`, `isEmpty`, `hasError`, `errorMessage` — bind a state to those, not to
  guesses. A `query`'s body is `data` in **either runtime**: moving a provider to the server changes no binding. A connector publishes `records` (or `record`). **An action publishes its output (its last step's return)
  at the root**: `apiContainer_board.columns`, never `.data.columns` (warned `action-output-path`).
  `isEmpty` reads what arrived: a `query`'s body when it is missing, `null`, `''`, `[]` or `{}`; a connector list by
  its `records`; a `singleRecord` provider by its `record`. It is also true before the first answer, so pair it with
  `not isLoading` for an empty state.
- A query that depends on state is a binding on `query`; it answers `''` (and fetches nothing) until the state exists:
  `"{{ source ? apiUrl ~ '/workspaces/' ~ source ~ '/stats' : '' }}"` with `source: 'state.workspace.id'`. A server
  provider's bound `input` (`bindTemplate('input', 'state.c', '{{ { country: source } }}', { returns: 'value' })`)
  asks again on every change; `reloadApi('p', { … })` asks once.
- An action is handed the page's route and query params as input (`r/:room` → `input.room`), with the element's
  `input` laid over them: a key the `input` leaves out still comes from the address — on `/orders?status=open`, an
  `input` of `{{ { } }}` still sends `status: 'open'`, and a test that empties the `input` proves nothing of it. A
  written `input` is sent as is: a `{{ }}` in it is refused (`template-in-value`) — bind it.
- `isLoading` is true while it is asked again, in either runtime. A newer ask drops the older one; `cancelApi('p')` is a
  STOP: what is shown stays.
- **`when` makes it wait** (a rule group over sources: `auth.isAuthenticated`, `roomData.found`): it asks nothing
  until it holds. The page server holds a server one's too — reading `navigation`, `auth` and the server providers it
  names — and the browser asks it once it holds there; one on `state` is resolved regardless (`server-when-unknown`).
- `runtime: 'server'` is resolved by the page server, unless a space says `rsc: { enabled: false }` (mock data).
  Only a page and its layouts are resolved — never inside a component: keep the provider on the page and hand the
  component its rows as a prop ([recipes/server-data.ts](../recipes/server-data.ts)).
- A server provider's `query` is read by the page server too, so the page arrives with it instead of filling in after
  load: a path of the space (`/data/…`) or another site's address (`https://…`, asked with GET and the headers it
  declares — never the visitor's cookies, never a private address the deployment does not name as its own). Its
  template may read the space's variables and `navigation` (`'{{ apiUrl }}/posts/{{ navigation.routeParams.id }}'`);
  bound, over a `state` or `auth`, with the visitor's cookies or another method it is the browser's alone
  (`server-query-unresolved`): an `action` takes that as its input. What the server reads rides in the page's HTML: a
  file of megabytes the page draws (a map's geometry) stays a browser `query` with `cache: true`.
- **How long the page waits** for a server provider: up to 500 ms (the server's `rsc.deferAfterMs`); one slower is
  sent after the page, the browser asking for it — loading (`isLoading`, its `loadingSlot`) until it lands, still
  resolved on the server. **`defer: true`** never waits — for what is slow and can wait (a count read from another
  site, a report); **`defer: false`** always does — what a search engine must read in the page. What the page's title
  or `notFound` reads is always waited for; a deferred one there is refused (`page-template`, `not-found-in-browser`),
  and one read by a provider the page waits for is waited for anyway (`deferred-awaited`).

### Typed by a sample

`source('site', home)` types a provider's source from a sample of its answer, so a misspelt path is a type error —
see [typed-sources.md](typed-sources.md).

### Data in a project with no backend

Content lives in JSON files read like any API — `apiContainer({ id: 'catalog', query: '/data/games.json', children:
[ … ] })` — so a real endpoint later changes one `query`. `mockData` is only what the BUILDER shows. Say demo is demo.
Records written inline (`inline-records`) move to such a file, drawn by one `list`.

- **Server project:** `src/data/games.json` answers `/data/games.json`, read by the server, never served. The provider
  is `runtime: 'server'` (the page arrives with it); a browser one is refused (`server-data-in-browser`).
- **No server:** `public/data/`, fetched — public.

**`public/` is on the internet**, and so is everything the space's documents hold (pages, variables, attributes,
`mockData`) and what a provider reads into a page: never a secret, a key or data only some visitors may read. A secret
is a credential an action or connector names; data for some visitors comes from a server action answering only what
is shown, its `access` checking who asks.

### Live, cached, refreshed

- **Live:** `refreshSeconds: 15` asks again on its own (either runtime), paused in a hidden tab, never overlapping:
  queues, feeds, status boards.
- **Cached:** `cache: true` (`staleTime`, 30 s) shares an answer between providers asking the same.
- **Refreshed by writes:** a `webHook` that is not a GET refreshes every request to its own site by default
  (`invalidateQueries: 'origin'`); a `runServerAction` refreshes everything (`'all'`). Narrow it with
  `'elements'` + `invalidateElements: ['orders']`, or stop it with `'none'`.
- **Say `'none'` when a refresh would move the page on** — one that leaves on an answer, mid-form.

## Visibility

What the page's own data or state shows and hides. What a person switches on (a beta, a rollout) is a
[feature flag](feature-flags.md): gated off, an element is not rendered at all.

```ts
container({ visible: 'posts.hasPosts', … })     // shown while true
container({ visible: '!posts.hasPosts', … })    // its inverse
modalContainer({ visible: false, … })           // starts hidden; a flow opens it
```

**An element is visible by default.** Which way its condition flips decides how it is written:

| The logic… | Example | Write |
| --- | --- | --- |
| reveals it: hidden until the data says so | empty state, "get started", admin-only panel, error note | `visible: 'src'`, or `visible: false` + a computed binding |
| hides it: shown unless a flag says otherwise | sidebar labels until the sidebar is folded, a banner until dismissed | `visible: '!state.folded'` — on screen while nobody has set it |

`visible` starts the element **hidden**, and it appears when its data says so. A revealing condition you have to
compute is `visible: { source, template }` — it starts hidden too, and the template's value is read as a yes or a
no: `false`, `0`, an empty text, an empty list and nothing at all are a no, anything else a yes. Write the condition
itself; `? 'true' : 'false'` is not needed:

```ts
container({
  id: 'first-steps',
  visible: {
    source: 'stats.data.totals',
    template: '{{ source and not (source.spaces > 0 and source.published > 0) }}'
  }
})
```

Rules for a condition's template:

- **A visibility binding written by hand in `bind` keeps the element on screen until it answers** — a flash for a
  condition on data (`condition-starts-visible` warns); `visible` starts it hidden.
- **A hidden element stays in the DOM** (`plitzi-component--hidden`), its subtree mounted — a hidden channel stays
  joined, a hidden provider still asks. `loadStrategy: 'visible'` mounts what it holds only while shown (`'lazy'`: from
  the first time; modals do): for a heavy panel usually hidden, or a container wrapping a channel or provider to stop it.
- **Once its source has a value, the answer is a yes or a no**: `false`, `0`, `''` and an empty list hide it,
  anything else shows it.
- **While its source has no value, only a definite answer is written.** `!source` is `true` — shown; a template's
  `'true'` or `'false'` is written as it says. A plain source, or a template that answers nothing (`''`), writes
  nothing: the element stays as it started — hidden for `visible`, shown for a binding written by hand.
- **So a hiding flag is `visible: '!state.folded'`** (or a binding with no `visible`): on screen before anybody has set
  it.
- **Hide the element itself**, not inside a wrapper left shown: an empty wrapper still takes a slot in its parent's
  `gap`, a hole in the page.

### Loading, empty, error

A provider renders nothing inside it until its first answer. A skeleton of what is coming is a child named by its
`loadingSlot` — `apiContainer({ loadingSlot: 'catalog-skeleton', children: [container({ id: 'catalog-skeleton' }),
…] })` — shown alone until then and gone after (`loading-slot-unknown` if no child has that id). So a provider goes
around the section that needs it, never around a layout's slot: there every page would wait on it.

Four states, and each has its own element:

| State | How to tell |
| --- | --- |
| Loading | `apiContainer_x.isLoading` — or simply nothing: every condition is hidden until data arrives |
| Empty | the answer ARRIVED and is empty: `{{ source is defined and source is empty }}` over the list |
| Error | `apiContainer_x.hasError`, never as "not found" (`failure-unsaid`) |
| Data | the list itself |

`visible: '!provider.data.items'` is NOT an empty state: before the answer, `!undefined` is true and "Nothing here yet"
shows on every load. Test for "arrived and empty" (`is defined and … is empty`), or bind to `isEmpty` together with
`not isLoading`.

## Never ask the data for an opposite

Both sides of one question are `visible: 'x'` and `visible: '!x'`, never a `notX` in the answer — `!` reads `"false"`
and `"0"` as false. A three-state condition still belongs where the data is made.

## State that outlives a reload

`keepState`, what is never kept, and what the first paint needs from it — see [kept-state.md](kept-state.md).
