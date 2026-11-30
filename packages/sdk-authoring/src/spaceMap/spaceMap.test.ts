import { describe, expect, it } from 'vitest';

import {
  apiContainer,
  authorSpace,
  button,
  component,
  container,
  defineAction,
  form,
  link,
  navigate,
  onClick,
  onSubmit,
  runServerAction,
  text
} from '../index';
import { spaceMapChain } from './chain';
import { spaceMapOf } from './spaceMap';

import type { SpaceSpec } from '../index';
import type { ActionEntry } from '@plitzi/sdk-shared';

/**
 * A small shop as a map reads it: a layout whose menu every page draws, a component placed on one page, pages that run
 * actions from their flows and for their data, a members page that sends a stranger to the sign-in — and actions that
 * run on a clock, from a sender outside, on a tenant's event, or on nothing at all.
 */

const subscribe = defineAction({
  id: 'subscribe',
  name: 'Subscribe',
  trigger: { type: 'call', access: 'public', input: { email: { type: 'text', required: true } } },
  steps: [
    { id: 'kept', task: 'kv.set', params: { key: 'subscriber:{{ input.email }}', value: '1' } },
    {
      id: 'told',
      task: 'email.send',
      params: { credential: 'shop-smtp', to: '{{ input.email }}', subject: 'Hi', text: 'Hi' }
    }
  ],
  output: '{"ok": true}'
});

const products = defineAction({
  id: 'products',
  name: 'Products',
  trigger: { type: 'render', access: 'public' },
  steps: [
    { id: 'read', task: 'http.request', params: { url: 'https://api.shop.example/v1/products', method: 'GET' } },
    { id: 'priced', task: 'shop.price', params: {} }
  ],
  output: '{{ read.body|json_encode }}'
});

const nightly = defineAction({
  id: 'nightly',
  name: 'Nightly',
  trigger: { type: 'schedule', cron: '0 3 * * *' },
  steps: [{ id: 'swept', task: 'kv.get', params: { key: 'subscribers' } }],
  output: '{"ok": true}'
});

const paid = defineAction({
  id: 'paid',
  name: 'Paid',
  trigger: { type: 'webhook', access: 'public', verify: { credential: 'stripe-signing' } },
  steps: [{ id: 'noted', task: 'settings.get', params: { defaults: '{"supportEmail": "a@b.example"}' } }],
  output: '{"ok": true}'
});

const told = defineAction({
  id: 'told',
  name: 'Tell a tenant',
  trigger: { type: 'later', input: { event: { type: 'text' } } },
  steps: [{ id: 'sent', task: 'tenant.notify', params: { subject: 'x', text: 'y' } }],
  output: '{"ok": true}'
});

const forgotten = defineAction({
  id: 'forgotten',
  name: 'Forgotten',
  trigger: { type: 'call', access: 'session' },
  steps: [{ id: 'nothing', task: 'transform.json', params: { value: '{}' } }],
  output: '{"ok": true}'
});

const ACTIONS: ActionEntry[] = [subscribe, products, nightly, paid, told, forgotten];

