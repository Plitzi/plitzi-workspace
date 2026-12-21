import { fireEvent, render, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';

import { Link } from './Link';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

import type { NetworkContextValue } from '@plitzi/sdk-shared/network/react';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: true }
  })
}));

const navigation = {
  routeParams: {},
  queryParams: {},
  hostname: 'example.test',
  currentPageId: 'page-1'
};

// `pageDefinitions` and `schema.pageFolders` are what a link resolves its href against: the component reads both
// unconditionally, so an empty store is not a smaller case of the real one, it is a crash.
const storeValue = { navigation, pageDefinitions: {}, schema: { pageFolders: [] } };

/** What a control inside a link does with a click that is its own: an element's flow cancels it the same way. */
const cancel = (e: { preventDefault: () => void }): void => {
  e.preventDefault();
};

describe('Link Tests', () => {
  it('Render Component', () => {
    const { baseElement } = render(
      <StoreProvider value={storeValue}>
        <ElementContext value={skipHocEntry()}>
          <Link />
        </ElementContext>
      </StoreProvider>
    );

    expect(baseElement).toBeTruthy();
  });

  // A tenant's pages under its path (`/acme`): a link opened in another tab went to the product's own page.
  it('gives an address the base the site is mounted under, and navigates by the page’s own path', () => {
    const navigate = vi.fn();
    const { getByText } = render(
      // The one field a link reads of the network: where the site is mounted.
      <NetworkContext value={{ server: { basePath: '/acme' } } as NetworkContextValue}>
        <StoreProvider value={{ ...storeValue, navigation: { ...navigation, navigate } }}>
          <ElementContext value={skipHocEntry()}>
            <Link mode="internal" href="/book" content="Book" />
          </ElementContext>
        </StoreProvider>
      </NetworkContext>
    );

    const link = getByText('Book');
    expect(link.getAttribute('href')).toBe('/acme/book');
    fireEvent.click(link);
    expect(navigate).toHaveBeenCalledWith('/book');
  });

  it('draws its own words, before or after what it holds', () => {
    const { getByText } = render(
      <StoreProvider value={storeValue}>
        <ElementContext value={skipHocEntry()}>
          <Link mode="internal" href="pricing" content="Pricing" />
          <Link mode="internal" href="docs" content="Docs" contentPlacement="before">
            <i>icon</i>
          </Link>
        </ElementContext>
      </StoreProvider>
    );

    expect(getByText('Pricing').tagName).toBe('A');
    expect(getByText('Docs').textContent).toBe('Docsicon');
  });

  it('draws an icon beside its words, hidden from readers, dressed by its slot', () => {
    const iconSlot = {
      ...skipHocEntry(),
      definition: { rootId: 'root', label: '', type: 'link', styleSelectors: { base: '', icon: 'arrow' } }
    };
    const { getByText } = render(
      <StoreProvider value={storeValue}>
        <ElementContext value={iconSlot}>
          <Link mode="internal" href="docs" content="Docs" icon="fa-solid fa-arrow-right" iconPlacement="after" />
        </ElementContext>
      </StoreProvider>
    );
    const icon = getByText('Docs').querySelector('i');

    expect(icon?.className).toBe('plitzi-element-icon fa-solid fa-arrow-right arrow');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(getByText('Docs').lastChild).toBe(icon);
  });

  it('says it leads to the page being shown, and no other link does', () => {
    const at = { ...storeValue, navigation: { ...navigation, href: 'https://example.test/carta?ref=nav' } };
    const { getByText } = render(
      <StoreProvider value={at}>
        <ElementContext value={skipHocEntry()}>
          <Link mode="internal" href="carta">
            Carta
          </Link>
          <Link mode="internal" href="vinos">
            Vinos
          </Link>
          <Link mode="external" href="https://example.test/carta">
            Fuera
          </Link>
        </ElementContext>
      </StoreProvider>
    );

    expect(getByText('Carta').closest('a')?.getAttribute('aria-current')).toBe('page');
    expect(getByText('Vinos').closest('a')?.hasAttribute('aria-current')).toBe(false);
    expect(getByText('Fuera').closest('a')?.hasAttribute('aria-current')).toBe(false);
  });

  // A one-page menu: every entry leads to the page shown, each to a section of its own — they were all current.
  it('says a section it leads to is current only while the page is at it', () => {
    const at = { ...storeValue, navigation: { ...navigation, href: 'https://example.test/carta#vinos' } };
    const { getByText } = render(
      <StoreProvider value={at}>
        <ElementContext value={skipHocEntry()}>
          <Link mode="internal" href="carta" hash="postres">
            Postres
          </Link>
          <Link mode="internal" href="carta" hash="vinos">
            Vinos
          </Link>
        </ElementContext>
      </StoreProvider>
    );

    expect(getByText('Postres').closest('a')?.hasAttribute('aria-current')).toBe(false);
    expect(getByText('Vinos').closest('a')?.getAttribute('aria-current')).toBe('page');
  });

  it('stays current on the pages under its section, as the current entry rather than the current page', () => {
    const at = { ...storeValue, navigation: { ...navigation, href: 'https://example.test/automations/runs/42' } };
    const { getByText } = render(
      <StoreProvider value={at}>
        <ElementContext value={skipHocEntry()}>
          <Link mode="internal" href="automations/runs" current="section">
            Runs
          </Link>
          <Link mode="internal" href="automations/runs">
            Only runs
          </Link>
          <Link mode="internal" href="automations/run" current="section">
            Run
          </Link>
          <Link mode="external" href="https://example.test/automations" current="section">
            Fuera
          </Link>
        </ElementContext>
      </StoreProvider>
    );

    expect(getByText('Runs').closest('a')?.getAttribute('aria-current')).toBe('true');
    expect(getByText('Only runs').closest('a')?.hasAttribute('aria-current')).toBe(false);
    expect(getByText('Run').closest('a')?.hasAttribute('aria-current')).toBe(false);
    expect(getByText('Fuera').closest('a')?.hasAttribute('aria-current')).toBe(false);
  });

  describe('href resolution', () => {
    const slotted = (id: string, attributes: Record<string, unknown> = {}) => ({
      id,
      attributes: { slug: id, folder: '', default: false, ...attributes },
      definition: { rootId: id, label: id, type: 'page' as const, items: [], styleSelectors: { base: '' } }
    });

    const pageDefinitions = {
      arcade: slotted('arcade'),
      audience: slotted('audience', { folder: 'arcade' })
    };
    const withPages = {
      navigation,
      pageDefinitions,
      schema: { pageFolders: [{ id: 'arcade', name: 'Arcade', slug: 'arcade', parentId: '' }] }
    };

    const anchorHref = (props: Partial<Parameters<typeof Link>[0]> = {}) => {
      const { container } = render(
        <StoreProvider value={withPages}>
          <ElementContext value={skipHocEntry()}>
            <Link {...props} />
          </ElementContext>
        </StoreProvider>
      );

      return container.querySelector('a')?.getAttribute('href');
    };

    it('resolves a page id written with a leading slash to the page path, not //arcade', () => {
      expect(anchorHref({ mode: 'page', href: '/arcade' })).toBe('/arcade');
      expect(anchorHref({ mode: 'page', href: '//arcade' })).toBe('/arcade');
    });

    it('resolves a folder page the same way by id or by path', () => {
      expect(anchorHref({ mode: 'page', href: '/audience' })).toBe('/arcade/audience');
      expect(anchorHref({ mode: 'page', href: '/arcade/audience' })).toBe('/arcade/audience');
    });

    it('keeps the home link at the root path', () => {
      expect(anchorHref({ mode: 'page', href: '/' })).toBe('/');
    });

    it('lands on a section of the page it goes to, by the anchor of an element there', () => {
      expect(anchorHref({ mode: 'page', href: '/arcade', hash: 'plans' })).toBe('/arcade#plans');
      expect(anchorHref({ mode: 'internal', href: '/arcade', hash: 'plans' })).toBe('/arcade#plans');
      expect(anchorHref({ mode: 'external', href: 'https://plitzi.com', hash: 'plans' })).toBe('https://plitzi.com');
    });

    it('keeps an internal path collapsed and an external URL untouched', () => {
      expect(anchorHref({ mode: 'internal', href: '/arcade/' })).toBe('/arcade/');
      expect(anchorHref({ mode: 'external', href: 'https://plitzi.com/a//b' })).toBe('https://plitzi.com/a//b');
    });

    // A skip link — `#main-content` — went to the home: the section was read as a page of that name.
    it('keeps a section of the page it is on as the section, never a page of that name', () => {
      expect(anchorHref({ mode: 'page', href: '#main-content' })).toBe('#main-content');
      expect(anchorHref({ mode: 'internal', href: '#main-content' })).toBe('#main-content');
    });

    // An agent's menu — `mode: 'internal'`, `hash: 'hitos'`, no href — went to `/##hitos`, which names no element.
    it('lands a section with no page of its own on that section of the page it is on', () => {
      expect(anchorHref({ mode: 'internal', hash: 'hitos' })).toBe('#hitos');
      expect(anchorHref({ mode: 'page', hash: 'hitos' })).toBe('#hitos');
      expect(anchorHref({ mode: 'internal', href: '', hash: 'hitos' })).toBe('#hitos');
      expect(anchorHref({ mode: 'internal' })).toBe('/#');
    });

    it('takes a section typed with its "#" as the section', () => {
      expect(anchorHref({ mode: 'page', href: '/arcade', hash: '#plans' })).toBe('/arcade#plans');
      expect(anchorHref({ mode: 'internal', hash: '#hitos' })).toBe('#hitos');
    });

    it('follows a URL with a scheme as written, whatever the mode — never as /https:/…', () => {
      expect(anchorHref({ mode: 'page', href: 'https://www.idealo.es/' })).toBe('https://www.idealo.es/');
      expect(anchorHref({ mode: 'internal', href: 'mailto:hola@plitzi.com' })).toBe('mailto:hola@plitzi.com');
    });
  });

  describe('where a click goes', () => {
    const clickWith = (props: Partial<Parameters<typeof Link>[0]>, init: MouseEventInit = {}, builder = false) => {
      const navigate = vi.fn();
      const { container } = render(
        <StoreProvider value={{ ...storeValue, navigation: { ...navigation, navigate }, render: { builder } }}>
          <ElementContext value={skipHocEntry()}>
            <Link mode="internal" href="/agents" {...props} />
          </ElementContext>
        </StoreProvider>
      );
      const anchor = container.querySelector('a');
      if (!anchor) {
        throw new Error('No link rendered');
      }

      const allowed = fireEvent.click(anchor, { button: 0, ...init });

      return { navigate, defaultPrevented: !allowed };
    };

    it('navigates in place on a plain click', () => {
      const { navigate, defaultPrevented } = clickWith({});

      expect(navigate).toHaveBeenCalledWith('/agents');
      expect(defaultPrevented).toBe(true);
    });

    // The browser scrolls to the section and moves the keyboard's place there: the router would load another page.
    it('leaves a section of the page it is on to the browser', () => {
      const { navigate, defaultPrevented } = clickWith({ mode: 'page', href: '#main-content' });

      expect(navigate).not.toHaveBeenCalled();
      expect(defaultPrevented).toBe(false);
    });

    // A link that says how to scroll scrolls so, to a section of its own page as to another's.
    it('carries how it scrolls to its section, and takes a section of its page from the browser for it', () => {
      const scroll = { behavior: 'smooth', block: 'center' } as const;
      const own = clickWith({ mode: 'page', href: '#plans', scrollBehavior: 'smooth', scrollBlock: 'center' });
      const other = clickWith({ hash: 'plans', scrollBehavior: 'smooth', scrollBlock: 'center' });

      expect(own.navigate).toHaveBeenCalledWith('#plans', { scroll });
      expect(own.defaultPrevented).toBe(true);
      expect(other.navigate).toHaveBeenCalledWith('/agents#plans', { scroll });
    });

    // The menu that went to `/##hitos`: through the router, as said, resolved against the page it is on.
    it('lands a section with no page of its own through the router when it says how to scroll', () => {
      const { navigate, defaultPrevented } = clickWith({ href: undefined, hash: 'hitos', scrollBehavior: 'smooth' });

      expect(navigate).toHaveBeenCalledWith('#hitos', { scroll: { behavior: 'smooth', block: 'start' } });
      expect(defaultPrevented).toBe(true);
    });

    // The builder's canvas is a frame of the builder's page: the browser took `#plans` for the builder's own address.
    it('lands on a section through the router in the builder’s canvas', () => {
      const { navigate, defaultPrevented } = clickWith({ mode: 'page', href: '#plans' }, {}, true);

      expect(navigate).toHaveBeenCalledWith('#plans');
      expect(defaultPrevented).toBe(true);
    });

    it('leaves a link with a target of its own to the browser', () => {
      const { navigate, defaultPrevented } = clickWith({ target: 'blank' });

      expect(navigate).not.toHaveBeenCalled();
      expect(defaultPrevented).toBe(false);
    });

    it('leaves a click held with ⌘ or Ctrl to the browser: a new tab', () => {
      expect(clickWith({}, { metaKey: true }).navigate).not.toHaveBeenCalled();
      expect(clickWith({}, { ctrlKey: true }).navigate).not.toHaveBeenCalled();
    });

    // A card that is a link with a menu in it: its "Remove" opened the space instead of asking to delete it.
    it('goes nowhere when a control inside it cancelled the click, as the browser would not follow it', () => {
      const navigate = vi.fn();
      const { getByText } = render(
        <StoreProvider value={{ ...storeValue, navigation: { ...navigation, navigate } }}>
          <ElementContext value={skipHocEntry()}>
            <Link mode="internal" href="/agents">
              <button type="button" onClick={cancel}>
                Remove
              </button>
            </Link>
          </ElementContext>
        </StoreProvider>
      );
      fireEvent.click(getByText('Remove'), { button: 0 });

      expect(navigate).not.toHaveBeenCalled();
    });

    const withControl = (onClick: (e: { preventDefault: () => void }) => void, init: MouseEventInit = {}) => {
      const navigate = vi.fn();
      const { container } = render(
        <StoreProvider value={{ ...storeValue, navigation: { ...navigation, navigate } }}>
          <ElementContext value={skipHocEntry()}>
            <Link mode="internal" href="/agents">
              <span onClick={onClick}>Open</span>
            </Link>
          </ElementContext>
        </StoreProvider>
      );
      fireEvent.click(within(container).getByText('Open'), { button: 0, ...init });

      return navigate;
    };

    // What a card holds that only listens — its title, a picture, a counter — never stops the card leading somewhere.
    it('still navigates in place when a control inside it leaves the click alone', () => {
      expect(withControl(() => undefined)).toHaveBeenCalledWith('/agents');
    });

    it('leaves a ⌘-click on what it holds to the browser, cancelled or not: a new tab', () => {
      expect(withControl(() => undefined, { metaKey: true })).not.toHaveBeenCalled();
      expect(withControl(cancel, { metaKey: true })).not.toHaveBeenCalled();
    });
  });
});
