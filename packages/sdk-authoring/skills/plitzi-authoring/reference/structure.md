# Structuring a space that grows

A one-screen space fits in `src/space/index.ts`. Past a few pages, split it by what changes together — a file per part, short
enough to read whole — and keep every repeated thing in exactly one place. `npx @plitzi/cli create shop --template
catalog` writes a complete small site in this shape (tokens, a layout, a card component, typed data, a page per file)
to read before writing one.

```text
src/space/
  index.ts          the SpaceSpec: name, variables, fonts, layouts, pages — assembly only
  tokens.ts         colour, shadow and radius variables, each with light and dark
  styles.ts         classes shared across areas (buttons, panels, page titles)
  components.ts     functions returning ElementSpec: panel(), statCard(), emptyState()
  layouts/app.ts    the application shell (+ its own classes)
  docs/
    nav.ts          the section's pages as data: id, slug, title, lede, order
    layout.ts       the section shell, generated from nav.ts
    page.ts         docsPage(id, content) — the shape every page of the section shares
  pages/
    home.ts         one file per page, or per page family — `pagesIn` loads the folder (layouts.md, "The menu is data")
```

## Components are functions

The same block in two places is a function with parameters. Ids are one namespace for the whole space, so the
function builds inside `scope()`: every `id` given in it is prefixed by the scope's name, and `ref()` names one of them
in full for a binding, a step's target or a template:

```ts
export const panel = (params: { id: string; title: string; sub?: string; link?: { href: string; label: string }; children: ElementSpec[] }): ElementSpec =>
  scope(params.id, () =>
    container({
      id: 'panel',
      class: panelCard,
      children: [
        container({
          id: 'head',
          class: panelHead,
          children: [
            heading(params.title, { id: 'title', subType: 'h3', class: panelTitle }),
            ...(params.sub ? [text(params.sub, { id: 'sub', class: panelSub })] : []),
            ...(params.link ? [link({ id: 'link', href: params.link.href, class: panelLink, content: params.link.label })] : [])
          ]
        }),
        ...params.children
      ]
    })
  );
```

`panel({ id: 'hm-traffic', … })` writes `hm-traffic-panel`, `hm-traffic-title`… Whatever names one of them from inside
takes it from the function's argument — `scope(params.id, ref => …)`, then `scrollBy(ref('row'), …)` or
`` `{{ list_${ref('row')}.index }}` ``. Scopes nest; a list's `row` already reads its list by its full name.

A page then reads as what it shows: `panel({ id: 'hm-traffic', title: 'Traffic', link: { href: 'analytics', label:
'Open analytics →' }, children: [chart] })`.

## Lists are data

Four quick links, three pricing plans, a sidebar menu, the steps of an onboarding: an array and a `map`.

```ts
const QUICK = [
  { id: 'team', icon: 'fas fa-user-plus', title: 'Invite your team', href: 'workspace' },
  { id: 'docs', icon: 'fas fa-book-open', title: 'Quickstart', href: 'docs-quickstart' }
] as const;

container({ id: 'quick', class: quickGrid, children: QUICK.map(item => quickCard(item)) });
```

When items differ in ONE detail (one link needs a binding), put that detail in the item's data as an optional field
— never an `if (item.id === 'team')` inside the map.

## Pages of one shape are a family

Docs pages, a menu's sections, a team's profiles: the same shape, different words. Write the shape once and the pages
as data with `pageFamily` — it gives each page its id, slug, titles, folder and layout, and builds each body inside
`scope(entry.id, …)`, so the ids two pages of the family give are never one:

```ts
import { pageFamily, heading, markdown } from '@plitzi/sdk-authoring';
import { SECTIONS } from '../data/sections';   // [{ id: 'starters', title: 'Starters', slug: 'starters', description, body }]

pages: [
  home,
  ...pageFamily(
    { folder: 'menu', layout: { id: 'site', slot: 'site-slot' }, seoTitle: entry => `${entry.title} — Menu`,
      body: entry => [heading({ id: 'title', content: entry.title }), markdown(entry.body, { id: 'body' })] },
    SECTIONS
  )
]
```

Adding a page is adding an entry; two entries of one id or slug are refused as any two pages are. For one shape over
records a visitor browses — a product, a post — a single page with a route param (`slug: 'posts/:postId'`) reading
the record is the answer instead: one page, as many addresses as records. Its `seoTitle` can say the record —
`'{{ apiContainer_post.title }} — Blog'` — read from a provider on the page with `runtime: 'server'`, or from
`navigation`: the server writes the head with it, so a link preview shows it. Anything else is refused (`page-template`). Pages of one
folder written again per record are said (`pages-of-one-shape`), with the [detail-page recipe](../recipes/detail-page.ts).