const shop: SpaceSpec = {
  name: 'Shop',
  permanentUrl: 'shop',
  layouts: [
    {
      id: 'frame',
      label: 'Frame',
      body: [
        container({
          id: 'menu',
          children: [link({ id: 'to-catalog', href: '/catalog', mode: 'internal', content: 'Catalog' })]
        }),
        container({ id: 'frame-slot' })
      ]
    }
  ],
  components: [
    {
      id: 'newsletter',
      label: 'Newsletter',
      root: form({
        id: 'newsletter-form',
        managedByInteractions: true,
        flows: [[onSubmit(), runServerAction({ actionId: 'subscribe', input: { email: '{{ x }}' } })]],
        children: [button({ subType: 'submit', content: 'Join' })]
      })
    }
  ],
  pages: [
    {
      id: 'home',
      name: 'Home',
      slug: '',
      layout: { id: 'frame', slot: 'frame-slot' },
      body: [
        component('newsletter', { id: 'home-newsletter' }),
        link({ id: 'to-account', href: 'account', mode: 'page', content: 'Account' }),
        link({ id: 'to-nowhere', href: '/gone', mode: 'internal', content: 'Gone' }),
        link({ id: 'to-computed', href: '/{{ state.slug }}', mode: 'internal', content: 'Computed' })
      ]
    },
    {
      id: 'catalog',
      name: 'Catalog',
      slug: 'catalog',
      layout: { id: 'frame', slot: 'frame-slot' },
      body: [
        apiContainer({ id: 'catalog-data', runtime: 'server', action: 'products', children: [text({ content: 'x' })] }),
        button({
          id: 'buy',
          content: 'Buy',
          flows: [[onClick(), runServerAction({ actionId: 'checkout' }), navigate({ urlType: 'page', url: 'home' })]]
        })
      ]
    },
    {
      id: 'account',
      name: 'Account',
      slug: 'account',
      accessLevel: 'authenticated',
      unauthorizedRedirect: 'sign-in',
      body: [text({ content: 'yours' })]
    },
    { id: 'sign-in', name: 'Sign in', slug: 'sign-in', accessLevel: 'public', body: [text({ content: 'in' })] }
  ]
};

const mapOf = () => {
  const { schema } = authorSpace(shop);
  const withHooks = {
    ...schema,
    settings: { ...schema.settings, tenants: { hooks: { suspended: 'told', served: 'nobody' } } }
  };

  return spaceMapOf({
    schema: withHooks as typeof schema,
    actions: ACTIONS.map(action => ({ identifier: action.id, name: action.document.name, document: action.document }))
  });
};

