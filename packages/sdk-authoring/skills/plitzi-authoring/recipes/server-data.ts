/**
 * Data in a server project (`create --mode server`): a JSON file of the project's own (`src/data/plans.json`, answering
 * `/data/plans.json`), read by the page server before it answers and never served — so the page arrives with the plans
 * in its HTML, their anchors in place, and nothing to fetch once the browser has it.
 *
 * - `runtime: 'server'` on the provider is the whole switch: server data is on unless a space turns it off.
 * - The answer is read exactly as in the browser — `plans.data.…` — so moving a provider between runtimes changes no
 *   binding.
 * - The page server resolves what a page and its layouts hold, never inside a component: the provider stays on the page
 *   and each row reaches the card component as a prop.
 * - `mockData` is what the builder shows while editing; the running page always reads the file.
 * - A `query` template reads the space's variables, `navigation` and the state the space paints (`state.<key>` for a
 *   key in `settings.paintedState`); the browser asks again when what it reads changes. Anything else is the browser's.
 * - An API's answer for the signed-in visitor (`credentials: 'include'`) is asked with their cookies only where the
 *   server names that API and trusts the space (`rsc.visitorCredentials`); anywhere else the provider's error says so.
 */
import { apiContainer, container, heading, list, listItem, styles, text } from '@plitzi/sdk-authoring';

import type { SpaceSpec } from '@plitzi/sdk-authoring';

const grid = styles('plan-grid', {
  display: 'grid',
  'grid-template-columns': 'repeat(auto-fill, minmax(220px, 1fr))',
  gap: '16px',
  margin: '0px',
  padding: '0px'
});

const card = styles('plan-card', { padding: '16px', 'border-radius': '12px', 'background-color': 'var(--card)' });

export const recipe: SpaceSpec = {
  name: 'Pricing',
  permanentUrl: 'pricing',
  settings: { siteName: 'Pricing', language: 'en', shareImage: '/og.png' },
  variables: { color: { card: { light: '#ffffff', dark: '#16161d', default: '#ffffff' } } },
  components: [
    {
      id: 'plan-card',
      props: { item: { type: 'json', description: 'The plan: name and price' } },
      // The row of the list: an `<li>` reading the plan it was handed.
      root: listItem({
        id: 'plan-item',
        class: card,
        children: [heading({ subType: 'h3', from: 'props.item.name' }), text({ from: 'props.item.price' })]
      })
    }
  ],
  pages: [
    {
      id: 'home',
      name: 'Home',
      slug: '',
      body: [
        container({
          subType: 'main',
          children: [
            apiContainer({
              id: 'plans',
              query: '/data/plans.json',
              runtime: 'server',
              mockData: { plans: [{ name: 'Starter', price: '$0' }] },
              children: [
                // `plans.data.plans` — the file's `plans` — in either runtime.
                list({ id: 'plan-list', class: grid, items: 'plans.data.plans', row: 'plan-card' }),
                text('No plans yet.', {
                  visible: { source: 'plans.data.plans', template: '{{ source is defined and source|length == 0 }}' }
                })
              ]
            })
          ]
        })
      ]
    }
  ]
};