**A section's own page is its folder's index**: `/insights`, with `/insights/:slug` under it, is
`pageFolders: [{ id: 'insights', name: 'Insights' }]`, a page `{ id: 'insights-index', name: 'All insights', folder:
'insights', slug: '' }` and one `{ id: 'insight', name: 'Insight', folder: 'insights', slug: ':slug' }`. An empty slug
is the folder's address, as the home's is `/`. Never a page named as the folder with its slug — beside it, two entries
of one name; inside it, `/insights/insights` — which is said (`folder-index`).

**An address that moved keeps its links**: `redirects: [{ from: '/pricing', to: 'plans' }]` on the space, `to` a page's
id (`'plans#yearly'` for a section), an address or a full URL. 302 unless `status: 301`, which browsers and search
engines remember. `from: '/blog/:slug'` takes a parameter to a page that takes it too, `'/old/*'` a whole subtree. A page
always wins over a redirect from its address. In code nothing adds one for you: change a slug or a folder of a site that
is live, and write the old address here
(`plitzi space push` names the ones left with nothing).

**For search engines**, beside the title: a page's `robots` (`'noindex'`, `'noindex, nofollow'` — left out, it is
indexed) and its `structuredData`, schema.org's JSON-LD — `{ '@context': 'https://schema.org', '@type': 'SportsEvent',
name, startDate, location }`, one object or a list, each text a template as `seoTitle` may be (`name: '{{
apiContainer_boxer.name }}'` on a detail page) — both written into the head the server sends. The space's
`/robots.txt` is `settings.robotsTxt` (`'User-agent: *\nAllow: /\n'` when left out), then a `Disallow: /` for each AI
crawler with `settings.blockAiCrawlers: true`, then the sitemap's address. `/sitemap.xml` lists every page a search
engine may read — not one only signed-in visitors or a role open, with a param or `*` in its slug, saying `noindex` or
behind a flag. Keep a page out of search with its `robots`, not a `Disallow` — a crawler barred from a page never reads
its `noindex`.

**Where a link to it is pasted** — a chat, a post: a page's `seoImage` is the picture its card shows (`'/og/home.png'` in
`public/`, an address, or a template — `'{{ apiContainer_room.cover }}'`), about 1200×630, with `seoImageAlt`; its
`seoType` is what it is (`'article'`, `'music.playlist'`; `'website'` left out). The space says who it is once, in
`settings`: `siteName` and `language` (`<html lang>`) — authoring warns while either is missing — then `favicon`
(Plitzi's mark, served by the page's own server, when left out), `shareImage` (for a page with no picture of its own; left out, the server's, and a
suggestion) and `themeColor` (`'#ff6a3d'` or `{ light, dark }`). The server writes the card, the page's address and the
icon itself. A page with no `seoTitle` is called by its `name` and the `siteName` (`Menu — Café Lumen`), the home by the
`siteName` alone.

## Names

- **Ids:** `area-role` in kebab-case — `hm-traffic-title`, `docs-nav-docs-data`. Never the builder's positional
  `container-45` in code you maintain: rename them when you touch the code.
- **Classes:** named after the role, not the look — `panel-title`, not `bold-16`.
- **State keys:** flat and descriptive — `docsClosedStart`, `onboardingDetails`.

## Code that came from an export

`specFromSpace` writes what the builder saved, faithfully: every element's own `css`, positional ids, `when` rules
per page. It renders; it is not maintainable. When you work on such a file, leave it better:

- repeated `css` blocks → one class;
- a nav with a hand-styled current entry per page → a layout whose links mark themselves (`current: 'section'`);
- the same tree pasted per item → a function and a `map`;
- `container-45` → a name.

Each of those is safe to do on its own: authoring refuses anything that would not render, and the visual check shows
the rest.

## Checked for you

`npm run lint:space` (`plitzi space lint`) reads the source for what this page asks — a file past 400 lines, pages in one
file, rows of data inline, a colour that is not a token, CSS copied three times, the same element tree written again
with other words, a row singled out by its id inside a `map`, a minted id, a file nothing imports — at file:line,
beside authoring's suggestions; `--fix` writes what is only said longer than it needs. Leave it clean; a departure
on purpose says why where it is: `// plitzi-lint-disable-next-line <code> -- why` for lint's own codes. A suggestion of
authoring's is quieted on its element instead — `quiet: ['repeated-shape']` — where the builder and the MCP read it.
