/**
 * Filter and sort a list: a select writes the chosen category to `state`, and the list is bound through a template
 * that hands over its VALUE — only the matching rows are rendered, with a count and an empty state over the same rows.
 */
import { apiContainer, container, formControl, list, listItem, named, on, setState, text } from '@plitzi/sdk-authoring';

import type { SpaceSpec } from '@plitzi/sdk-authoring';

// One predicate, read three times: the rows, their count, and whether there are none.
const shown =
  "source|filter(p => (state.category ?? 'all') == 'all' or p.category == state.category)|sort((a, b) => a.price - b.price)";

export const recipe: SpaceSpec = {
  name: 'Filtered',
  permanentUrl: 'filtered',
  settings: { siteName: 'Filtered', language: 'en', shareImage: '/og.png' },
  pages: [
    {
      id: 'home',
      name: 'Home',
      slug: '',
      body: [
        container({
          subType: 'main',
          children: [
            // A control outside a form keeps its own value and fires `onChange` with `{ value, name }`: no form needed.
            formControl({
              name: 'category',
              label: 'Category',
              subType: 'select',
              options: [
                { label: 'Everything', value: 'all' },
                { label: 'Processors', value: 'cpu' },
                { label: 'Graphics cards', value: 'gpu' }
              ],
              defaultValue: 'all',
              flows: [
                [
                  named('picked', on('onChange')),
                  setState({ key: 'category', type: 'text', value: '{{ picked.value }}' })
                ]
              ]
            }),
            apiContainer({
              id: 'catalog',
              query: '/data/products.json',
              cache: true,
              children: [
                text({ from: 'catalog.data.products', as: `{{ ${shown}|length }} shown` }),
                list({
                  id: 'shown',
                  from: 'catalog.data.products',
                  as: `{{ ${shown} }}`,
                  children: [listItem({ children: [text({ from: 'shown.item.title' })] })]
                }),
                text('Nothing in that category.', {
                  visible: {
                    source: 'catalog.data.products',
                    template: `{{ source is defined and ${shown}|length == 0 }}`
                  }
                })
              ]
            })
          ]
        })
      ]
    }
  ]
};
