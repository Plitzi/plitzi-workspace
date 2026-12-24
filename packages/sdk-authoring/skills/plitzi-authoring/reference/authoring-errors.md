# When `authorSpace` refuses, warns or suggests

<!-- Generated from AUTHORING_CODES (src/schema/codes/) by `yarn generate:authoring-errors`. Do not edit. -->

Search this page for the code in brackets — `[class-and-css]` — rather than reading it whole, or ask for one:
`npx @plitzi/cli explain class-and-css`.

`authorSpace` reports everything it cannot write in one run, as a `SpaceRefusedError` whose `refusals` each carry
a `code`, the line of your code that wrote the element (`src/space/pages/home.ts:417`) and the nearest named element
(`"store-footer" › container[1]`). **Do what the message says.** Never cast past a check, silence it, or move the
logic into a plugin to avoid it — the check exists because that declaration renders something other than what it says.

The one exception is a TEST fixture whose subject is the break itself — how the runtime copes with a document no author
would write. It names that break, and only that one: `authorSpace(spec, { allow: [{ code, element, why }] })`. See
[testing](testing.md#spaces-written-for-a-test). A space anybody visits never has an `allow`.

More on a topic: [templates](templates.md), [feature flags](feature-flags.md), [accessibility](accessibility.md),
[components](components.md), [flows](flows.md).

## Refused

The space is not written until these are fixed.

| Code | What was wrong | Write instead |
| --- | --- | --- |
| `action-step-params` | a step with no params in an action whose ways in declare different inputs | the step's params |
| `action-without-entry` | an action with no way in, so nothing can start it | a `trigger` — `{ type: 'call', access }`, or `render`, `webhook`, `custom`, `schedule` |
| `action-without-steps` | an action with no steps | the steps it runs |
| `active-when-constant` | an `activeWhen` condition that reads nothing — always or never true | name what it depends on: `'{{ list_dots.index == state.slide }}'` |
| `ancestor-not-class` | an ancestor condition keyed by something that is neither a class name nor `'>'` (the parent) | `[card.name]` for a `styles()` declaration, or `'>'` for the parent whatever it wears |
| `ancestor-shape` | an ancestor condition given keys other than `css`, `states` and `variants` — `pseudos` (an ancestor's rules reach the element, never its `::before`/`::after`) or `conditions` — which were dropped without a word | for `pseudos`, a custom property the ancestor's state sets — `ancestors: { [card.name]: { states: { hover: { '--fill-opacity': '1' } } } }` — read by the class's own pseudo-element: `pseudos: { before: { css: { opacity: 'var(--fill-opacity, 0.6)' } } }`; for `conditions`, the condition on the class's own `css` — `conditions: { 'motion-reduce': { css: { transition: 'none' } } }` |
| `anchor-duplicate` | one anchor on two elements of the same page (layouts included) | rename all but one |
| `anchor-in-row` | a link to an anchor drawn in a list’s rows — each row’s is named after its row, so the link lands at the top | link to one row’s (`hash: 'answer-<row key>'`), the list’s own anchor, or one outside it |
| `anchor-invalid` | an `anchor`, or a link's `hash` or `#…` `href`, that is not lowercase letters, digits and `-` | `anchor: 'plans'`, `hash: 'plans'` — no `#`; a heading's anchor drops its number (`1. The plan` is `the-plan`) |
| `anchor-missing` | a link whose `hash` — or `href: "#plans"` — no element on the page it goes to carries: it would land at the top, or go nowhere on its own page | the anchor the message lists, or give the section that `anchor` — the element's own, never an attribute |
| `anchor-no-tag` | an anchor on an element that renders no element of its own | the anchor on the element around it, or `subType: 'div'` on the provider |
| `anchor-repeated` | an anchor inside a component — it would be in the page once per instance | the anchor on the element around the instance (in a list row, an anchor is the row’s own: that one is fine) |
| `as-without-from` | `as` with no `from` — `as` is how the source `from` names is shown | `from: 'products.item.price', as: 'price'` |
| `attribute-kind` | text where a flag or a list is read | `disabled: true`, not `'true'`; `items: [ … ]` |
| `attribute-value` | a value outside the attribute's list (`subType: 'h7'`) | one of the listed values |
| `binding-category` | a binding `category` that does not exist | one of the categories it lists |
| `binding-shape` | a binding with no `to` or no `source` | `bind: { content: 'posts.item.title' }`, or `bindTemplate(to, source, template)` |
| `binding-source-out-of-scope` | a source read by an element that is not inside the element publishing it | move the element inside it, or share the value through `state` |
| `binding-source-unknown` | a binding whose source names an element that does not exist, or with its prefix written wrong | the id of the element that publishes it, written alone — the prefix is filled in |
| `binding-style-target-unknown` | a `style` binding onto something that is no CSS property — the category writes inline CSS, so it lands as `style="base:…"` and styles nothing | a property (`'background-color'`) or a custom one its class reads (`'--who'`); a class is switched in `initialState` at `'styleSelectors.base'` |
| `binding-target-unknown` | a binding onto an attribute the element does not have — the value arrives and nothing shows it | one it lists (`content`); to follow data with a class, `variantFrom` |
| `callback-key-unknown` | a `setState` / `toggleState` on an element writing a field it does not have | an attribute it lists, or for `category: 'state'` `visibility` / `styleSelectors.<selector>` |
| `callback-not-answered` | a step sending an action the target element never answers to | the element that answers it; for a plugin, `declaredCallback(declaration, 'reset', { on })` |
| `channel-declaration` | a channel whose pattern or access the server cannot read | what the message says: `{ access: { mode: 'public' } }`, a pattern like `room:{id}` |
| `channel-grant` | a topic of a private channel opened with no grant to it | the grant the message names, or a public channel |
| `channel-topic` | a `channel` element with no topic | a topic a channel of the space covers |
| `children-in-leaf` | children on a type that renders only its own attributes (`heading`, `text`, `image`…) | a `container` — for a heading made of parts, `container({ subType: 'h1', children })` |
| `class-and-css` | an element wearing a shared class AND `css` or `states` of its own — it has one base selector | the rules on top of the class: `class: [card, { opacity: '0.5' }]` — or into the class |
| `class-and-selector` | an element with a shared class and a `selector` of its own | drop one: a shared class IS its selector |
| `class-conflict` | two different declarations for one class name | rename one, or make them agree |
| `class-listed-under-other-name` | a `styles()` declaration listed in `classes` under another name | list it under its own name |
| `class-undeclared` | a class name the space does not declare | declare it in `classes`, hand the `styles()` declaration itself, or write the rules with `css` |
| `component-duplicate` | two components with one id | a name each |
| `component-id` | a component whose `id` is not a name it can be placed by | a letter first, then letters, digits, `-` and `_` |
| `component-undeclared` | an instance of a component the space does not declare | the id it suggests, or declare it in `components` |
| `computed-name` | a computed value whose name a template cannot read as `computed.x` | letters, digits and `_` |
| `computed-not-template` | a computed value that is not a template | `'{{ state.x * 2 }}'` |
| `computed-reads-element` | a computed value reading an element's source — no element is around the whole space | compute it from the globals and the variables, or bind it on the element |
| `computed-unknown` | a computed value read before it is declared, or never declared | declare it in `computed`, above the one that reads it |
| `condition-field-unpublished` | a `when` asking a step of its flow for a key it never publishes — `whenSucceeded` / `whenFailed` on anything but `runServerAction` | a key the step publishes (`explain <step>`): after `authLogin`, `when({ field: 'signedIn.ok', operator: '=', value: true }, …)` |
| `condition-operator-unknown` | a `when` rule whose operator is none of Plitzi's — `equal` for `=` — so it holds for nothing | an operator a rule compares with: `operator: '='`, `'!='`, `'notEmpty'`, `'contains'`… |
| `condition-short-source` | a step's condition reading an element's source by the element's id alone — `roomStats.locked` — which reads nothing | the source named in full, as a template names it: `apiContainer_roomStats.locked` |
| `condition-template` | a `when` rule with a template in its field or value — `value: '{{ list_genres.item.id }}'` — compared as that text, so it never holds | a path: `field: 'state.picks'`; another path as the value, `value: 'list_genres.item.id', isBinding: true`; an expression, a computed value |
| `controls-other-row` | a button's `controls` naming an element a list draws in its rows, from outside that row | the button in the same row as what it shows and hides, or `controls` naming an element outside the list |
| `controls-unknown` | a button's `controls` naming no element of the space | the id of the element it shows and hides: `controls: 'faq-answer'` |
| `countdown-to` | a `countdown`'s `to` that is not an instant with its offset — never read, so it counts to nothing | `to: '2026-12-01T09:00:00Z'` (or `+01:00`); empty inside a `timeWindow` to count to its `endsAt` |
| `css-property-twice` | one property written twice in a rule set — `paddingTop` beside `'padding-top'` — so one would silently win | keep one |
| `css-property-unknown` | a CSS property outside Plitzi's style vocabulary — the properties the builder's style inspector edits: a typo, or standard CSS it does not edit | the property it suggests; standard CSS outside the vocabulary in the space's `customCss`, under the class; a custom property starts with `--` |
| `css-value` | an empty CSS value, or one with `;` or `{}` | one value per property; leave a property out instead of writing it empty |
| `declared-callback-target` | a `declaredCallback` target with a key beside `on` and `params` — read nowhere, so the step runs without it | the value in `params`: `{ on: 'calendar', params: { date } }` |
| `disclosure-summary-control` | a button, a link or a field inside a `disclosureSummary` — the summary is the control: one inside it is a control within a control, which a keyboard and a screen reader cannot tell apart, and pressing it opens the disclosure too | words in the summary (a text, a heading); the button or the link in what the disclosure shows, or beside it |
| `disclosure-summary-first` | a `disclosure` whose first child is not its `disclosureSummary` — the browser opens it by its first `<summary>` alone, and draws "Details" of its own otherwise | `disclosure({ children: [disclosureSummary([…]), …what it shows] })`: one summary, first |
| `element-defer` | a `defer` that is not `true` or `false`, or a `defer` on an element not resolved on the server — only a `runtime: 'server'` one is waited for by the page | `runtime: 'server'` on the provider with its `defer`, or no `defer` |
| `element-ids-target` | a step refreshing containers by id (`invalidateElements`, `invalidateQueries({ elements })`) naming one the space does not have, or one that is not an `apiContainer` | the id of the `apiContainer` whose data the step changes: `invalidateElements: ['posts']` |
| `element-load-strategy` | a `loadStrategy` the element does not take | one of the values the message lists |
| `element-rejected` | an element the schema refused to hold | the problem listed with it |
| `element-runtime` | a `runtime` the element does not run in | one of the values the message lists |
| `element-shape` | an element that is not an object with a `type`, `attributes` and a list of `children` | build elements with their factories — `text(…)`, `container(…)` |
| `element-slot-unknown` | a `slots` key the element type does not have — its class would dress nothing | one of the slots `plitzi explain <type>` lists; the element itself takes `class` |
| `embed-allow-unknown` | an `embed` whose `allow` names a feature a frame is never given — the camera, the microphone, the location: another site would ask for them in this site’s name | only `autoplay`, `encrypted-media`, `fullscreen`, `picture-in-picture`, `clipboard-write`, `web-share` — a video player: `autoplay; encrypted-media; fullscreen` |
| `experiment-name` | by chance, a `variants`' `experiment` that a template cannot read as `experiments.x` | letters, digits and `_`, starting with a letter or `_` — or empty, for the element's own name |
| `experiment-unknown` | a template, a binding or a `when` reading an experiment no `variants` chosen by chance runs | the name it suggests, or a `variants` with that `experiment` |
| `experiment-weight` | by chance, a `variantItem`'s `weight` that is not a whole number from 0 to 100, or variants that all weigh 0 | `weight: 50`; 0 shows a variant to nobody, and at least one has to show |
| `flag-gate` | an element's or a page's `flag` that is not a flag name | `flag: 'newCheckout'`, or `flag: '!newCheckout'` for "only while off" |
| `flag-name` | a flag whose name a template cannot read as `flags.x` | letters, digits and `_` |
| `flag-rollout` | a flag's `rollout` that is not `{ percent, value }` — a whole share from 0 to 100 and the answer it gives | `rollout: { percent: 10, value: true }` |
| `flag-rule-shape` | a flag rule that is not `{ when, value }`, or whose `value` is not `true` or `false` | `{ when: { … }, value: true }` |
| `flag-shape` | a flag whose `value` is not `true` or `false` | `{ value: false, rules: [] }` |
| `flag-undeclared` | a gate on a flag the space does not declare — it reads as off, so the element never (or always) renders | declare it in `flags`, or remove the gate |
| `flag-unknown` | a template, a binding or a `when` reading a flag the space does not declare | the declared name it suggests, or declare it |
| `flow-empty` | a flow with no steps | `[onClick(), setState({ … })]` |
| `flow-shape` | `flows` that is not a list of flows, each a list of steps | `flows: [[onClick(), setState({ … })]]` |
| `flow-without-trigger` | a flow whose first step is not the event that runs it | `[onClick(), setState(…)]` |
| `folder-cycle` | a page folder inside itself | a `parent` that leads to the top |
| `folder-undeclared` | a page, a layout or a folder filed in a folder the space does not declare | declare it on the space — `pageFolders: [{ id: 'docs', name: 'Docs' }]`, its slug starting its pages' addresses — or use the name it suggests |
| `font-invalid` | a font the space cannot load as declared | the field the message names |
| `format-unknown` | an `as` that names no format of the space's `formats` | declare it once — `formats: { price: "{{ source\|currency('USD') }}" }` — or write the template in its place; words the element always shows are its `content`, with no `from` |
| `from-and-bind` | the main attribute bound twice, with `from` and in `bind` | keep `from`, and give `bind` the other attributes |
| `from-without-attribute` | `from` on a type with no one attribute that shows its data (a container, a form) | bind the attribute you mean: `bind: { attribute: 'source' }` |
| `global-callback-module` | a global callback sent to a module other than the one that registers it | the step builder, which knows the module |
| `global-callback-undeclared` | a global-callback step builder naming an action no source declares | one of the actions it lists |
| `global-field-unknown` | a binding, a template or a `when` reading a field `navigation`, `auth` or `theme` never has — `auth.authenticated` | the field it suggests: `auth.isAuthenticated`, `auth.details.username`, `navigation.queryParams.next`, `theme.resolved` |
| `id-invalid` | an id a binding, a template or a test cannot name | a letter first, then letters, digits, `-` and `_`: `'hero-title'` |
| `id-shadows-global` | an element named like a global data source (`state`, `navigation`, `auth`…) | another id |
| `id-taken` | two elements with one id — ids are one namespace for the whole space | a name taken by a page or a layout: a name of its own; a helper called twice: `scope('promos', ref => …)`, every id inside prefixed |
| `keyframes-shape` | keyframes with a name CSS does not accept or the SDK keeps for itself, or a frame that is not an offset | a plain name (`slide-in`), frames keyed `from`, `to` or a percentage (`'50%'`, `'0%, 100%'`) |
| `layout-slot-unknown` | a layout `slot` that is not an element inside that layout | the id of the element in the shell where the body goes |
| `layout-undeclared` | a page or a layout inside a layout the space does not declare | the layout's id, or declare it in `layouts` |
| `list-items-ignored` | a list whose items nothing reads — `source: 'none'` renders its children once | `source: 'controlled'` |
| `list-without-items` | a controlled list with nothing to render | `items: [ … ]` or `bind: { items: 'provider.data.rows' }` |
| `loading-slot-unknown` | an `apiContainer`'s `loadingSlot` that is not the id of one of its children | the id of the child to show until the first answer — `loadingSlot: 'catalog-skeleton'` beside that child |
| `maintenance-page-twice` | two maintenance pages (`type: 'maintenance'`): the server would draw whichever it found first | `type: 'maintenance'` on one page of the space; the others made pages of their own |
| `modifier-count` | more than one set of rules in a class list | one set, after the classes: `class: [card, { opacity: '0.5', 'margin-top': '8px' }]` |
| `motion-invalid` | a `motion` with a preset, a trigger or a timing the page cannot play | `motion: { enter: 'fade-up', on: 'view' }` — the message lists the presets |
| `motion-no-tag` | a `motion` on an element with no tag of its own — nothing to move | the motion on what it wraps, or a `subType` on it |
| `no-pages` | a space with no pages | `pages: [{ id: 'home', name: 'Home', slug: '', body: [] }]` |
| `not-found-in-browser` | `notFound` on a provider asked from the browser — or deferred (`defer: true`), which the browser asks for — so its answer arrives after the page was sent with its status | `runtime: 'server'` and no `defer` on the provider, or `visible` on the page's "not found" part instead |
| `not-found-not-a-template` | `notFound`, a provider's or a page's, that is not one `{{ expression }}` — never `true`, so never a 404 | `notFound: '{{ source.found == false }}'` |
| `not-found-twice` | two 404 pages (`type: 'notFound'`) in the same place — the space, or one folder: the router would pick one, and an address land on whichever it picked | one per place: the other made a page of its own (no `type`, a slug), or moved to the folder whose addresses it answers (a folder's answers its own, the space's the rest) |
| `notifications-shape` | `notifications` with a field it does not have, or a value that is not one CSS value | the field it suggests, or one it lists; one CSS value, like 'var(--card)', '12px' or '500' |
| `og-type-unknown` | a page's `seoType` that Open Graph does not name | `seoType: 'article'`, `'profile'`, `'music.playlist'` — or leave it out, and the page is a `website` |
| `outside-ancestor` | an element that reads the state of an element it is not inside | nest it in the element the message names |
| `page-access` | a page `access` the server cannot keep: no permissions, one that is not a name, or any on a page only for signed-out visitors | `access: { permissions: ['…'] }` with at least one permission name and no `accessLevel: 'public'`, or no `access` for a page anybody may see |
| `page-access-level` | an `accessLevel` that is not one the router reads | one of the values the message lists |
| `page-layout-other-site` | a page — or a layout — of one site of a space that serves tenants, rendered in a layout of the other site, or a page both share in a layout of one | a layout of the page's own site, or one both share (no `tenant`) |
| `page-nav-invalid` | a page's `nav` without a label, with an order that is no number, or on a page with no one address to list | `nav: { label: 'Pets', order: 3 }` on a page whose path takes no param — a page per record is reached from its list |
| `page-route-reserved` | a page under `/fn`, where the space's functions answer | another slug |
| `page-route-taken` | two pages at one address for the same visitors, of the same site | another slug — or `accessLevel` `'public'` on one and `'authenticated'` on the other; in a space that serves tenants, `tenant` `'none'` on the space's own and `'required'` on a tenant's |
| `page-target-unknown` | a link or `navigate` to a page id that does not exist | an existing page id, or a path with its slash (`'/about'`) |
| `page-target-url` | a URL, `mailto:` or `tel:` in a link left in page mode | `mode: 'external'` |
| `page-template` | a template in a page's `seoTitle`, `seoDescription`, `notFound` or a text of its `structuredData` that reads what is not there when the server answers — anything but the page's `runtime: 'server'` providers that are not deferred and `navigation` — or cannot be read | read the record from a provider with `runtime: 'server'` and no `defer` on the page or its layout — `'{{ apiContainer_post.title }} — Blog'` — or words of its own |
| `page-type` | a page `type` that is no type of page | `'page'` (or left out), `'notFound'`, `'maintenance'` or `'unavailable'` |
| `page-type-address` | a 404 page (`type: 'notFound'`), the maintenance page (`type: 'maintenance'`) or the unavailable page (`type: 'unavailable'`) given what only a page with an address has: a `slug`, a `nav`, or the home (`isDefault`) | those left out: it is drawn where the router puts it, at no address of its own |
| `page-without-slug` | a page with no `slug` | `slug: ''` for the home page, its path for any other: `'about'`, `'blog/:slug'` |
| `part-missing` | a compound element — a carousel, a tab container, a dropdown — without a part it renders through | the part the message names, inside it (`carousel()` writes its own track) |
| `permanent-url-invalid` | a space's `permanentUrl` missing, or not a host's label: it is its sub-domain (`<permanentUrl>.plitzi.app`), so one that is not serves nothing | `permanentUrl: 'cafe-lumen'` — 1 to 63 lowercase letters, digits or hyphens, starting and ending with a letter or a digit |
| `prop-missing` | an instance without a prop its component requires | `component('card', { props: { name: … } })`, or bind it |
| `prop-name` | a prop whose name a template cannot read as `props.x` | letters, digits and `_` |
| `prop-type-unknown` | a prop declared with a type no editor offers and nothing checks a value against | one of text, textarea, select, boolean, number, scalar, json, elementIds — words are `text` |
| `prop-unknown` | a prop the component does not declare, handed in or read | the prop it suggests, or declare it: `props: { name: { type: 'text' } }` |
| `prop-value` | a prop handed in with a value its declaration does not take | a value of the declared type, or one of its options |
| `props-outside-component` | `props.x` read outside a component | read the source it would have come from |
| `provider-when-not-rules` | a provider's `when` that is no rule group — a string, a single rule — never read, so it never waits | `when: { combinator: 'and', rules: [{ field, operator, value }] }`, each field a source by its name |
| `quiet-unknown` | an element's `quiet` naming something that is not a suggestion's code — a problem is never quieted | the code of the suggestion it was offered: `quiet: ['repeated-shape']` |
| `redirect-loop` | pages that send a visitor they are not for to each other, or one that sends them to itself | send them to a page they may see — the sign-in, for one signed out — or to a full URL |
| `redirect-target-unknown` | a page that sends visitors it is not for to a page the space does not have | a page's id or slug (`''` is the home page), or a full URL |
| `robots-txt-line` | a line of the space's `settings.robotsTxt` that no crawler reads, or one with no `User-agent` | `User-agent: *` then `Allow: /`, `Disallow: /overlay` — each line `Field: value`, or a comment |
| `robots-unknown` | a page's `robots` with a directive no search engine reads, or none | `robots: 'noindex'`, `'noindex, nofollow'` — or leave it out, and the page is indexed |
| `row-and-children` | a list or a table with a `row` and `children` — the row is what it renders, a table’s its columns | one of the two |
| `row-component` | a list's `row` naming a component the space does not declare, or one with no prop to take the row | a declared component with an `item` prop — or a single prop — for the row |
| `row-outside-list` | `row` on an element that is not a list, a carousel or a table | a `list` (or a `table`) around it |
| `row-without-id` | a list, a carousel or a table whose `row` is a function, with no `id` — the row's sources are named after it | `list({ id: 'products', items, row: r => … })` |
| `rule-set-mixed` | a style that writes its rules beside `states`, `variants` or `ancestors` instead of under `css` | `{ css: { desktop: { … } }, states: { hover: { … } } }` — the rules under `css`, each of the others beside it |
| `selector-invalid` | a `selector` that is not a CSS class name | letters, digits, `-` and `_` |
| `selector-taken` | a `selector` that is a declared class, or another element's | `class` to share rules; a selector of an element's own is its alone |
| `server-data-in-browser` | a provider asking for the project's own data (`/data/…`, read by its server from `src/data/` and never served) from the browser | `runtime: 'server'` on the provider: the page arrives with the data in it |
| `server-provider-in-component` | a `runtime: 'server'` element inside a component: the page server resolves a page's and its layouts', never a component's | put the provider on the page, around the instance, and hand the component its rows as a prop |
| `server-query-unresolved` | a `runtime: 'server'` provider whose `query` the page server cannot read — bound, a template reading what the browser alone holds (anything but the space's variables, `navigation` and the state the space paints, `state.<key>`), another method than GET, or neither an address (`https://…`) nor a path (`/…`) — so it draws empty | write it over the space's variables and `navigation` (`'{{ apiUrl }}/posts/{{ navigation.routeParams.id }}'`); an `action` for what the browser holds; or no `runtime: 'server'`, and the browser asks it |
| `server-source-in-browser` | a provider with an `action` or a `connector` asked from the browser — only the page server resolves those, so it never asks | `runtime: 'server'` on the provider |
| `setting-misplaced` | `settings.computed` or `settings.channels` written inside `settings` | `computed` and `channels` at the top of the space |
| `setting-value` | a setting written as another thing than what reads it takes — a number for `siteName`, one text for `keptState` | as its type says: `siteName: 'Lumen'`, `keptState: ['cart']`, `keepState: true` |
| `share-image-invalid` | a page's `seoImage` that is neither a file of the site, an address nor a template — or a `seoImageAlt` with no picture | `seoImage: '/og/home.png'` (in public/), `'https://…'` or `'{{ apiContainer_room.cover }}'`, with `seoImageAlt` saying what it shows |
| `shorthand-ambiguous` | a shorthand one of whose parts is a bare `var(--x)` — `background: var(--surface)` — which longhand it is depends on what the variable holds | the longhand it is: `'background-color': 'var(--x)'` for a colour, `'background-image'` for a gradient or a picture |
| `shorthand-unread` | a `font` shorthand with a part the expansion reads as none of its longhands — a `var()` size, a system font — or without the size and family CSS requires | the longhands it means: `'font-size': 'var(--size)'`, `'font-family': …`; a CSS-wide keyword (`font: inherit`) is read whole |
| `sketch-arranged-position` | a member of a column, row or grid layer given a place of its own | x and y 0 — the layer places it; or a free layer |
| `sketch-class` | a class the space does not have | one of the space's classes, or a look of the object's own |
| `sketch-component` | a component the space does not have, or a prop it does not declare | one of the space's components and its declared props |
| `sketch-converted` | `converted` names both a page and a component of the space, or neither | one of the two: `spacePageId` for the page it was made, `componentId` for the component it was made or written into |
| `sketch-data` | words bound to data (`{{ … }}`): a sketch is static | the words as they should read; wiring is done on the space's page once it is one |
| `sketch-field` | a field the object's kind does not carry — a picture on a heading, a placeholder on a button | the fields its kind takes: words for text kinds, a picture or `src` and `alt` for an image |
| `sketch-limit` | past what one sketch holds: its surface, the layers and objects of a page, its pages, the depth of layers or the length of words | fewer — or another page or sketch; the refusal says what is used and what is left |
| `sketch-link` | a link to a page that is not in the same sketch | a page of this sketch — a link never leaves its sketch |
| `sketch-node-unknown` | an operation naming a layer or object the page does not have | an id from the page's lines |
| `sketch-page-unknown` | a page, note, reference or flow the sketch does not have | an id from the sketch's lines |
| `sketch-parent` | a layer or object held by something that is not its page or a layer of it — or inside itself | its page's id, or a layer's (`plitzi://sketches/{env}/{id}/pages/{page}` lists them) |
| `sketch-picture` | a picture the sketch does not keep | a picture placed on the sketch, or one of the space's media by its address (`src`) |
| `sketch-size` | a box with no size, or a number that is not finite | a width and a height of at least 1px |
| `sketch-stale` | a write made against an older version of an object: someone changed it since it was read | read the page again and write against what is there now |
| `sketch-token` | a colour, font or shadow named as a token the space does not have | one of the space's tokens (the refusal lists the nearest), or a value: `#1e3a8a` |
| `sketch-unreadable` | a page of the sketch kept in a shape this version cannot read: nothing else is written to the sketch while it is there | delete that page — `plitzi space sketch delete <sketch> --page <page> --yes`, or from the sketch in the builder |
| `slot-children` | children handed to an instance outside its slots | `children: { slotName: [ … ] }`; a component with no slots takes no children |
| `slot-not-class` | a `slots` entry that is not a class — rules written in place, or nothing — which a slot cannot wear | the rules as a `styles()` declaration, handed to the slot beside its other classes |
| `slot-unknown` | a component slot that is not an element of its tree | the id of an element inside the component — usually an empty container |
| `source-field-unknown` | a path into a typed source that its sample does not have | read a field the sample has, or add the field to the sample |
| `source-name-missing` | a source named by nothing — most often a field read off a list row that has no types | write the row's field as text (`${r.item}.field`), or give the list `items` a typed source's path |
| `space-identity-invalid` | the space's `siteName`, `language`, `favicon`, `shareImage` or `themeColor` written as nothing a head reads | `siteName: 'My site'`, `language: 'en'`, `favicon: '/favicon.svg'`, `shareImage: '/og.png'`, `themeColor: { light: '#fbf7f0', dark: '#0b0a10' }` |
| `state-browser-not-kept` | a `browserState` key the space does not keep — transient, or not in `keptState` | keep it, or leave it out of `browserState` |
| `state-kept-and-transient` | `keptState` (the only keys kept) and `transientState` (the keys left out) both said | one of the two: `keptState` when few keys are kept, `transientState` when few are not |
| `state-key-list` | `settings.transientState` / `paintedState` / `browserState` that is not a list of top-level state keys | `transientState: ['demoStep']` — a dotted path names its top key |
| `state-painted-and-transient` | a state key both painted (kept for the server) and transient (never kept) | remove it from one of the two |
| `state-painted-not-kept` | a `paintedState` key that `keptState` does not keep — the server draws with what is kept | add it to `keptState`, or leave it out of `paintedState` |
| `state-shape` | a state given a rule set's keys (`pseudos`, `variants`, `ancestors`…): a state holds plain CSS | a pseudo-element's state goes under the pseudo-element — `pseudos: { before: { states: { hover: { opacity: '1' } } } }`; an ancestor's, under `ancestors` |
| `step-duplicate` | two steps with one name in a flow, in two flows of one element, or in an action | a name each |
| `step-name` | a step name a later step cannot read as `{{ name.field }}` | a letter first, then letters, digits, `-` and `_` |
| `step-params` | a step param that does not exist, or a value outside its options | the params and values it lists |
| `step-type` | a step `type` that does not exist | the step builders — `setState(…)`, `navigate(…)` — write it |
| `structured-data-shape` | a page's `structuredData` item with no `@context` or `@type`, or a value JSON cannot carry | `structuredData: { '@context': 'https://schema.org', '@type': 'SportsEvent', name: '…' }` |
| `style-condition-unknown` | a condition a class's rules cannot hold under | `motion-reduce`, `motion-safe`, or a container width — `container (max-width: 30rem)`, `container card (min-width: 480px)` |
| `style-key-unknown` | a style holding a key that is no part of one — `slots` written inside `styles()` — beside its `css` or states | the element's `slots` beside its `class`, each a `styles()` of its own; a style takes `css`, `states`, `variants`, `ancestors`, `pseudos`, `conditions` |
| `style-part-shape` | a condition or a pseudo-element given `variants`, `ancestors` or `conditions` — it holds its selector's own `css`, its `states` and (a condition) its `pseudos` | the class's own `css` under the condition — `{ 'motion-reduce': { css: { transition: 'none' } } }` drops what an ancestor's or a variant's rule would animate — or the rule under `ancestors`/`variants` at the top of the class |
| `style-pseudo-content` | a `content` CSS cannot read — text without its quotes draws nothing — or a `before`/`after` with no `content`, which is not there at all | the text in quotes inside the string — `content: '"→"'`, `'""'` for an empty box — or a function such as `counter(step)` |
| `style-pseudo-property` | a property the pseudo-element ignores — the browser drops it without a word | one it honours (`::selection` paints, `::marker` and `::placeholder` take text and font), or style the element |
| `style-pseudo-unknown` | a pseudo-element a class cannot dress | one of `before`, `after`, `marker`, `placeholder`, `first-letter`, `first-line`, `selection` — without the `::` |
| `style-selector-target` | a `styleSelector` transformer in a binding that does not land on a class — only `initialState` at `styleSelectors.<key>` is one | `category: 'initialState'`, `to: 'styleSelectors.base'` (the slot whose class it switches); a variant of the class is `variantFrom` |
| `style-state-unknown` | a state a selector does not react to | one of the states it lists (`hover`, `focus`, `active`…) |
| `style-variable-category` | style variables under a category that is none — `colors` for `color` — which never reach the page | one of `color`, `spacing`, `shadow`, `custom` |
| `style-variable-name` | a style variable whose name is no custom property’s — `--brand` or `brand color` — so `var(--…)` never reads it | letters, digits, `-` and `_`, not starting with a `-`, and without the `--`: `brand-ink`, `2xl` |
| `style-variable-value` | a style variable whose value is no CSS value: empty, a number or a list — or one per scheme with a key other than `default`, `light` and `dark`, or none of them | a CSS value as text — `"8px"`, never 8 — or `{ default, light?, dark? }`, each side text |
| `style-variant-target` | a `styleVariant` transformer in a binding that does not land on the variants — only `initialState` at `styleVariant` holds them | `category: 'initialState'`, `to: 'styleVariant'` — what `variantFrom` writes |
| `svg-not-svg` | an `svg` whose `content` is not one `<svg>…</svg>` — it draws nothing | the SVG markup alone; HTML around it goes in a `blockHtml` |
| `template-in-value` | a `{{ }}` inside an attribute that is an object or a list — a provider's `input`, a list's `items`, a plugin's settings: only an attribute that is text is evaluated | a binding on the attribute (`bindTemplate(name, source, template, { returns: 'value' })`); for a provider's `input`, nothing for a route or query param — the action is already handed them as `input.<name>` |
| `template-short-source` | a source named without its prefix inside a template or a step | the full name: `apiContainer_stats`, `list_rows` — a list's row is `r.item`, completed in a template too |
| `template-source-out-of-scope` | a template reading the source of an element it is not inside | move the element inside it, or share the value through `state` |
| `template-step-unnamed` | a step reading what an earlier one leaves without its name: `{{ values.email }}`, a form's submit | the step's name first: `named('sent', onSubmit())`, then `{{ sent.values.email }}` |
| `template-text-into-value` | a template, which renders text, feeding an attribute that holds a list or an object | `bindTemplate('items', source, '{{ … }}', { returns: 'value' })` |
| `template-unknown-name` | a name in a template that is not a source, a variable or a route param | the full source name (`list_rows.item`), `navigation.queryParams.x`, or `source` for the bound value |
| `template-unreadable` | a template with an operator, a filter or a function that does not exist, or broken syntax | an operator, a filter or a function the interpreter has — the message names the one it could not read; `matches` never exists |
| `tenants` | `settings.tenants` written in a shape the runtime does not read — a brand field, a token, a role | the field the message names |
| `time-window-bound` | a `timeWindow`'s `startsAt` or `endsAt` that is not an instant with its offset — never read, so no bound | `startsAt: '2026-12-01T09:00:00Z'` (or `+01:00`); empty for no bound |
| `transformer-params` | a transformer param that does not exist, or a value outside its options | the params and values it lists |
| `trigger-interval` | an `onInterval` that never ticks: not a whole number of milliseconds, or below 250 | `onInterval(5000)` |
| `trigger-keys` | an `onKey` shortcut that cannot fire: two keys at once, only modifiers, or a name that is not a key | `onKey('f')`, `onKey('shift+f')`, `onKey('mod+k, escape')` |
| `trigger-never-fired` | a flow on an event the element never fires | the element that fires it; for a plugin, `declaredTrigger(declaration, 'onPick')` |
| `tw-class-conflict` | two classes set the same property and neither is the narrower one (`p-2 p-4`) | keep one |
| `tw-no-equivalent` | a Tailwind class or variant with no exact equivalent in a Plitzi style (`sm:`, `dark:`, `space-x-4`) | what the message names: `md:`/`lg:`/`max-md:`/`max-lg:`, a token with both themes, `gap` |
| `tw-unknown-class` | a class `tw()` does not know as Tailwind | the class it suggests; a colour of the space through `createTw({ colors })`; any CSS as `[property:value]` |
| `unavailable-page-twice` | two unavailable pages (`type: 'unavailable'`): the server would draw whichever it found first | `type: 'unavailable'` on one page of the space; the others made pages of their own |
| `unavailable-when` | `unavailableWhen` on a page that is not the unavailable page (`type: 'unavailable'`), or naming a case it is never drawn in | on the unavailable page alone, any of `'serverDown'`, `'platformDown'`, `'providerFailed'`, `'providerSlow'` — left out, every one |
| `UNKNOWN_CSS_PROPERTY` | a property in the style document the style editor cannot read back | the property it suggests |
| `unknown-attribute` | an attribute the element does not have | one it lists; an event (`onClick`) is a flow: `flows: [[onClick(), …]]`; an `anchor` is the element's own, beside its attributes |
| `unknown-field` | a field the space, a page, an element, a binding or a step does not have | the field it suggests; an element's attribute goes inside the factory's props (`button({ content })`) |
| `unknown-transformer` | a transformer that does not exist | one of the transformers it lists |
| `utility-module` | a utility sent to a module — a utility takes none | drop the `on` |
| `variant-bound-twice` | two bindings (`variantFrom`, `activeOn`, `activeWhen`) setting the variant of one class on one element — the second always wins | one `variantFrom` whose template answers every case: `{{ wide ? 'roomy' : current ? 'active' : 'idle' }}`; two things that change apart (a size, a lit state) are two classes, each with its own `variantFrom` |
| `variants-choose-by` | a `variants`' `chooseBy` that is neither `'chance'` nor `'rules'` — it chooses by chance | `chooseBy: 'chance'` or `chooseBy: 'rules'` |
| `variants-items` | a `variants` holding something beside its `variantItem`s, or too few — two to five by chance, one by rules | `variants({ children: [variantItem([…]), variantItem([…])] })` |
| `variants-rule` | a `variantItem`'s `when` that is not a rule group | `when: { combinator: 'and', rules: [{ field: 'visitor.device', operator: '=', value: 'mobile' }] }` |
| `visibility-as-attribute` | `visibility` bound as an attribute, which no element reads | `visible: { source, template }` |
| `visible-expression` | `visible` written as an expression (`"state.plan == 'pro'"`, `"a && !b"`) — it takes a source, read as one, which resolves to nothing | `visible: { source: 'state.plan', template: "{{ state.plan == 'pro' }}" }` — or a source alone, `'state.open'`, `'!state.open'` |
| `visitor-roles` | `settings.visitorRoles` written in a shape the runtime does not read | the shape the message gives |
| `when-refused-conflict` | a page's `whenRefused: 'notFound'` beside `unauthorizedRedirect`, or on a page nobody is refused | keep the redirect or the not found; give the page `access` or `accessLevel: 'authenticated'` |
| `while-running` | `whileRunning` on a step that is not the trigger, or a mode other than `skip`, `parallel`, `queue`, `latest` | `[whileRunning('queue', onClick()), …]` |
| `withheld-page-invalid` | `settings.withheldPage` naming no page of the space, or one with an `access` of its own | the id or slug of a page every visitor may see: `withheldPage: 'no-access'` |

## Warned

The space renders, and renders something you probably did not mean. Fix every one.

| Code | What was wrong | Write instead |
| --- | --- | --- |
| `account-sign-in-unreachable` | an `account` with no `signInHref` in a space that signs in with its own provider (`userProvider: "basic"`) — a sign-in there needs a form, so its "Sign in" leads nowhere | `signInHref: '/sign-in'`, the page with the space's `signInForm` |
| `action-outcome-unread` | a flow that notifies or navigates after `runServerAction` whether or not it worked: a flow goes on after a step that failed | `whenSucceeded('sent', …)` for what follows, and `whenFailed('sent', addNotification({ content: '{{ sent.error }}' }))` |
| `action-output-path` | a read of `.data` on a provider fed by a server action — it publishes the action’s output at its root, and `.data` is a `query` provider’s answer | the output’s own field — `apiContainer_feed.stories`, not `apiContainer_feed.data.stories` |
| `animation-name-unknown` | `animation-name` naming keyframes the space does not declare — nothing plays | declare them in the space's `keyframes`, or name one it has |
| `browser-state-without-keep-state` | `browserState` without `keepState` — nothing is kept in the first place | `settings.keepState: true`, or remove `browserState` |
| `click-on-static-element` | a click flow on a container, text, heading, image or list item — no keyboard reaches it | the flow on a `button` (it holds children) or a `link` |
| `color-variable-not-object` | a colour token written as a bare value — the builder shows no swatch for it and opens it empty | `{ default, light, dark }` — `plitzi space fix` and the builder’s Fix keep it as its `default` |
| `colour-without-dark` | a colour token with no dark value | `{ light, dark, default }` |
| `condition-starts-visible` | a computed visibility that shows until its data answers | `visible: { source, template }` |
| `connector-answer-path` | a read of the service’s own shape on a provider fed by a connector — it publishes `records`, each an `id` and its `values`, whatever the service sends | `apiContainer_shop.records` for the list, `list_rows.item.values.title` for a row, `apiContainer_post.record.values.title` with `singleRecord` |
| `connector-field-unknown` | a read of a record’s value under a name its connector declares no field of — it is empty on every record | one of the fields the message lists, or the field declared in the connector’s `fields` when the service does send it |
| `consent-not-asked` | an `embed` or a `video` that waits for a kind of cookie (`consent`) no `cookieConsent` of the space asks about — "Accept all" never loads it, and only its own placeholder does | the category in the banner’s `categories` — `cookieConsent({ categories: ['analytics', 'marketing'] })` — placed once in a layout |
| `control-in-decorative` | a control inside a `decorative` container — Tab lands on something nothing announces | move it out of the illustration |
| `control-without-name` | a button, a link or a disclosure’s summary with no words, or a field nothing names | `label` on the control (a button’s `title` adds the tooltip), `label` (with `hideLabel: true`) on the field |
| `controls-no-anchor` | a button's `controls` naming no anchor — `aria-controls` points at nothing | an `anchor` on the element it shows and hides, and `controls` naming it |
| `countdown-units` | a `countdown` whose `smallest` unit is larger than its `largest` — it says the `largest` alone | `largest` the larger: `largest: 'days', smallest: 'minutes'` |
| `countdown-without-end` | a `countdown` with no `to` and no `timeWindow` around it with an `endsAt` — it shows zeros | `to: '2026-12-01T09:00:00Z'`, or the countdown inside the `timeWindow` whose end it counts to |
| `db-query-without-tenant` | a `db.query` step, in a space that serves many tenants, whose parameters bind no tenant — it reads and writes every tenant’s rows | bind `{{ tenant.id }}` in its parameters and filter the statement on it |
| `default-content-beside-children` | a button printing its default "Button" beside its children | `content: ''` |
| `deferred-awaited` | a server provider the page waits for whose `input` or `when` reads a deferred one (`defer: true`): the page server resolves that one first, so the page waits for it anyway | `defer: true` on the provider that reads it too, or no `defer` on the one it reads |
| `disclosure-summary-unnamed` | a `disclosureSummary` with nothing in it — a screen reader announces a control with no name | a text or a heading inside it: what opening it shows |
| `dropdown-without-control` | a dropdown opened from a box or an icon — no keyboard opens it | a `button` as what opens it (`title` if it is only an icon) |
| `embed-without-title` | an `embed` with no `title` — a frame a screen reader cannot describe | say what it shows in `title` |
| `essential-not-server` | `essential` on an element that is not a server provider (`runtime: 'server'`): only the page server waits for one, so a browser's failing is its own section's, never the page's | `runtime: 'server'` on the provider, or `essential` left out |
| `essential-unshown` | a provider marked `essential` in a space with no unavailable page drawn when one fails (`type: 'unavailable'`, `unavailableWhen` with `'providerFailed'` or `'providerSlow'`): failing, its section arrives empty as any other's | an unavailable page drawn for `'providerFailed'` (and `'providerSlow'`), or `essential` left out |
| `experiment-weights-differ` | two `variants` running the same test with different weights — they share it, so one set is ignored | the same weights on both, or a test name of its own for each |
| `experiment-weights-total` | by chance, `variant`s whose `weight`s do not add up to 100 — each is read as its part of their total | percents adding up to 100: 50/25/20/5, or the proportions the warning gives |
| `flag-rule-empty` | a flag rule with no conditions — skipped, never read as "always" | give it a condition, or set the flag's `value` instead |
| `flag-unused` | a declared flag nothing gates on and no template reads | gate what it switches (`flag: 'x'`), or remove it once the feature has shipped |
| `focus-on-field-box` | a `focus` or `focus-visible` state on a text field's or a select's `input` slot — the box the field is drawn in, which never takes focus, so no ring is ever shown | `'focus-within'` on the same class, or the state on the `field` slot |
| `font-weight-not-loaded` | a `font-weight` no face the space loads has — the browser draws the nearest one, or fakes a bolder one | the weight in the font’s `weights`, or a weight it loads |
| `FORM_SUBMIT_UNMANAGED` | a form the browser would submit itself, reloading the page | `managedByInteractions: true` |
| `form-control-name-taken` | two controls in one form with one name — one overwrites the other | a name each |
| `form-control-unnamed` | a control in a form with no `name` — its value never reaches `values` | `formControl({ name: 'email', … })` |
| `form-value-compared-to-blank` | a `when` comparing a submitted field to `""` — a field nobody typed in is not sent | `operator: 'empty'` / `'notEmpty'` |
| `heading-level-overridden` | a markdown's or richText's `heading` slot and a level's (`heading3`) both setting one property, the general class written later in the stylesheet — the level's value is lost | set the property on one of the two: the level slot for that level alone, `heading` for every heading |
| `icon-font-replaced` | a class on a `fontAwesome` icon setting `font-family` — the icon's glyphs are Font Awesome's font, and another draws a fallback character in their place | the class's `font-family` on the text around the icon, never on the icon; its size and colour on the icon are fine |
| `image-without-alt` | an image that is not `decorative` and has no `alt` (an empty `alt` included), or a picture a `markdown` draws with its brackets empty (`![]`) | say what it shows, or `decorative: true` — HTML's `alt=""`; a second copy of a named picture (a marquee's loop) is made decorative by its fix |
| `image-without-picture` | an `image` with no `src`, no `fallbackSrc` and nothing bound to its picture — an empty frame — holds the space from publishing: an empty frame every visitor sees, where a sketch’s picture was or none was ever set | its picture from the space’s media (`src`), or bound to data (`from`) |
| `insecure-url` | a file the page loads — an image, a video, a frame, a plugin’s file, a `url()` in CSS, a font — written as an `http://` address: on an https page that is mixed content, which the browser blocks (a script, a frame, a stylesheet) or upgrades to https and loses when that host has none (an image, a video), and warns of in the console either way | the file’s `https://` address, or a path on the space’s own host (`/…`); a link may still lead to an `http://` page — only what the page loads is held to this |
| `journey-start-access` | a journey starts on a page its visitor may not be on: one for signed-in visitors played as a guest (sent to sign in there), or one asking permissions its test account’s roles do not give (withheld from it) | the journey played as an account that may open the page — or started on a page its visitor opens; kept as it is when the door is what it checks |
| `kept-state-without-keep-state` | `keptState` without `keepState` — nothing is kept in the first place | `settings.keepState: true`, or remove `keptState` |
| `label-ignored` | a `label` on a container whose tag is named by what it holds (`li`, a heading) | the words inside, or a landmark tag (`nav`, `section`…) |
| `link-current-section` | `current: 'section'` on a link that is never current (an external one) or current everywhere (to `/`) | leave `current` out — `'section'` is for a link to a section's own page, `/automations/runs` |
| `list-item-key-missing` | a list's `itemKey` that some of its items lack, or two of them share — the rows fall back to `id`, then position | a field every item has, once each |
| `list-items-outside-answer` | a list's `items` bound to a query provider outside its answer — the provider itself, or a field read at its root, where its state is: no list, so the rows render NaN or a placeholder | the list inside the answer: `catalog.data.games`, or `catalog.records` (paginated) |
| `list-row-not-li` | a row of a list with `items` that is not an `<li>` — that list is a `<ul>` (or `<ol>`), so the row is a box inside a list, no item to a screen reader | `container({ subType: 'li' })` — or the component's root one, or a wrapper for a link or a button |
| `login-then-leaves` | steps after `auth.login` on a page for signed-out visitors: the page sends whoever signs in on, to `?redirect=` or its `unauthorizedRedirect`, as the login succeeds — the steps race it | end the flow at the login: the page sends the visitor where `?redirect=` says; a page for everybody (no `accessLevel`) navigates itself |
| `maintenance-page-action` | something on the maintenance page a visitor would press and fail with: a form, a flow that asks the server (`auth`, `actions`, `queries`, `webHook`), or a link to a page of the space — which shows the maintenance page again | left out: the page says what is happening and when it is back, with nothing to press (a link to another site is fine) |
| `maintenance-page-layout` | the maintenance page (`type: 'maintenance'`) in a layout: its navigation, sign-in and providers come with it, and while the space is under maintenance nothing of it runs — whatever a visitor clicks there fails | the maintenance page with no `layout`: it alone, with the space's mark and its own words |
| `maintenance-page-server` | a server element (`runtime: 'server'`) on the maintenance page: nothing of the space runs while it is shown, so it is drawn without its data | its words on the page itself; `{{ maintenance.message\|default('Back in a few minutes.') }}` says what the owner told visitors, its own words when they said nothing |
| `message-while-running` | a channel's `onMessage` flow with no `whileRunning`: a message that arrives while it runs is dropped (`skip`, the default) | `[whileRunning('queue', onMessage()), …]` to hear each one, `'latest'` for the last; `whileRunning('skip', …)` when dropping is meant |
| `overlay-never-opened` | a modal or a dialog that starts hidden and that no step opens | a flow with `openModal('id')` / `openDialog('id')` |
| `overlay-starts-open` | a modal or a dialog open when the page loads | `visible: false`, opened by `openModal` |
| `page-path-unknown` | a link or `navigate` to a path no page of the space answers — a page not made yet, or a typo | a path a page answers (its folder and slug), the page's id, or `mode: 'external'` for one the server answers itself |
| `page-slug-catch-all` | a page whose slug is `*`: it answers every address nothing else does in its place with status 200 — the 404 page is `type: 'notFound'` | `type: 'notFound'` and no slug, for the page of unknown addresses; a slug of its own for any other |
| `painted-state-without-keep-state` | `paintedState` without `keepState` — nothing is kept for the server to draw with | `settings.keepState: true`, or remove `paintedState` |
| `path-not-in-data` | a binding onto a provider whose answer the author could read (`data`), through a path that answer does not have | the path the message lists the keys for — `p.data.plans`, not `p.data.landing.plans` |
| `plugin-attribute-reserved` | a plugin attribute named as one of the element’s own fields — a factory never hands it to the plugin — said by `author` alone, which reads the plugin's own declaration, which authoring is handed and a space's documents do not hold | rename it in the plugin, as the warning names it (`variant` → `kind`, `from` → `start`) |
| `popup-position-set` | a class on a `dropdownPopup` setting where it is drawn — `position`, `top`, `left`, `right`, `bottom`, `inset` or `transform` — over the place its dropdown puts it at, at the space's root | its look on the class, its place on the dropdown: `popupPlacement`, `containerTopOffset`, `containerLeftOffset`, and `popupWidth: "trigger"` for its width |
| `provider-without-source` | an `apiContainer` that asks nothing | a `query` (or `action`, `connector`, `resource`) |
| `required-message-unused` | a `requiredMessage` on a field nothing requires — fields are optional unless `required: true`, so it is never shown and an empty answer is sent | `required: true` on the field, or no message |
| `route-param-undeclared` | `navigation.routeParams.x` read on a page whose slug has no `:x` — always empty | add `:x` to the slug, or read `navigation.queryParams.x` |
| `server-data-without-rsc` | a `runtime: 'server'` provider — `connector`, `action` or `query` — in a space that turns server data off (`rsc: { enabled: false }`) | drop `rsc: { enabled: false }`: server data is on unless a space turns it off |
| `server-when-unknown` | a server provider's `when` that reads what the browser alone holds — a `state`, a variable, a browser provider — so the page server resolves it whatever it says | wait on what the server knows (`navigation`, `auth`, a server provider’s answer), or ask it from the browser with a `query` |
| `setting-unknown` | a key under `settings` that is no setting of a space, so nothing reads it | the setting it was meant as, or remove it |
| `site-language-missing` | no `settings.language` — its pages carry no `lang`, and a screen reader guesses | `settings.language: 'en'` (`es`, `es-MX`) |
| `site-name-missing` | no `settings.siteName` — a tab and a shared link call the site by a page title alone | `settings.siteName: 'My site'` |
| `sketch-blurred` | a picture shown larger than it was kept: it blurs | smaller, or a larger picture |
| `sketch-contrast` | words under 4.5:1 against what is behind them | a darker or lighter colour, or another ground |
| `sketch-covered` | words covered by another object above them | move one, or send the cover back; an intent when it overlaps on purpose |
| `sketch-no-words` | a button or link with no words, or an image without words for people who cannot see it | its words, or the image's `alt` ("" for one that only decorates, said on purpose with an intent) |
| `sketch-not-token` | a colour picked by hand that is all but one of the space's tokens | the token by its name, so the page follows the design and both schemes |
| `sketch-outside` | an object outside its layer or its page, cut where it leaves it | inside, or a larger layer; an intent when it bleeds off the edge on purpose |
| `sketch-positioned` | a free layer whose layers and objects overlap: it converts with each where it was drawn, and does not adapt at phone width | move them apart, so what shares a height reads as a row that stacks on a phone; an intent when they overlap on purpose |
| `sketch-small-control` | a button, link or field smaller than 44px each way: hard to press | at least 44px high and wide |
| `sketch-text-overflow` | words that do not fit their box at their size | a larger box, fewer words, or a smaller size |
| `span-holds-block` | a `container` with `subType: 'span'` holding a block, or with `'p'` holding anything that renders a `<div>` (a plain `container`, a `formControl`) — which the browser closes the paragraph before | a `div` (leave `subType` out), or words and inline elements: `paragraph(…)`, a `span` container, a `link` |
| `state-key-has-runtime-prefix` | a state key written with `runtime.state.` in front — the state callbacks already write below it | `key: 'cart'`, not `'runtime.state.cart'` |
| `state-toggled-in-branches` | two `setState` of one key, each under a `when` on that key — the second flips back what the first wrote | `toggleState({ key })`; for something shown by default, a key named for hiding it |
| `STYLE_WITHOUT_TAG` | style on a provider that renders no element of its own | `subType: 'div'` on the provider, or style its parent |
| `tablet-rule-skips-mobile` | a tablet rule phones never get — mobile inherits desktop, not tablet (a grid’s columns are left alone where the phone is not a grid) | write it under `compact` (tablet and mobile together) |
| `template-never-resolved` | a condition in an attribute, which only resolves `{{ name\|filter }}` — used as written | move it into `bindTemplate` |
| `template-or-value` | a template's `or` (or `and`) beside a text or a number — `sort or 'listeners'` — which answers true or false, never the value | a fallback value with `??`: `sort ?? 'listeners'`; a test with `or` between two conditions |
| `test-account-role-gone` | a test account holds a visitor role the space does not declare in `settings.visitorRoles` — removed since, or never there: a journey plays it without that role, and one that needed what it gave fails | one of the space’s roles for the account — or the role declared again |
| `test-unreadable` | a test of the space — an element check or a flow — that cannot be read as it is written: a page no page of the space answers, an element it no longer has, a relation that is none. A snapshot and a publish wait for it | the test as the message says — or the space back to what the test expects |
| `time-window-empty` | a `timeWindow` that ends before it starts — it never shows what it holds | `endsAt` after `startsAt` |
| `transient-state-without-keep-state` | `transientState` without `keepState` — nothing is kept in the first place | `settings.keepState: true`, or remove `transientState` |
| `unavailable-page-server` | a server element (`runtime: 'server'`) on the unavailable page: it is drawn when the space cannot be served — its server or stores gone, or a provider failing — so it is drawn without its data | its words on the page itself; `{{ unavailable.reason }}` says why it is drawn |
| `unknown-element-type` | a type no built-in element has | the built-in it suggests; a plugin's declaration goes in `authorSpace(space, { plugins: [declaration] })` |
| `unknown-global-callback` | a global callback no built-in source declares — it runs only if something registers it | the built-in it suggests, or make sure a plugin or module of the space registers it |
| `unknown-utility` | a utility that is not one of the built-in ones | one of the built-in utilities |
| `unknown-variable` | a `var(--x)` nothing in the space declares — the property it is in is dropped | declare it under `variables`, fix the name, or give it a fallback: `var(--x, …)` |
| `unknown-variant` | a variant no class of the element and no style of its type declares — nothing applies | declare it (`styles(name, { variants: { … } })`), or name one that is |
| `variants-builder-variant` | a `variants`' `builderVariant` that is not the place of one of its variants — the builder shows the first | the place of a variant it has, from 0 |
| `variants-no-fallback` | by rules, a `variants` whose every variant has a rule: a visitor matching none is shown nothing | end it with a `variantItem` with no `when`, for everybody else |
| `variants-unreachable` | by rules, a `variantItem` after one with no rule, which takes everybody left — it is never shown | move the variant with no rule last, or give it one |

## Suggested

Nothing is wrong: the page renders as written. Each is a shorter way to the same page — fewer elements, less CSS — or a lighter one, and `authorSpace` returns them in `suggestions`, the ones that save the most first. Take them: a space written the short way is the one an editor, an agent and the next person can read. More in [efficiency](efficiency.md) and [motion](colours-and-motion.md).

| Code | Written the long way | The short way |
| --- | --- | --- |
| `class-overrides-class` | one class's shorthand erasing the longhand another class on the same element writes out — `padding` over `padding-top` — or the same property set over the class listed after it — `gap` over `gap` — because the stylesheet writes it later: classes in the order they are first met, a breakpoint's rules after the base, never the order of a class list — said by `author` alone, which reads the shorthand a rule was written with — the stylesheet holds the longhands it stands for | the longhands the shorthand means instead of it (`padding-left`, `padding-right`), so it leaves the other class's alone; the same property, left to one of the two or written on the element itself — or `quiet: ['class-overrides-class']` when the winner is meant to win |
| `content-attribute` | a button or a link whose children are only its words and an icon — a `text`, a `fontAwesome` — elements more than it needs | its own `content` and `icon` (`link({ href, content: 'Docs', icon: 'fa-solid fa-arrow-right', iconPlacement: 'after' })`); the icon's class goes on the `icon` slot, and what the text's class adds on the box's class, never the class itself |
| `custom-css-class` | a `customCss` rule a class can hold — `.card:hover`, `.panel .icon` | the class's own `states` or `ancestors`, where the style editor reads it back and a breakpoint can change it |
| `custom-css-keyframes` | `@keyframes` written by hand in `customCss`, every frame of them rules the space’s `keyframes` can hold | the space's `keyframes` — `keyframes: { spin: { to: { transform: 'rotate(360deg)' } } }` — where the builder edits them and a class's animations offer them |
| `custom-css-notifications` | the toasts or their icon, close button or progress bar dressed with `.Toastify__*` rules in `customCss` | `notifications: { font, fontSize, fontWeight, minHeight, iconSize, closeColor, progressHeight, … }` |
| `custom-css-sdk-default` | `customCss` repeating what the SDK already does for every space — less motion when asked, the theme toggle showing one icon | nothing: remove it |
| `custom-css-slot` | a part of a built-in element dressed in `customCss` by the SDK's markup — a form control's `<input>`, a pager's buttons, a heading inside a markdown | a class on the slot of that part — `slots: { field: input }`, `elements.<type>.slots` — with its states |
| `desktop-only` | a page, layout or component styled for the desktop alone where a phone (390 px) breaks — a width past 480 px with no `max-width` holding it; a grid whose fixed columns and gaps are wider than a phone, or three or more columns sharing its width a page’s parts apart (a gap of 16 px or more) and left narrower than 120 px each; type past 64 px — that no `mobile` rule of the classes on it sets again (a style’s `mobile` is laid over its `desktop` alone, so a `tablet` rule does not reach a phone). What a `mobile` rule hides is left out, as is a grid it lays out otherwise (`display: flex`), a width inside a box that clips or scrolls it sideways (`overflow-x: auto` round a table), a layout fluid on its own — wrapping flex, `%`, `min()`, `clamp()`, `repeat(auto-fit, minmax(…))` —, a row whose one column grows (`48px 1fr auto`), a dense widget’s many thin columns, and a space written mobile first | the phone's value in the class's `mobile` rules (`styles('card', { css: { desktop: { … }, mobile: { gridTemplateColumns: '1fr' } } })`), or a value fluid on its own — `width: 'min(960px, 100%)'`, `font-size: 'clamp(32px, 6vw, 72px)'`, `grid-template-columns: 'repeat(auto-fit, minmax(240px, 1fr))'` — or, for a surface only a desktop opens, `quiet: ['desktop-only']` on it, with why |
| `element-color-inherited` | `elements` giving a type — a heading, a text, a link — `color: inherit` or the page's own colour, which it takes by itself | remove it, and name the colour once on `elements.page`: every element reads in the page’s colour, a link’s words included |
| `first-image-not-prioritized` | the first picture a page draws of its own in the block it opens with (its first child past the wrappers that hold everything: the hero) — likely the largest a visitor sees first (Lighthouse's Largest Contentful Paint) — with nothing on the page asked for first (`fetchPriority: 'high'`), or waiting for the layout (`loadMode: 'lazy'`): the browser fetches it after the stylesheets and scripts (Lighthouse: "fetchpriority=high should be applied", "Largest Contentful Paint image was lazily loaded"). An avatar, an icon, a vector and a picture in a list's rows are never the one | `fetchPriority: 'high'` (and `loadMode: 'eager'`) on the picture above the fold — once a page |
| `folder-index` | a page written at a folder's own address under the folder's name: beside the folder — a page and a folder called alike in the list of pages — or inside it with the same slug, where it answers `/insights/insights` and nothing answers `/insights` | the page filed in the folder with an empty slug (`folder: 'insights', slug: ''`), named for what it shows: it answers at the folder's address, as the home does at `/` |
| `heading-level-skipped` | an `h4` right after an `h2` on a page as it is drawn — inside its layouts, with the headings a `markdown` writes, and without those that start hidden (`visible: false`): the outline misses a level (Lighthouse: "not in a sequentially-descending order") | the next level down; size it with its class |
| `heavy-animation` | keyframes animating what the browser repaints or lays out again on every frame — a size, a position, a blur, a shadow, or a colour in a loop — which stutters whenever the page is busy, most of all while it loads | `opacity` and `transform`: a size or a position is `translate`/`scale`, a blur or a shadow is the `opacity` of a layer carrying it; a loop that must animate anything else starts `paused` and runs under `[data-hydrated]` |
| `heavy-layout` | one layout whose own part of the document passes 250 KB — every page drawn in it is downloaded with it, the first a visitor opens at least — with how many pages carry it and what 10,000 first visits move for it | what only some of its pages show moved into those pages, or into a component they place; rows of data as one `list` of a component (`list({ items, row })`) — or, for a shell heavy on purpose, `quiet: ['heavy-layout']` on the layout, with why |
| `heavy-page` | one page whose part of the document passes 250 KB — every visitor downloads it before the page is theirs — with the shapes written again most inside it, by what they weigh | the rows of data as one `list` of a component, read from the data (`list({ items, row })`), and a block written per state as one element whose state picks its content: the document then holds one copy — or, for an app's page heavy for how many elements it has, `quiet: ['heavy-page']` on the page, with why |
| `image-default-width` | a picture no class gives a `width`, at any width: it is drawn at an image's own, 140px wide — a thumbnail, whatever its `width` attribute says (that is the picture's ratio) | the width it is drawn at, in its class: `width: '100%'` to fill where it sits, a length, or `'auto'` for the picture's own size |
| `image-without-size` | a picture that keeps no room before it arrives — no `width` and `height` of its own, and no class holding its box: what is under it jumps when it loads (Lighthouse: "Image elements do not have explicit width and height", Cumulative Layout Shift) | the picture's own `width` and `height` in px (`width: 1600, height: 1000`: the browser keeps their ratio at the width its class draws it), or an `aspect-ratio` in its class |
| `images-not-lazy` | the pictures a page draws after its first — every one, when the block it opens with has none — fetched as it opens all the same (`loadMode` left `auto`): they compete with what the visitor sees first (Lighthouse: "Defer offscreen images") | `loadMode: 'lazy'` on each — `'eager'`, said, on one that shows above the fold |
| `literal-colour` | a colour written out in a class where the space has a token of that value — it stays put in the dark scheme | `var(--token)` when it should follow the scheme; a token of one value of its own when it must stay the same in both |
| `maintenance-page` | a space whose pages ask its server for something — a server provider, a form, a flow's server step — with no maintenance page: Plitzi refuses to put it under maintenance until a version holds one, and a server of your own answers its plain words | a page of `type: 'maintenance'` in the space's words — no layout, nothing to press, `{{ maintenance.message }}` — or `quiet: ['maintenance-page']` on the home page |
| `many-elements` | a page that builds more than 1,500 elements as it opens — its own, its layouts’ and its components’ once per instance, not those that start hidden with `loadStrategy` `lazy` or `visible` — with what a visit downloads for them: a phone builds, styles and lays out each before the page answers (Lighthouse flags a page past about 1,400) | `loadStrategy: 'lazy'` on what starts hidden until something shows it (`visible: false`) — a tab, a panel, a dialog — so it is built the first time it is shown (one a condition shows may be on screen at once, and is not named); rows of data as one `list`; a part few visitors reach as a page of its own — or, for an app's page rich on purpose, `quiet: ['many-elements']` on the page, with why |
| `not-found-page` | a space with no page of its own for an address no other page answers — a plain one was added, in the home page’s layout, sent with status 404 — said by `author` alone, which reads that the page was added: written, it is a page like any other | a page of `type: 'notFound'`: `{ id: 'not-found', name: 'Not found', type: 'notFound', layout: …, body: [...] }` |
| `page-without-main` | a page that draws no `main` landmark — neither it nor its layouts: a screen reader skipping to the content and a browser agent find no place where the page's own content starts (Lighthouse: "Document does not have a main landmark") | the container holding the page's content drawn as `main` (`container({ subType: 'main', children })`) — in the layout's slot when its pages share the shell — once a page |
| `pages-of-one-shape` | three pages or more of one folder written with one structure, only their words, pictures and links different — a post, a product, a profile written again as a page for each record: the document carries every copy, and a new record is a page copied by hand | one page whose address takes the record's key — `posts/:slug` — reading its record from one data file by a `runtime: 'server'` provider, with `notFound` for an address no record has and a `seoTitle` that says the record (the authoring skill's `detail-page` recipe); for pages an author writes each in its own words, one `pageFamily` over data in code — or, alike on purpose, `quiet: ['pages-of-one-shape']` on them |
| `plugin-custom-host` | a `custom` element naming, by `renderType`, a plugin whose declaration the space was handed | place it from its declaration — `const seatPicker = defineElement(declaration)`, then `seatPicker({ id, … })`: typed by what it declares (a `definePlugin` declaration carries its attributes), the element the builder adds too |
| `repeated-expression` | the same long expression — its numbers and words aside — written into many bindings, steps or attributes: a sum or a choice worked out again in every copy, and carried by the document once per copy | what the copies share as a computed value (`computed: { chosen: '{{ … }}' }`, read as `computed.chosen`), answering `null` off the page that reads it (`navigation.currentPageId`), each copy keeping what differs; copies side by side as one `list` whose rows carry what differs (`list({ items, row })`) |
| `repeated-on-pages` | the same block — a header, a footer, a side panel — written into several pages | a layout holding it once (`layouts`, and `layout: { id, slot }` on each page) — a component when only some pages of a layout carry it, written in its area’s folder and listed in the space’s `components`; a link marks its own page with the `current` state |
| `repeated-shape` | the same structure written again and again with different words — cards, rows, tiles. Copies that read their data in a form of their own (their template) or render on the server are no repeats, and neither are copies side by side wired to different sources or state keys — controls written alike; copies apart that read different sources are one component, each instance handed its own | a component with props (`components`, `component(id, { props })`) — a source a copy reads handed in as a bound `json` prop (`component(id, { bind: [{ to: 'items', source }] })`, read inside as `props.items`) — or one `list` when they are rows of data side by side; a few cards a person rewords on the canvas can stay cards. The same sections on mostly the same pages are said once: the pages are one kind of page — one reading its record from data (the `detail-page` recipe), or a `pageFamily` |
| `share-image-missing` | no `settings.shareImage`, and a page anyone may open names no picture of its own — a link to it shows the one the server makes, if it makes one | `settings.shareImage: '/og.png'` (about 1200×630), or each page's `seoImage` |
| `unavailable-page` | a space whose pages are drawn with what a server provider answers, with no unavailable page: its server out of reach a visitor gets the browser's error, its stores gone the server's | a page of `type: 'unavailable'` in the space's words — `{{ unavailable.reason }}` says why — and `essential: true` on a provider a page cannot go without; or `quiet: ['unavailable-page']` on the home page |
| `unused-class` | a class declared in `classes` that no element, binding, flow or other class names | remove it from `classes` — or wear it where it was meant to go |
| `unused-component` | a component no page, layout or other component places | remove it from `components`, or place it where it was meant to go |
| `unused-plugin` | a plugin the project declares that no page, layout or component places — built and shipped, drawn nowhere | place it where it was meant to go, or remove its folder from `src/plugins/` |
| `unused-token` | a token of `variables` no `var(--…)` reads — not a class, an element, `customCss` nor another token | remove it, or write it where its colour is written out |

## UPPER_CASE codes

`ORPHANED_ELEMENT`, `DUPLICATE_ELEMENT_ID`, `BROKEN_FLOW_LINK` and the rest of the UPPER_CASE codes come from the
documents' own structure — what `validateSchema` checks of any schema. Authoring derives every id, parent link and
flow chain, so only a hand-written or hand-edited JSON has them: author it instead (see
[snippets and export](snippets-and-export.md) to turn a JSON into code).
