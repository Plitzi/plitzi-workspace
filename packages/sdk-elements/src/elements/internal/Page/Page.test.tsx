import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, it, expect, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { AuthContext } from '@plitzi/sdk-auth';
import { InteractionsContext } from '@plitzi/sdk-interactions';
import { DEFAULT_FAVICON } from '@plitzi/sdk-shared/schema';

import { Page } from './Page';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: true }
  })
}));

vi.mock('@plitzi/sdk-interactions', async importOriginal => {
  const { createContext } = await import('react');

  return {
    ...(await importOriginal<typeof import('@plitzi/sdk-interactions')>()),
    InteractionsContext: createContext({
      useInteractions: () => ({}),
      interactionsManager: { interactionTrigger: () => {} }
    })
  };
});

vi.mock('../LayoutContainer', async () => {
  const { useLayoutBody } =
    await vi.importActual<typeof import('../../../Element/LayoutBody')>('../../../Element/LayoutBody');

  return {
    default: function LayoutContainerMock({
      internalProps
    }: {
      internalProps: { id: string; plitziElementLayout: { slots: string[] } };
    }) {
      const body = useLayoutBody(internalProps.plitziElementLayout.slots[0]);

      return (
        <div data-layout={internalProps.id} data-slot={internalProps.plitziElementLayout.slots[0]}>
          {body}
        </div>
      );
    }
  };
});

const navigation = { routeParams: {}, queryParams: {} };

const shell = (id: string, attributes: Record<string, unknown> = {}) => ({
  id,
  attributes,
  definition: { rootId: id, label: id, type: 'layoutContainer', items: [], styleSelectors: { base: '' } }
});

