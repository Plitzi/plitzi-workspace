import { notFound } from './notFound.ts';
import { container, heading, paragraph } from '../../elements';
import { styles } from '../../style';

import type { SpaceSpec } from '../../schema';

/**
 * The space, declared — and nothing in it yet but what every space starts from: tokens for both themes, a layout the
 * pages render in, and one page.
 *
 * Add a page to `pages`, chrome every page shares (a header, a footer) to the layout around `site-main`, and a look
 * used twice as a class beside the ones below. Name anything a test, a binding or an agent should point at.
 */

/** The page around every page: the background, the type, and the column the pages render in. */
const shell = styles('shell', {
  display: 'flex',
  'flex-direction': 'column',
  'min-height': '100vh',
  'background-color': 'var(--background)',
  color: 'var(--foreground)',
  'font-family': 'system-ui, sans-serif'
});

const main = styles('main', { width: '100%', 'max-width': '1120px', margin: '0px auto', padding: '48px 24px' });

/** The line under a page's title: the palette's quiet colour. */
const lede = styles('lede', { color: 'var(--muted)', margin: '8px 0px 0px' });

/** The space: its pages, layout, styles and theme — what `npm run author` writes as the space's documents. */
export const space: SpaceSpec = {
  name: 'Empty space',
  permanentUrl: 'empty-space',
  // What search engines may crawl, served at /robots.txt: everything. A page kept out of search says it on the page
  // (`robots: 'noindex'`), where a crawler reads it.
  // What a tab and a shared link call the site, and the language its pages are read in. Its icon is Plitzi's and the
  // picture a link shows the server's until you choose your own: `favicon`, `shareImage`.
  settings: { siteName: 'Empty space', language: 'en', robotsTxt: 'User-agent: *\nAllow: /\n' },
  theme: { default: 'system', schemes: ['light', 'dark'] },
  // Every colour, per scheme: elements say `var(--name)`, so the palette changes here and nowhere else. Add one when a
  // look needs it — a colour declared and read by nothing is one authoring points out (`unused-token`).
  variables: {
    color: {
      background: { light: '#fbfbfd', dark: '#09090b', default: '#fbfbfd' },
      foreground: { light: '#17171c', dark: '#fafafa', default: '#17171c' },
      muted: { light: '#5f5f6e', dark: '#a1a1aa', default: '#5f5f6e' }
    }
  },
  layouts: [
    {
      id: 'site',
      body: [
        container({
          id: 'site-shell',
          class: shell,
          children: [container({ id: 'site-main', subType: 'main', class: main })]
        })
      ]
    }
  ],
  pages: [
    {
      id: 'home',
      name: 'Home',
      slug: '',
      layout: { id: 'site', slot: 'site-main' },
      // What the site is, for search engines: schema.org's words, in the head the server sends.
      structuredData: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Empty space' },
      body: [
        heading('Home', { id: 'home-title', subType: 'h1' }),
        paragraph({ id: 'home-lede', content: 'What this site is about, in a line.', class: lede })
      ]
    },
    notFound
  ]
};
