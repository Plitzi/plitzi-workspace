import type { AuthoringCodeEntry } from './entry';

/**
 * Suggestions: nothing is wrong, and the same page can be written with fewer elements or less CSS — or read better by
 * assistive technology and search engines (its headings' outline).
 */
export const SUGGESTION_CODES = {
  'heading-level-skipped': {
    kind: 'suggested',
    means:
      'an `h4` right after an `h2` on a page as it is drawn — inside its layouts, with the headings a `markdown` writes, and without those that start hidden (`visible: false`): the outline misses a level (Lighthouse: "not in a sequentially-descending order")',
    fix: 'the next level down; size it with its class'
  },
  'page-without-main': {
    kind: 'suggested',
    means:
      'a page that draws no `main` landmark — neither it nor its layouts: a screen reader skipping to the content and a browser agent find no place where the page\'s own content starts (Lighthouse: "Document does not have a main landmark")',
    fix: "the container holding the page's content drawn as `main` (`container({ subType: 'main', children })`) — in the layout's slot when its pages share the shell — once a page"
  },
  'first-image-not-prioritized': {
    kind: 'suggested',
    means:
      "the first picture a page draws of its own in the block it opens with (its first child past the wrappers that hold everything: the hero) — likely the largest a visitor sees first (Lighthouse's Largest Contentful Paint) — with nothing on the page asked for first (`fetchPriority: 'high'`), or waiting for the layout (`loadMode: 'lazy'`): the browser fetches it after the stylesheets and scripts (Lighthouse: \"fetchpriority=high should be applied\", \"Largest Contentful Paint image was lazily loaded\"). An avatar, an icon, a vector and a picture in a list's rows are never the one",
    fix: "`fetchPriority: 'high'` (and `loadMode: 'eager'`) on the picture above the fold — once a page"
  },
  'images-not-lazy': {
    kind: 'suggested',
    means:
      'the pictures a page draws after its first — every one, when the block it opens with has none — fetched as it opens all the same (`loadMode` left `auto`): they compete with what the visitor sees first (Lighthouse: "Defer offscreen images")',
    fix: "`loadMode: 'lazy'` on each — `'eager'`, said, on one that shows above the fold"
  },
  'image-without-size': {
    kind: 'suggested',
    means:
      'a picture that keeps no room before it arrives — no `width` and `height` of its own, and no class holding its box: what is under it jumps when it loads (Lighthouse: "Image elements do not have explicit width and height", Cumulative Layout Shift)',
    fix: "the picture's own `width` and `height` in px (`width: 1600, height: 1000`: the browser keeps their ratio at the width its class draws it), or an `aspect-ratio` in its class"
  },
  'image-default-width': {
    kind: 'suggested',
    means:
      "a picture no class gives a `width`, at any width: it is drawn at an image's own, 140px wide — a thumbnail, whatever its `width` attribute says (that is the picture's ratio)",
    fix: "the width it is drawn at, in its class: `width: '100%'` to fill where it sits, a length, or `'auto'` for the picture's own size"
  },
  'pages-of-one-shape': {
    kind: 'suggested',
    means:
      'three pages or more of one folder written with one structure, only their words, pictures and links different — a post, a product, a profile written again as a page for each record: the document carries every copy, and a new record is a page copied by hand',
    fix: "one page whose address takes the record's key — `posts/:slug` — reading its record from one data file by a `runtime: 'server'` provider, with `notFound` for an address no record has and a `seoTitle` that says the record (the authoring skill's `detail-page` recipe); for pages an author writes each in its own words, one `pageFamily` over data in code — or, alike on purpose, `quiet: ['pages-of-one-shape']` on them"
  },
  'folder-index': {
    kind: 'suggested',
    means:
      "a page written at a folder's own address under the folder's name: beside the folder — a page and a folder called alike in the list of pages — or inside it with the same slug, where it answers `/insights/insights` and nothing answers `/insights`; or a folder of records (`/insights/:slug`) with no page at `/insights` at all",
    fix: "the page filed in the folder with an empty slug (`folder: 'insights', slug: ''`), named for what it shows: it answers at the folder's address, as the home does at `/`"
  },
  'link-to-moved-address': {
    kind: 'suggested',
    means:
      'links and `navigate` steps written to an address a page left: each opens its page, by the redirect that keeps the old address, until that redirect is removed',
    fix: "the page's new address, or its id, which follows it when it moves again"
  },
  'failure-unsaid': {
    kind: 'suggested',
    means:
      'a server provider whose page says when it has nothing to show (`notFound`, `isEmpty`) and never when its data did not arrive, so a connection down or a wrong setting reads as “not found”',
    fix: "words of their own while `apiContainer_<id>.hasError` is true (`errorMessage` says why), the empty ones only while it is not — or `essential: true` on the provider, which draws the space's unavailable page"
  },
  'repeated-on-pages': {
    kind: 'suggested',
    means: 'the same block — a header, a footer, a side panel — written into several pages',
    fix: 'a layout holding it once (`layouts`, and `layout: { id, slot }` on each page) — a component when only some pages of a layout carry it, written in its area’s folder and listed in the space’s `components`; a link marks its own page with the `current` state'
  },
  'heavy-page': {
    kind: 'suggested',
    means:
      'one page whose part of the document passes 250 KB — every visitor downloads it before the page is theirs — with the shapes written again most inside it, by what they weigh',
    fix: "the rows of data as one `list` of a component, read from the data (`list({ items, row })`), and a block written per state as one element whose state picks its content: the document then holds one copy — or, for an app's page heavy for how many elements it has, `quiet: ['heavy-page']` on the page, with why"
  },
  'desktop-only': {
    kind: 'suggested',
    means:
      'a page, layout or component styled for the desktop alone where a phone (390 px) breaks — a width past 480 px with no `max-width` holding it; a grid whose fixed columns and gaps are wider than a phone, or three or more columns sharing its width a page’s parts apart (a gap of 16 px or more) and left narrower than 120 px each; type past 64 px — that no `mobile` rule of the classes on it sets again (a style’s `mobile` is laid over its `desktop` alone, so a `tablet` rule does not reach a phone). What a `mobile` rule hides is left out, as is a grid it lays out otherwise (`display: flex`), a width inside a box that clips or scrolls it sideways (`overflow-x: auto` round a table), a layout fluid on its own — wrapping flex, `%`, `min()`, `clamp()`, `repeat(auto-fit, minmax(…))` —, a row whose one column grows (`48px 1fr auto`), a dense widget’s many thin columns, and a space written mobile first',
    fix: "the phone's value in the class's `mobile` rules (`styles('card', { css: { desktop: { … }, mobile: { gridTemplateColumns: '1fr' } } })`), or a value fluid on its own — `width: 'min(960px, 100%)'`, `font-size: 'clamp(32px, 6vw, 72px)'`, `grid-template-columns: 'repeat(auto-fit, minmax(240px, 1fr))'` — or, for a surface only a desktop opens, `quiet: ['desktop-only']` on it, with why"
  },
  'heavy-layout': {
    kind: 'suggested',
    means:
      'one layout whose own part of the document passes 250 KB — every page drawn in it is downloaded with it, the first a visitor opens at least — with how many pages carry it and what 10,000 first visits move for it',
    fix: "what only some of its pages show moved into those pages, or into a component they place; rows of data as one `list` of a component (`list({ items, row })`) — or, for a shell heavy on purpose, `quiet: ['heavy-layout']` on the layout, with why"
  },
  'many-elements': {
    kind: 'suggested',
    means:
      'a page that builds more than 1,500 elements as it opens — its own, its layouts’ and its components’ once per instance, not those that start hidden with `loadStrategy` `lazy` or `visible` — with what a visit downloads for them: a phone builds, styles and lays out each before the page answers (Lighthouse flags a page past about 1,400)',
    fix: "`loadStrategy: 'lazy'` on what starts hidden until something shows it (`visible: false`) — a tab, a panel, a dialog — so it is built the first time it is shown (one a condition shows may be on screen at once, and is not named); rows of data as one `list`; a part few visitors reach as a page of its own — or, for an app's page rich on purpose, `quiet: ['many-elements']` on the page, with why"
  },
  'repeated-expression': {
    kind: 'suggested',
    means:
      'the same long expression — its numbers and words aside — written into many bindings, steps or attributes: a sum or a choice worked out again in every copy, and carried by the document once per copy',
    fix: "what the copies share as a computed value (`computed: { chosen: '{{ … }}' }`, read as `computed.chosen`), answering `null` off the page that reads it (`navigation.currentPageId`), each copy keeping what differs; copies side by side as one `list` whose rows carry what differs (`list({ items, row })`)"
  },
  'repeated-shape': {
    kind: 'suggested',
    means:
      'the same structure written again and again with different words — cards, rows, tiles. Copies that read their data in a form of their own (their template) or render on the server are no repeats, and neither are copies side by side wired to different sources or state keys — controls written alike; copies apart that read different sources are one component, each instance handed its own',
    fix: "a component with props (`components`, `component(id, { props })`) — a source a copy reads handed in as a bound `json` prop (`component(id, { bind: [{ to: 'items', source }] })`, read inside as `props.items`) — or one `list` when they are rows of data side by side; a few cards a person rewords on the canvas can stay cards. The same sections on mostly the same pages are said once: the pages are one kind of page — one reading its record from data (the `detail-page` recipe), or a `pageFamily`"
  },
  'element-color-inherited': {
    kind: 'suggested',
    means:
      "`elements` giving a type — a heading, a text, a link — `color: inherit` or the page's own colour, which it takes by itself",
    fix: 'remove it, and name the colour once on `elements.page`: every element reads in the page’s colour, a link’s words included'
  },
  'plugin-custom-host': {
    kind: 'suggested',
    means: 'a `custom` element naming, by `renderType`, a plugin whose declaration the space was handed',
    fix: 'place it from its declaration — `const seatPicker = defineElement(declaration)`, then `seatPicker({ id, … })`: typed by what it declares (a `definePlugin` declaration carries its attributes), the element the builder adds too'
  },
  'content-attribute': {
    kind: 'suggested',
    means:
      'a button or a link whose children are only its words and an icon — a `text`, a `fontAwesome` — elements more than it needs',
    fix: "its own `content` and `icon` (`link({ href, content: 'Docs', icon: 'fa-solid fa-arrow-right', iconPlacement: 'after' })`); the icon's class goes on the `icon` slot, and what the text's class adds on the box's class, never the class itself"
  },
  'custom-css-class': {
    kind: 'suggested',
    means: 'a `customCss` rule a class can hold — `.card:hover`, `.panel .icon`',
    fix: "the class's own `states` or `ancestors`, where the style editor reads it back and a breakpoint can change it"
  },
  'custom-css-sdk-default': {
    kind: 'suggested',
    means:
      '`customCss` repeating what the SDK already does for every space — less motion when asked, the theme toggle showing one icon',
    fix: 'nothing: remove it'
  },
  'custom-css-slot': {
    kind: 'suggested',
    means:
      "a part of a built-in element dressed in `customCss` by the SDK's markup — a form control's `<input>`, a pager's buttons, a heading inside a markdown",
    fix: 'a class on the slot of that part — `slots: { field: input }`, `elements.<type>.slots` — with its states'
  },
  'custom-css-notifications': {
    kind: 'suggested',
    means: 'the toasts or their icon, close button or progress bar dressed with `.Toastify__*` rules in `customCss`',
    fix: '`notifications: { font, fontSize, fontWeight, minHeight, iconSize, closeColor, progressHeight, … }`'
  },
  'custom-css-keyframes': {
    kind: 'suggested',
    means: '`@keyframes` written by hand in `customCss`, every frame of them rules the space’s `keyframes` can hold',
    fix: "the space's `keyframes` — `keyframes: { spin: { to: { transform: 'rotate(360deg)' } } }` — where the builder edits them and a class's animations offer them"
  },
  'heavy-animation': {
    kind: 'suggested',
    means:
      'keyframes animating what the browser repaints or lays out again on every frame — a size, a position, a blur, a shadow, or a colour in a loop — which stutters whenever the page is busy, most of all while it loads',
    fix: '`opacity` and `transform`: a size or a position is `translate`/`scale`, a blur or a shadow is the `opacity` of a layer carrying it; a loop that must animate anything else starts `paused` and runs under `[data-hydrated]`'
  },
  'unused-class': {
    kind: 'suggested',
    means: 'a class declared in `classes` that no element, binding, flow or other class names',
    fix: 'remove it from `classes` — or wear it where it was meant to go'
  },
  'unused-token': {
    kind: 'suggested',
    means: 'a token of `variables` no `var(--…)` reads — not a class, an element, `customCss` nor another token',
    fix: 'remove it, or write it where its colour is written out'
  },
  'literal-colour': {
    kind: 'suggested',
    means:
      'a colour written out in a class where the space has a token of that value — it stays put in the dark scheme',
    fix: '`var(--token)` when it should follow the scheme; a token of one value of its own when it must stay the same in both'
  },
  'not-found-page': {
    kind: 'suggested',
    means:
      'a space with no page of its own for an address no other page answers — a plain one was added, in the home page’s layout, sent with status 404',
    fix: "a page of `type: 'notFound'`: `{ id: 'not-found', name: 'Not found', type: 'notFound', layout: …, body: [...] }`",
    authoringOnly: 'that the page was added: written, it is a page like any other'
  },
  'maintenance-page': {
    kind: 'suggested',
    means:
      "a space whose pages ask its server for something — a server provider, a form, a flow's server step — with no maintenance page: Plitzi refuses to put it under maintenance until a version holds one, and a server of your own answers its plain words",
    fix: "a page of `type: 'maintenance'` in the space's words — no layout, nothing to press, `{{ maintenance.message }}` — or `quiet: ['maintenance-page']` on the home page"
  },
  'unavailable-page': {
    kind: 'suggested',
    means:
      "a space whose pages are drawn with what a server provider answers, with no unavailable page: its server out of reach a visitor gets the browser's error, its stores gone the server's",
    fix: "a page of `type: 'unavailable'` in the space's words — `{{ unavailable.reason }}` says why — and `essential: true` on a provider a page cannot go without; or `quiet: ['unavailable-page']` on the home page"
  },
  'unused-plugin': {
    kind: 'suggested',
    means: 'a plugin the project declares that no page, layout or component places — built and shipped, drawn nowhere',
    fix: 'place it where it was meant to go, or remove its folder from `src/plugins/`'
  },
  'unused-component': {
    kind: 'suggested',
    means: 'a component no page, layout or other component places',
    fix: 'remove it from `components`, or place it where it was meant to go'
  },
  'class-overrides-class': {
    kind: 'suggested',
    means:
      "one class's shorthand erasing the longhand another class on the same element writes out — `padding` over `padding-top` — or the same property set over the class listed after it — `gap` over `gap` — because the stylesheet writes it later: classes in the order they are first met, a breakpoint's rules after the base, never the order of a class list",
    fix: "the longhands the shorthand means instead of it (`padding-left`, `padding-right`), so it leaves the other class's alone; the same property, left to one of the two or written on the element itself — or `quiet: ['class-overrides-class']` when the winner is meant to win",
    authoringOnly: 'the shorthand a rule was written with — the stylesheet holds the longhands it stands for'
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
