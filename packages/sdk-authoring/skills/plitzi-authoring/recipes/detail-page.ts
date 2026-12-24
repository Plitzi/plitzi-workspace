/**
 * A page per record: a card links to `/products/<slug>`, and the detail page narrows the same file to the product its
 * address names — with a message, not an empty page, when no product has that name, and status 404: the provider is
 * resolved on the server, and `notFound` says when its answer holds nothing for this address. Data that did not arrive
 * has words of its own (`hasError`): told as "no product", a setting or a connection gone wrong would never be found.
 */
import { apiContainer, container, heading, link, list, listItem, text } from '@plitzi/sdk-authoring';

import type { SpaceSpec } from '@plitzi/sdk-authoring';

export const recipe: SpaceSpec = {
  name: 'Detail',
  permanentUrl: 'detail',
  settings: { siteName: 'Detail', language: 'en', shareImage: '/og.png' },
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
              id: 'catalog',
              query: '/data/products.json',
              cache: true,
              children: [
                list({
                  id: 'products',
                  items: 'catalog.data.products',
                  children: [
                    listItem({
                      children: [
                        // An attribute reads a name with filters, spelled in full.
                        link({
                          href: '/products/{{ list_products.item.slug|url_encode }}',
                          children: [text({ from: 'products.item.title' })]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    },
    {
      id: 'product',
      name: 'Product',
      slug: 'products/:slug',
      body: [
        container({
          subType: 'main',
          children: [
            apiContainer({
              id: 'catalog-one',
              query: '/data/products.json',
              runtime: 'server',
              notFound: "{{ not (source.data.products|find('slug', navigation.routeParams.slug)) }}",
              children: [
                list({
                  id: 'this-product',
                  from: 'catalog-one.data.products',
                  as: '{{ source|filter(p => p.slug == navigation.routeParams.slug) }}',
                  visible: {
                    source: 'catalog-one.data.products',
                    template: "{{ source|find('slug', navigation.routeParams.slug) }}"
                  },
                  children: [listItem({ children: [heading({ subType: 'h1', from: 'this-product.item.title' })] })]
                }),
                text('No product by that name.', {
                  visible: {
                    source: 'catalog-one.data.products',
                    template: "{{ source is defined and not (source|find('slug', navigation.routeParams.slug)) }}"
                  }
                }),
                text('We could not load this product. Try again in a moment.', { visible: 'catalog-one.hasError' })
              ]
            })
          ]
        })
      ]
    }
  ]
};
