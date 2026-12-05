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
  'page-catch-all-default': {
    kind: 'refused',
    means: "the page of every address no other answers (`slug: '*'`) marked the home",
    fix: "`isDefault` on the page at `''`, or left out: the page at `''` is the home"
  },
  'not-found-twice': {
    kind: 'refused',
    means:
      "two pages answering every address nothing else does (`slug: '*'`) in the same place — the space, or one folder: the router would pick one, and an address land on whichever it picked",
    fix: "one per place: the other given a slug of its own, or moved to the folder whose addresses it answers (a folder's answers its own, the space's the rest)"
  },
  'maintenance-page-twice': {
    kind: 'refused',
    means: 'two pages marked the maintenance page (`maintenancePage`): the server would draw whichever it found first',
    fix: '`maintenancePage` on one page of the space; the others left without it'
  },
  'maintenance-page-role': {
    kind: 'refused',
    means:
      "the maintenance page (`maintenancePage`) is the home or a 404 page (`slug: '*'`), which visitors land on while it is not under maintenance",
    fix: 'a page of its own for maintenance, with a slug of its own and no `isDefault`'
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
    means: 'a page `access` the server cannot keep: no permissions, or one that is not a name',
    fix: "`access: { permissions: ['…'] }` with at least one permission name, or no `access` for a page anybody may see"
  },
  'page-target-unknown': {
    kind: 'refused',
    means: 'a link or `navigate` to a page id that does not exist',
    fix: "an existing page id, or a path with its slash (`'/about'`)"
  },
  'page-path-unknown': {
    kind: 'warned',
    means: 'a link or `navigate` to a path no page of the space answers — a page not made yet, or a typo',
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