describe('spaceMapOf', () => {
  it('says what each page runs, from which flow, and through the layout or component that holds it', () => {
    const { calls } = mapOf();

    expect(calls).toContainEqual({
      page: 'home',
      action: 'subscribe',
      via: 'flow',
      elementId: 'newsletter-form',
      event: 'onSubmit',
      through: { kind: 'component', id: 'newsletter', label: 'Newsletter' }
    });
    expect(calls).toContainEqual({ page: 'catalog', action: 'products', via: 'data', elementId: 'catalog-data' });
  });

  it('draws the ways between pages — a link, a flow’s navigate, a redirect — each through what holds it', () => {
    const { links } = mapOf();

    expect(links).toEqual(
      expect.arrayContaining([
        { from: 'home', to: 'account', via: 'link', elementId: 'to-account' },
        // The layout's menu is on every page in it: the catalog does not link to itself.
        {
          from: 'home',
          to: 'catalog',
          via: 'link',
          elementId: 'to-catalog',
          through: { kind: 'layout', id: 'frame', label: 'Frame' }
        },
        { from: 'catalog', to: 'home', via: 'navigate', elementId: 'buy' },
        { from: 'account', to: 'sign-in', via: 'redirect' }
      ])
    );
    expect(links.some(entry => entry.from === 'catalog' && entry.to === 'catalog')).toBe(false);
  });

  it('files each action by how it starts, and says its triggers and the tenant events handed to it', () => {
    const byId = Object.fromEntries(mapOf().actions.map(action => [action.id, action]));

    expect(byId.subscribe).toMatchObject({ origin: 'pages', calledBy: ['home'] });
    expect(byId.products).toMatchObject({ origin: 'data', calledBy: ['catalog'] });
    expect(byId.nightly).toMatchObject({ origin: 'schedule', triggers: [{ type: 'schedule', cron: '0 3 * * *' }] });
    expect(byId.paid).toMatchObject({ origin: 'webhook', triggers: [{ type: 'webhook', signed: true }] });
    expect(byId.told).toMatchObject({ origin: 'hook', hooks: ['suspended'] });
    expect(byId.forgotten).toMatchObject({ origin: 'unused', calledBy: [] });
  });

  it('says what each action reaches, whether it writes, and the space’s own code by its namespace', () => {
    const { resources, uses } = mapOf();

    expect(resources.map(resource => resource.id)).toEqual(
      expect.arrayContaining(['kv', 'email', 'http:api.shop.example', 'code:shop', 'settings', 'tenants'])
    );
    expect(resources.find(resource => resource.id === 'email')?.details).toEqual(['shop-smtp']);
    expect(uses).toContainEqual({ action: 'subscribe', resource: 'kv', tasks: ['kv.set'], writes: true });
    expect(uses).toContainEqual({ action: 'nightly', resource: 'kv', tasks: ['kv.get'], writes: false });
    expect(uses).toContainEqual({
      action: 'products',
      resource: 'http:api.shop.example',
      tasks: ['http.request'],
      writes: false
    });
    // The flow's own steps reach nothing.
    expect(uses.some(use => use.action === 'forgotten')).toBe(false);
  });

  it('says every reference to something the space does not have — never drops it — and leaves computed ones out', () => {
    const { missing } = mapOf();

    expect(missing).toEqual(
      expect.arrayContaining([
        { kind: 'action', name: 'checkout', from: 'catalog', elementId: 'buy' },
        { kind: 'page', name: '/gone', from: 'home', elementId: 'to-nowhere' },
        { kind: 'action', name: 'nobody', from: 'hook:served' }
      ])
    );
    expect(missing.some(entry => entry.elementId === 'to-computed')).toBe(false);
  });

  // A space serving tenants answers `/` with its own home at its address and with the tenant's home under a tenant: the
  // salon's logo linking to `/` was drawn as a link to the product's landing from every page of the salon.
  it('follows a path where the page it is on is served: a tenant’s page to the tenant’s, a shared one to both', () => {
    const { schema } = authorSpace({
      name: 'Salons',
      permanentUrl: 'salons',
      pages: [
        { id: 'landing', name: 'Landing', slug: '', body: [text({ content: 'Product' })] },
        {
          id: 'salon-home',
          name: 'Salon home',
          slug: 'salon',
          body: [link({ id: 'salon-logo', href: '/', mode: 'internal', content: 'Salon' })]
        },
        {
          id: 'sign-in',
          name: 'Sign in',
          slug: 'sign-in',
          body: [link({ id: 'back-home', href: '/', mode: 'internal', content: 'Home' })]
        }
      ]
    });
    // Its own page at `/` under a tenant is the salon's home; the landing is served only at the space's address.
    const flat = {
      ...schema.flat,
      landing: { ...schema.flat.landing, attributes: { ...schema.flat.landing.attributes, tenant: 'none' } },
      'salon-home': {
        ...schema.flat['salon-home'],
        attributes: { ...schema.flat['salon-home'].attributes, slug: '', default: false, tenant: 'required' }
      }
    };
    const { links } = spaceMapOf({
      schema: {
        flat,
        pages: schema.pages,
        pageFolders: schema.pageFolders,
        components: schema.components,
        settings: { tenants: { brand: {} } }
      },
      actions: []
    });

    expect(links.filter(entry => entry.from === 'salon-home').map(entry => entry.to)).toEqual([]);
    expect(
      links
        .filter(entry => entry.from === 'sign-in')
        .map(entry => entry.to)
        .sort()
    ).toEqual(['landing', 'salon-home']);
  });

  it('says a card’s whole chain: a resource back to every page that runs what reaches it, a page on to what it reaches', () => {
    const map = mapOf();

    // The kept data: written by the subscription — run by the home page through its component — and read every night.
    expect(spaceMapChain(map, { kind: 'resource', id: 'kv' })).toMatchObject({
      actions: ['subscribe', 'nightly'],
      pages: ['home'],
      resources: ['kv']
    });
    // The home page: what it runs and what that reaches, and the pages a step away — no further.
    const home = spaceMapChain(map, { kind: 'page', id: 'home' });
    expect(home).toMatchObject({ actions: ['subscribe'], resources: ['kv', 'email'] });
    // The not-found page authoring adds leads home too.
    expect(home.pages.sort()).toEqual(['account', 'catalog', 'home', 'plitzi-not-found']);
    expect(spaceMapChain(map, { kind: 'action', id: 'products' })).toMatchObject({
      pages: ['catalog'],
      resources: ['http:api.shop.example', 'code:shop']
    });
  });
});