describe('Page Tests', () => {
  // A document its server wrote keeps the page's head when the page goes: not into the next test's.
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  it('Render Component', () => {
    const { baseElement } = render(
      <StoreProvider value={{ navigation }}>
        <ElementContext value={skipHocEntry()}>
          <Page />
        </ElementContext>
      </StoreProvider>
    );

    expect(baseElement).toBeTruthy();
  });

  /**
   * The body sits in the innermost shell and that shell in the one around it — built from the outside in, so the
   * outer shell is the same element for a page that sits in it directly and for one nested a level deeper.
   */
  it('renders the body inside every shell of the chain, the outermost at the top', () => {
    const schema = {
      flat: {
        platform: shell('platform'),
        analytics: shell('analytics', { layout: 'platform', layoutContainer: 'platform-body' })
      }
    };
    const { container } = render(
      <StoreProvider value={{ navigation, schema }}>
        <ElementContext value={skipHocEntry()}>
          <Page layout="analytics" layoutContainer="analytics-body">
            <p>body</p>
          </Page>
        </ElementContext>
      </StoreProvider>
    );

    const outer = container.querySelector('[data-layout]');
    const inner = outer?.querySelector('[data-layout]');

    expect(outer?.getAttribute('data-layout')).toBe('platform');
    expect(outer?.getAttribute('data-slot')).toBe('platform-body');
    expect(inner?.getAttribute('data-layout')).toBe('analytics');
    expect(inner?.getAttribute('data-slot')).toBe('analytics-body');
    expect(inner?.querySelector('p')?.textContent).toBe('body');
  });

  it('renders the body as it is without a layout', () => {
    const { container } = render(
      <StoreProvider value={{ navigation, schema: { flat: {} } }}>
        <ElementContext value={skipHocEntry()}>
          <Page>
            <p>body</p>
          </Page>
        </ElementContext>
      </StoreProvider>
    );

    expect(container.querySelector('[data-layout]')).toBeNull();
    expect(container.querySelector('p')?.textContent).toBe('body');
  });

  it('writes its SEO into a head that is its own', async () => {
    document.title = 'Host';
    render(
      <>
        <StoreProvider value={{ navigation }}>
          <ElementContext value={skipHocEntry()}>
            <Page seoEnabled seoPageTitle="Tremor" seoPageDescription="Earthquakes" />
          </ElementContext>
        </StoreProvider>
      </>
    );

    await waitFor(() => expect(document.title).toBe('Tremor'));
  });

  it('titles a page that writes none as its server does, and leaves an application’s title alone', () => {
    const entry = skipHocEntry();
    const page = {
      id: entry.id,
      attributes: { name: 'Menu' },
      definition: { type: 'page', label: 'Menu', rootId: entry.id, items: [], styleSelectors: { base: '' } }
    };
    const drawn = (documentHead: object | false, seo: object = {}) => (
      <>
        <StoreProvider
          value={{
            navigation,
            schema: { flat: { [entry.id]: page }, settings: { siteName: 'Café Lumen' } },
            render: { documentHead }
          }}
        >
          <ElementContext value={entry}>
            <Page {...seo} />
          </ElementContext>
        </StoreProvider>
      </>
    );

    document.title = 'Host';
    render(drawn(false)).unmount();
    expect(document.title).toBe('Host');

    const { unmount } = render(drawn({}));
    expect(document.title).toBe('Menu — Café Lumen');
    unmount();

    // A description and no title: it said "Title".
    document.title = 'Host';
    render(drawn({}, { seoEnabled: true, seoPageDescription: 'What we bake.' }));
    expect(document.title).toBe('Menu — Café Lumen');
  });

  // Every tag the server wrote was in the page twice once it ran, and the last page's stayed as the visitor moved on.
  it('writes over the head its server wrote, once each, and keeps what already says the same', () => {
    const drawn = (seo: object) => (
      <StoreProvider
        value={{
          navigation,
          schema: { flat: {}, settings: { siteName: 'Café Lumen', language: 'en' } },
          render: { documentHead: { shareImage: '/_plitzi/share-image' } }
        }}
      >
        <ElementContext value={skipHocEntry()}>
          <Page {...seo} />
        </ElementContext>
      </StoreProvider>
    );
    const all = (selector: string) => [...document.head.querySelectorAll(selector)];
    document.head.innerHTML = [
      '<link rel="stylesheet" href="/its-own.css" />',
      '<meta property="og:title" content="Our bread" data-plitzi-head />',
      '<meta name="robots" content="noindex" data-plitzi-head />',
      '<meta property="og:site_name" content="Café Lumen" data-plitzi-head />',
      `<meta property="og:image" content="${window.location.origin}/_plitzi/share-image" data-plitzi-head />`,
      `<link rel="icon" href="${DEFAULT_FAVICON}" type="image/svg+xml" data-plitzi-head />`
    ].join('');
    const icon = all('link[rel="icon"]');

    const { unmount } = render(drawn({ seoEnabled: true, seoPageTitle: 'Our bread', seoRobots: 'noindex' }));
    const title = all('meta[property="og:title"]');
    expect(title).toHaveLength(1);
    expect(all('meta[property="og:image"]')).toHaveLength(1);
    expect(all('meta[name="twitter:card"]').map(tag => tag.getAttribute('content'))).toEqual(['summary_large_image']);
    expect(all('link[rel="icon"]')).toStrictEqual(icon);
    expect(all('link[rel="icon"]')[0]).toBe(icon[0]);
    unmount();
    expect(all('meta[property="og:title"]')[0]).toBe(title[0]);

    render(drawn({}));
    expect(all('meta[property="og:title"]').map(tag => tag.getAttribute('content'))).toEqual(['Café Lumen']);
    expect(all('meta[name="robots"]')).toEqual([]);
    expect(all('link[rel="stylesheet"]')).toHaveLength(1);
    expect(all('link[rel="icon"]')[0]).toBe(icon[0]);
  });

  it('keeps the JSON-LD its server wrote, its addresses read off the page’s own origin', () => {
    const json = '{"@type":"Organization","url":"https://cafe.example/"}';
    document.head.innerHTML = `<script type="application/ld+json" data-plitzi-head>${json}</script>`;
    const written = document.head.querySelector('script');
    render(
      <StoreProvider
        value={{ navigation: { ...navigation, origin: 'https://cafe.example' }, render: { documentHead: {} } }}
      >
        <ElementContext value={skipHocEntry()}>
          <Page seoEnabled seoStructuredData={[{ '@type': 'Organization', url: '{{ navigation.origin }}/' }]} />
        </ElementContext>
      </StoreProvider>
    );

    expect([...document.head.querySelectorAll('script')]).toHaveLength(1);
    expect(document.head.querySelector('script')).toBe(written);
  });

  it('takes its tags out of an application’s document when it goes, and gives it its language back', () => {
    document.head.innerHTML = '<title>Host</title><meta name="description" content="The host’s" />';
    document.documentElement.lang = 'fr';
    const { unmount } = render(
      <StoreProvider value={{ navigation, schema: { flat: {}, settings: { language: 'es' } } }}>
        <ElementContext value={skipHocEntry()}>
          <Page seoEnabled seoPageTitle="Tremor" />
        </ElementContext>
      </StoreProvider>
    );
    expect(document.documentElement.lang).toBe('es');

    unmount();
    expect(document.documentElement.lang).toBe('fr');
    expect(document.head.querySelectorAll('meta, link')).toHaveLength(1);
    expect(document.head.querySelector('meta')?.getAttribute('content')).toBe('The host’s');
  });

  it('says the record a detail page shows: a template read against its server providers and the address', async () => {
    document.title = 'Host';
    const node = (id: string, type: string, items: string[] = [], runtime?: 'server') => ({
      id,
      attributes: {},
      definition: { type, label: id, rootId: 'capsule-page', items, styleSelectors: { base: '' }, runtime }
    });
    const flat = {
      'capsule-page': node('capsule-page', 'page', ['capsule']),
      capsule: node('capsule', 'apiContainer', [], 'server')
    };
    render(
      <>
        <StoreProvider
          value={{
            navigation: { routeParams: { slug: 'montana-37' }, queryParams: {} },
            schema: { flat },
            rsc: { data: { capsule: { title: 'Montaña nº 37' } } }
          }}
        >
          <ElementContext value={skipHocEntry('capsule-page')}>
            <Page
              seoEnabled
              seoPageTitle="{{ apiContainer_capsule.title }} — Shop"
              seoPageDescription="Capsule {{ navigation.routeParams.slug }}"
            />
          </ElementContext>
        </StoreProvider>
      </>
    );

    await waitFor(() => expect(document.title).toBe('Montaña nº 37 — Shop'));
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('Capsule montana-37');
  });

  // A link to a space pasted in a chat showed no picture: the page now says one, as the server does, as it moves.
  it('says the picture a link shows, made whole, with the space’s name, language and icon', async () => {
    render(
      <>
        <StoreProvider
          value={{
            navigation,
            schema: {
              flat: {},
              settings: { customCss: '', siteName: 'Acme', language: 'es', favicon: '/favicon.svg' }
            }
          }}
        >
          <ElementContext value={skipHocEntry()}>
            <Page
              seoEnabled
              seoPageTitle="Late Night Jazz"
              seoPageDescription="Listening now"
              seoImage="/covers/jazz.png"
              seoImageAlt="A saxophone"
              seoType="music.playlist"
            />
          </ElementContext>
        </StoreProvider>
      </>
    );

    const content = (selector: string) => document.querySelector(selector)?.getAttribute('content');
    await waitFor(() => expect(content('meta[property="og:image"]')).toBe(`${window.location.origin}/covers/jazz.png`));
    expect(content('meta[property="og:image:alt"]')).toBe('A saxophone');
    expect(content('meta[property="og:type"]')).toBe('music.playlist');
    expect(content('meta[property="og:site_name"]')).toBe('Acme');
    expect(content('meta[name="twitter:card"]')).toBe('summary_large_image');
    expect(document.documentElement.getAttribute('lang')).toBe('es');
    expect(document.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/favicon.svg');
  });

  /**
   * The builder's canvas: the page is drawn in a frame, and the head its code would write is the editor's. A second
   * head manager there rewrote the host page's tags — the builder's own stylesheet with them — on every preview.
   */
  it('leaves a head that is not its own alone, with no head manager needed at all', async () => {
    document.title = 'Builder';
    render(
      <StoreProvider value={{ navigation, render: { ownsHead: false } }}>
        <ElementContext value={skipHocEntry()}>
          <Page seoEnabled seoPageTitle="Tremor" seoPageDescription="Earthquakes" />
        </ElementContext>
      </StoreProvider>
    );

    await new Promise(resolve => requestAnimationFrame(resolve));
    expect(document.title).toBe('Builder');
    expect(document.head.querySelector('meta[name="description"]')).toBeNull();
  });

  describe('documentScroll', () => {
    const drawn = (props: { documentScroll?: 'locked' | 'noBounce' }, renderSettings: Record<string, unknown> = {}) =>
      render(
        <StoreProvider value={{ navigation, render: renderSettings }}>
          <ElementContext value={skipHocEntry()}>
            <Page {...props} />
          </ElementContext>
        </StoreProvider>
      );

    /** A tablet's finger on a dashboard pulled the whole document, which bounced back though nothing in it scrolls. */
    it('holds a document of its own still while the page is on it, and lets it go with the page', () => {
      const { unmount } = drawn({ documentScroll: 'locked' });

      expect(getComputedStyle(document.documentElement).overflow).toBe('hidden');
      expect(getComputedStyle(document.body).overflow).toBe('hidden');

      unmount();

      expect(getComputedStyle(document.documentElement).overflow).not.toBe('hidden');
    });

    it('keeps the scroll and takes away the bounce with noBounce', () => {
      const { container } = drawn({ documentScroll: 'noBounce' });

      expect(container.querySelector('style')?.textContent).toBe('html,body{overscroll-behavior:none}');
      expect(getComputedStyle(document.documentElement).overflow).not.toBe('hidden');
    });

    it('writes nothing for a page that says nothing', () => {
      const { container } = drawn({});

      expect(container.querySelector('style')).toBeNull();
    });

    /**
     * Rules on `html` are the whole document's: a space drawn inside another space, the builder's canvas or a widget on
     * somebody else's site would hold the host's page still.
     */
    it.each([
      ['inside a document that is not its own', { ownsHead: false }],
      ['as a widget', { renderMode: 'widget' }]
    ])('leaves the document alone %s', (_, renderSettings) => {
      const { container } = drawn({ documentScroll: 'locked' }, renderSettings);

      expect(container.querySelector('style')).toBeNull();
      expect(getComputedStyle(document.documentElement).overflow).not.toBe('hidden');
    });
  });
});

// A page that sends a signed-in visitor to their account on load did not, in the builder's canvas, for one who signed
// in on it: its load was announced again only by chance of how a router hands over its params.
describe('a page’s load', () => {
  const trigger = vi.fn();
  // One manager for every render, as a page has: a new one is a reason of its own to announce the load again.
  const interactions = { useInteractions: () => ({}), interactionsManager: { interactionTrigger: trigger } } as never;
  const played = (who: Record<string, unknown>) => (
    <StoreProvider value={{ navigation }}>
      <InteractionsContext value={interactions}>
        <AuthContext value={who as never}>
          <ElementContext value={skipHocEntry()}>
            <Page />
          </ElementContext>
        </AuthContext>
      </InteractionsContext>
    </StoreProvider>
  );

  it('is announced again when who visits changes — never when their session is only renewed', async () => {
    const guest = { authenticated: false };
    const member = (token: string) => ({
      authenticated: true,
      user: { accessToken: token, details: { id: 0, username: 'member' } }
    });
    const { rerender } = render(played(guest));
    await waitFor(() => expect(trigger).toHaveBeenCalledTimes(1));

    rerender(played(member('test:member')));
    await waitFor(() => expect(trigger).toHaveBeenCalledTimes(2));

    rerender(played(member('renewed')));
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(trigger).toHaveBeenCalledTimes(2);
  });
});
