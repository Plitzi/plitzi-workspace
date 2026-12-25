import type { AuthoringCodeEntry } from './entry';

/** The space and its settings. */
export const SPACE_CODES = {
  'permanent-url-invalid': {
    kind: 'refused',
    means:
      "a space's `permanentUrl` missing, or not a host's label: it is its sub-domain (`<permanentUrl>.plitzi.app`), so one that is not serves nothing",
    fix: "`permanentUrl: 'cafe-lumen'` — 1 to 63 lowercase letters, digits or hyphens, starting and ending with a letter or a digit"
  },
  'no-pages': {
    kind: 'refused',
    means: 'a space with no pages',
    fix: "`pages: [{ id: 'home', name: 'Home', slug: '', body: [] }]`"
  },
  'withheld-page-invalid': {
    kind: 'refused',
    means: '`settings.withheldPage` naming no page of the space, or one with an `access` of its own',
    fix: "the id or slug of a page every visitor may see: `withheldPage: 'no-access'`"
  },
  'setting-value': {
    kind: 'refused',
    means:
      'a setting written as another thing than what reads it takes — a number for `siteName`, one text for `keptState`',
    fix: "as its type says: `siteName: 'Lumen'`, `keptState: ['cart']`, `keepState: true`"
  },
  'setting-unknown': {
    kind: 'warned',
    means: 'a key under `settings` that is no setting of a space, so nothing reads it',
    fix: 'the setting it was meant as, or remove it'
  },
  'setting-misplaced': {
    kind: 'refused',
    means: '`settings.computed`, `settings.channels` or `settings.redirects` written inside `settings`',
    fix: '`computed`, `channels` and `redirects` at the top of the space'
  },
  'state-key-list': {
    kind: 'refused',
    means: '`settings.transientState` / `paintedState` / `browserState` that is not a list of top-level state keys',
    fix: "`transientState: ['demoStep']` — a dotted path names its top key"
  },
  'state-painted-and-transient': {
    kind: 'refused',
    means: 'a state key both painted (kept for the server) and transient (never kept)',
    fix: 'remove it from one of the two'
  },
  'state-kept-and-transient': {
    kind: 'refused',
    means: '`keptState` (the only keys kept) and `transientState` (the keys left out) both said',
    fix: 'one of the two: `keptState` when few keys are kept, `transientState` when few are not'
  },
  'state-painted-not-kept': {
    kind: 'refused',
    means: 'a `paintedState` key that `keptState` does not keep — the server draws with what is kept',
    fix: 'add it to `keptState`, or leave it out of `paintedState`'
  },
  'state-browser-not-kept': {
    kind: 'refused',
    means: 'a `browserState` key the space does not keep — transient, or not in `keptState`',
    fix: 'keep it, or leave it out of `browserState`'
  },
  'site-name-missing': {
    kind: 'warned',
    means: 'no `settings.siteName` — a tab and a shared link call the site by a page title alone',
    fix: "`settings.siteName: 'My site'`"
  },
  'site-language-missing': {
    kind: 'warned',
    means: 'no `settings.language` — its pages carry no `lang`, and a screen reader guesses',
    fix: "`settings.language: 'en'` (`es`, `es-MX`)"
  },
  'site-file-missing': {
    kind: 'warned',
    means:
      'a picture, a video, a `.json` query, `favicon`, `shareImage` or `seoImage` naming a file of the site that `public/` does not have, its capitals included',
    fix: 'the file added to `public/`, or the address of one there is'
  },
  'share-image-missing': {
    kind: 'suggested',
    means:
      'no `settings.shareImage`, and a page anyone may open names no picture of its own — a link to it shows the one the server makes, if it makes one',
    fix: "`settings.shareImage: '/og.png'` (about 1200×630), or each page's `seoImage`"
  },
  'kept-state-without-keep-state': {
    kind: 'warned',
    means: '`keptState` without `keepState` — nothing is kept in the first place',
    fix: '`settings.keepState: true`, or remove `keptState`'
  },
  'transient-state-without-keep-state': {
    kind: 'warned',
    means: '`transientState` without `keepState` — nothing is kept in the first place',
    fix: '`settings.keepState: true`, or remove `transientState`'
  },
  'painted-state-without-keep-state': {
    kind: 'warned',
    means: '`paintedState` without `keepState` — nothing is kept for the server to draw with',
    fix: '`settings.keepState: true`, or remove `paintedState`'
  },
  'browser-state-without-keep-state': {
    kind: 'warned',
    means: '`browserState` without `keepState` — nothing is kept in the first place',
    fix: '`settings.keepState: true`, or remove `browserState`'
  },
  'visitor-roles': {
    kind: 'refused',
    means: '`settings.visitorRoles` written in a shape the runtime does not read',
    fix: 'the shape the message gives'
  },
  tenants: {
    kind: 'refused',
    means: '`settings.tenants` written in a shape the runtime does not read — a brand field, a token, a role',
    fix: 'the field the message names'
  },
  'font-invalid': {
    kind: 'refused',
    means: 'a font the space cannot load as declared',
    fix: 'the field the message names'
  },
  'notifications-shape': {
    kind: 'refused',
    means: '`notifications` with a field it does not have, or a value that is not one CSS value',
    fix: "the field it suggests, or one it lists; one CSS value, like 'var(--card)', '12px' or '500'"
  },
  'unknown-field': {
    kind: 'refused',
    means: 'a field the space, a page, an element, a binding or a step does not have',
    fix: "the field it suggests; an element's attribute goes inside the factory's props (`button({ content })`)"
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
