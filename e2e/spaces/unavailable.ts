import { apiContainer, authorSpace, heading, link, paragraph, text } from '@plitzi/sdk-authoring';

import type { AuthoredSpace } from '@plitzi/sdk-authoring';

/**
 * A café whose services are down: its checkout cannot go without the payments service (`essential`), its blog can
 * without its feed. Its unavailable page, drawn in every case, says why.
 */
export const UNAVAILABLE_IDS = {
  home: 'cafe-home',
  checkout: 'cafe-checkout',
  blog: 'cafe-blog',
  down: 'cafe-down',
  toCheckout: 'to-checkout',
  toBlog: 'to-blog',
  reason: 'down-reason'
};

export const UNAVAILABLE_TEXT = {
  home: 'Café Lumen',
  prices: 'Today’s prices',
  blog: 'From the blog',
  down: 'Back in a moment'
};

/** `service`: where the space's providers ask, which answers every request with a 500. */
export const unavailableSpace = (service: string): AuthoredSpace =>
  authorSpace({
    name: 'Unavailable',
    permanentUrl: 'unavailable',
    pages: [
      {
        id: UNAVAILABLE_IDS.home,
        name: 'Home',
        slug: '',
        body: [
          heading(UNAVAILABLE_TEXT.home, { subType: 'h1' }),
          link({
            id: UNAVAILABLE_IDS.toCheckout,
            href: '/checkout',
            mode: 'internal',
            target: 'self',
            content: 'Checkout'
          }),
          link({ id: UNAVAILABLE_IDS.toBlog, href: '/blog', mode: 'internal', target: 'self', content: 'Blog' })
        ]
      },
      {
        id: UNAVAILABLE_IDS.checkout,
        name: 'Checkout',
        slug: 'checkout',
        body: [
          apiContainer({
            id: 'payments',
            runtime: 'server',
            essential: true,
            query: `${service}/payments`,
            method: 'get',
            children: [paragraph(UNAVAILABLE_TEXT.prices)]
          })
        ]
      },
      {
        id: UNAVAILABLE_IDS.blog,
        name: 'Blog',
        slug: 'blog',
        body: [
          heading(UNAVAILABLE_TEXT.blog, { subType: 'h1' }),
          apiContainer({
            id: 'feed',
            runtime: 'server',
            query: `${service}/feed`,
            method: 'get',
            children: [paragraph('A post')]
          })
        ]
      },
      {
        id: UNAVAILABLE_IDS.down,
        name: 'Down',
        type: 'unavailable',
        body: [
          heading(UNAVAILABLE_TEXT.down, { subType: 'h1' }),
          text('', { id: UNAVAILABLE_IDS.reason, bind: { content: 'unavailable.reason' } })
        ]
      }
    ]
  });
