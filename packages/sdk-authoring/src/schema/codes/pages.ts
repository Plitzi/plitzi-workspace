import type { AuthoringCodeEntry } from './entry';

/** Pages, folders, layouts and links. */
export const PAGE_CODES = {
  'page-without-slug': {
    kind: 'refused',
    means: 'a page with no `slug`',
    fix: "`slug: ''` for the home page, its path for any other: `'about'`, `'blog/:slug'`"
  },
  'page-layout-other-site': {
    kind: 'refused',
    means:
      'a page — or a layout — of one site of a space that serves tenants, rendered in a layout of the other site, or a page both share in a layout of one',
    fix: "a layout of the page's own site, or one both share (no `tenant`)"
  },
  'page-route-taken': {
    kind: 'refused',
    means: 'two pages at one address for the same visitors, of the same site',
    fix: "another slug — or `accessLevel` `'public'` on one and `'authenticated'` on the other; in a space that serves tenants, `tenant` `'none'` on the space's own and `'required'` on a tenant's"
  },
  'page-type': {
    kind: 'refused',
    means: 'a page `type` that is no type of page',
    fix: "`'page'` (or left out), `'notFound'`, `'maintenance'` or `'unavailable'`"
  },
  'page-type-address': {
    kind: 'refused',
    means:
      "a 404 page (`type: 'notFound'`), the maintenance page (`type: 'maintenance'`) or the unavailable page (`type: 'unavailable'`) given what only a page with an address has: a `slug`, a `nav`, or the home (`isDefault`)",
    fix: 'those left out: it is drawn where the router puts it, at no address of its own'
  },
  'page-slug-catch-all': {
    kind: 'warned',
    means:
      "a page whose slug is `*`: it answers every address nothing else does in its place with status 200 — the 404 page is `type: 'notFound'`",
    fix: "`type: 'notFound'` and no slug, for the page of unknown addresses; a slug of its own for any other"
  },
  'not-found-twice': {
    kind: 'refused',
    means:
      "two 404 pages (`type: 'notFound'`) in the same place — the space, or one folder: the router would pick one, and an address land on whichever it picked",
    fix: "one per place: the other made a page of its own (no `type`, a slug), or moved to the folder whose addresses it answers (a folder's answers its own, the space's the rest)"
  },
  'unavailable-when': {
    kind: 'refused',
    means:
      "`unavailableWhen` on a page that is not the unavailable page (`type: 'unavailable'`), or naming a case it is never drawn in",
    fix: "on the unavailable page alone, any of `'serverDown'`, `'platformDown'`, `'providerFailed'`, `'providerSlow'` — left out, every one"
  },
  'unavailable-page-twice': {
    kind: 'refused',
    means: "two unavailable pages (`type: 'unavailable'`): the server would draw whichever it found first",
    fix: "`type: 'unavailable'` on one page of the space; the others made pages of their own"
  },
  'unavailable-page-server': {
    kind: 'warned',
    means:
      "a server element (`runtime: 'server'`) on the unavailable page: it is drawn when the space cannot be served — its server or stores gone, or a provider failing — so it is drawn without its data",
    fix: 'its words on the page itself; `{{ unavailable.reason }}` says why it is drawn'
  },
  'essential-not-server': {
    kind: 'warned',
    means:
      "`essential` on an element that is not a server provider (`runtime: 'server'`): only the page server waits for one, so a browser's failing is its own section's, never the page's",
    fix: "`runtime: 'server'` on the provider, or `essential` left out"
  },
  'essential-unshown': {
    kind: 'warned',
    means:
      "a provider marked `essential` in a space with no unavailable page drawn when one fails (`type: 'unavailable'`, `unavailableWhen` with `'providerFailed'` or `'providerSlow'`): failing, its section arrives empty as any other's",
    fix: "an unavailable page drawn for `'providerFailed'` (and `'providerSlow'`), or `essential` left out"
  },
  'maintenance-page-twice': {
    kind: 'refused',
    means: "two maintenance pages (`type: 'maintenance'`): the server would draw whichever it found first",
    fix: "`type: 'maintenance'` on one page of the space; the others made pages of their own"
  },
  'maintenance-page-layout': {
    kind: 'warned',
    means:
      "the maintenance page (`type: 'maintenance'`) in a layout: its navigation, sign-in and providers come with it, and while the space is under maintenance nothing of it runs — whatever a visitor clicks there fails",
    fix: "the maintenance page with no `layout`: it alone, with the space's mark and its own words"
  },
  'maintenance-page-server': {
    kind: 'warned',
    means:
      "a server element (`runtime: 'server'`) on the maintenance page: nothing of the space runs while it is shown, so it is drawn without its data",
    fix: "its words on the page itself; `{{ maintenance.message|default('Back in a few minutes.') }}` says what the owner told visitors, its own words when they said nothing"
  },
  'maintenance-page-action': {
    kind: 'warned',
    means:
      'something on the maintenance page a visitor would press and fail with: a form, a flow that asks the server (`auth`, `actions`, `queries`, `webHook`), or a link to a page of the space — which shows the maintenance page again',
    fix: 'left out: the page says what is happening and when it is back, with nothing to press (a link to another site is fine)'
  },
  'page-route-reserved': {
    kind: 'refused',
    means: "a page under `/fn`, where the space's functions answer",
    fix: 'another slug'
  },
  'page-access-level': {
    kind: 'refused',
    means: 'an `accessLevel` that is not one the router reads',
    fix: 'one of the values the message lists'
  },
  'page-access': {
    kind: 'refused',
    means:
      'a page `access` the server cannot keep: no permissions, one that is not a name, or any on a page only for signed-out visitors',
    fix: "`access: { permissions: ['…'] }` with at least one permission name and no `accessLevel: 'public'`, or no `access` for a page anybody may see"
  },
  'page-target-unknown': {
    kind: 'refused',
    means: 'a link or `navigate` to a page id that does not exist',
    fix: "an existing page id, or a path with its slash (`'/about'`)"
  },
  'page-path-unknown': {
    kind: 'warned',
    means:
      'a link or `navigate` to a path no page of the space answers and no redirect takes on — a page not made yet, or a typo',
    fix: "a path a page answers (its folder and slug), the page's id, or `mode: 'external'` for one the server answers itself"
  },
  'page-target-url': {
    kind: 'refused',
    means: 'a URL, `mailto:` or `tel:` in a link left in page mode',
    fix: "`mode: 'external'`"
  },
  'redirect-target-unknown': {
    kind: 'refused',
    means: 'a page that sends visitors it is not for to a page the space does not have',
    fix: "a page's id or slug (`''` is the home page), or a full URL"
  },
  'redirect-loop': {
    kind: 'refused',
    means: 'pages that send a visitor they are not for to each other, or one that sends them to itself',
    fix: 'send them to a page they may see — the sign-in, for one signed out — or to a full URL'
  },
  'redirect-invalid': {
    kind: 'refused',
    means:
      "one of the space's `redirects` that cannot work: `from` no address of the site or said twice, `to` no page, address or URL, or taking a parameter `from` does not have",
    fix: "`{ from: '/pricing', to: 'plans' }` — a page's id or slug, `/files/menu.pdf` or a full URL; `{ from: '/blog/{{slug}}', to: '/articles/{{slug}}' }`"
  },
  'redirect-target-missing': {
    kind: 'warned',
    means: 'a redirect to a page that is not there or is switched off, or to an address no page answers: a 404 still',
    fix: 'another page, or the redirect removed'
  },
  'redirect-circle': {
    kind: 'warned',
    means: 'redirects that lead to each other: their visitors get a 404',
    fix: 'each sent to a page'
  },
  'redirect-shadowed': {
    kind: 'warned',
    means: 'a redirect from an address a page answers: the page always wins, so it is never used',
    fix: 'the redirect removed, or the page given another slug'
  },
  'when-refused-conflict': {
    kind: 'refused',
    means: "a page's `whenRefused: 'notFound'` beside `unauthorizedRedirect`, or on a page nobody is refused",
    fix: "keep the redirect or the not found; give the page `access` or `accessLevel: 'authenticated'`"
  },
  'robots-unknown': {
    kind: 'refused',
    means: "a page's `robots` with a directive no search engine reads, or none",
    fix: "`robots: 'noindex'`, `'noindex, nofollow'` — or leave it out, and the page is indexed"
  },
  'robots-txt-line': {
    kind: 'refused',
    means: "a line of the space's `settings.robotsTxt` that no crawler reads, or one with no `User-agent`",
    fix: '`User-agent: *` then `Allow: /`, `Disallow: /overlay` — each line `Field: value`, or a comment'
  },
  'share-image-invalid': {
    kind: 'refused',
    means:
      "a page's `seoImage` that is neither a file of the site, an address nor a template — or a `seoImageAlt` with no picture",
    fix: "`seoImage: '/og/home.png'` (in public/), `'https://…'` or `'{{ apiContainer_room.cover }}'`, with `seoImageAlt` saying what it shows"
  },
  'og-type-unknown': {
    kind: 'refused',
    means: "a page's `seoType` that Open Graph does not name",
    fix: "`seoType: 'article'`, `'profile'`, `'music.playlist'` — or leave it out, and the page is a `website`"
  },
  'space-identity-invalid': {
    kind: 'refused',
    means:
      "the space's `siteName`, `language`, `favicon`, `shareImage` or `themeColor` written as nothing a head reads",
    fix: "`siteName: 'My site'`, `language: 'en'`, `favicon: '/favicon.svg'`, `shareImage: '/og.png'`, `themeColor: { light: '#fbf7f0', dark: '#0b0a10' }`"
  },
  'structured-data-shape': {
    kind: 'refused',
    means: "a page's `structuredData` item with no `@context` or `@type`, or a value JSON cannot carry",
    fix: "`structuredData: { '@context': 'https://schema.org', '@type': 'SportsEvent', name: '…' }`"
  },
  'page-template': {
    kind: 'refused',
    means:
      "a template in a page's `seoTitle`, `seoDescription`, `notFound` or a text of its `structuredData` that reads what is not there when the server answers — anything but the page's `runtime: 'server'` providers that are not deferred and `navigation` — or cannot be read",
    fix: "read the record from a provider with `runtime: 'server'` and no `defer` on the page or its layout — `'{{ apiContainer_post.title }} — Blog'` — or words of its own"
  },
  'declared-callback-target': {
    kind: 'refused',
    means:
      'a `declaredCallback` target with a key beside `on` and `params` — read nowhere, so the step runs without it',
    fix: "the value in `params`: `{ on: 'calendar', params: { date } }`"
  },
  'folder-undeclared': {
    kind: 'refused',
    means: 'a page, a layout or a folder filed in a folder the space does not declare',
    fix: "declare it on the space — `pageFolders: [{ id: 'docs', name: 'Docs' }]`, its slug starting its pages' addresses — or use the name it suggests"
  },
  'page-nav-invalid': {
    kind: 'refused',
    means: "a page's `nav` without a label, with an order that is no number, or on a page with no one address to list",
    fix: "`nav: { label: 'Pets', order: 3 }` on a page whose path takes no param — a page per record is reached from its list"
  },
  'folder-cycle': {
    kind: 'refused',
    means: 'a page folder inside itself',
    fix: 'a `parent` that leads to the top'
  },
  'layout-undeclared': {
    kind: 'refused',
    means: 'a page or a layout inside a layout the space does not declare',
    fix: "the layout's id, or declare it in `layouts`"
  },
  'layout-slot-unknown': {
    kind: 'refused',
    means: 'a layout `slot` that is not an element inside that layout',
    fix: 'the id of the element in the shell where the body goes'
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
