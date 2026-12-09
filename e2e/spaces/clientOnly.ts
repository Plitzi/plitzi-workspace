import {
  apiContainer,
  authorSpace,
  bindTemplate,
  button,
  link,
  onClick,
  paragraph,
  setState,
  text
} from '@plitzi/sdk-authoring';

import type { AuthoredSpace } from '@plitzi/sdk-authoring';

/**
 * What a page that renders a space with the SDK alone is built from: two pages and the links between them, a flow
 * that writes the page's state, a browser provider and one inside it asking with what the outer answered, and a
 * provider the server would draw — on a page with no server, which must say nothing and ask nothing.
 */

export const CLIENT_ONLY_IDS = {
  home: 'co-home',
  detail: 'co-detail',
  heading: 'co-heading',
  toDetail: 'co-to-detail',
  toHome: 'co-to-home',
  detailText: 'co-detail-text',
  press: 'co-press',
  pressed: 'co-pressed',
  catalog: 'co-catalog',
  catalogTitle: 'co-catalog-title',
  stock: 'co-stock',
  stockCount: 'co-stock-count',
  server: 'co-server',
  serverText: 'co-server-text'
};

/** Where the providers ask: relative, so to whatever origin serves the page. The stock path ends with the item's id. */
export const CLIENT_ONLY_PATHS = { catalog: '/__e2e/client-only/catalog', stock: '/__e2e/client-only/stock' };

const linkTo = (id: string, href: string, label: string) =>
  link({ id, href, mode: 'internal', target: 'self', children: [text(label, { id: `${id}-label` })] });

export const clientOnlySpace = (): AuthoredSpace =>
  authorSpace({
    name: 'client only',
    permanentUrl: 'client-only',
    rsc: { enabled: true },
    pages: [
      {
        id: CLIENT_ONLY_IDS.home,
        name: 'Home',
        slug: '',
        isDefault: true,
        body: [
          text('Rendered in the browser', { id: CLIENT_ONLY_IDS.heading }),
          linkTo(CLIENT_ONLY_IDS.toDetail, '/detail', 'Open the detail'),
          button({
            id: CLIENT_ONLY_IDS.press,
            content: 'Press',
            flows: [[onClick(), setState({ key: 'pressed', type: 'text', value: 'pressed' })]]
          }),
          text('not pressed', { id: CLIENT_ONLY_IDS.pressed, bind: { content: 'state.pressed' } }),
          apiContainer({
            id: CLIENT_ONLY_IDS.catalog,
            query: CLIENT_ONLY_PATHS.catalog,
            method: 'get',
            subType: 'section',
            children: [
              paragraph('', {
                id: CLIENT_ONLY_IDS.catalogTitle,
                bind: { content: `${CLIENT_ONLY_IDS.catalog}.data.title` }
              }),
              apiContainer({
                id: CLIENT_ONLY_IDS.stock,
                query: '',
                method: 'get',
                subType: 'section',
                bind: [
                  bindTemplate(
                    'query',
                    `${CLIENT_ONLY_IDS.catalog}.data.id`,
                    `{{ source ? '${CLIENT_ONLY_PATHS.stock}/' ~ source : '' }}`
                  )
                ],
                children: [
                  paragraph('', {
                    id: CLIENT_ONLY_IDS.stockCount,
                    bind: { content: `${CLIENT_ONLY_IDS.stock}.data.count` }
                  })
                ]
              })
            ]
          }),
          apiContainer({
            id: CLIENT_ONLY_IDS.server,
            action: 'client-only-feed',
            subType: 'section',
            runtime: 'server',
            // As authored until a server answers it: on a page with no server, never.
            children: [
              text('drawn by a server', {
                id: CLIENT_ONLY_IDS.serverText,
                bind: { content: `${CLIENT_ONLY_IDS.server}.title` }
              })
            ]
          })
        ]
      },
      {
        id: CLIENT_ONLY_IDS.detail,
        name: 'Detail',
        slug: 'detail',
        body: [
          text('The detail page', { id: CLIENT_ONLY_IDS.detailText }),
          linkTo(CLIENT_ONLY_IDS.toHome, '/', 'Back home')
        ]
      }
    ]
  });
