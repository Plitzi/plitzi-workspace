import { act, render, renderHook } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore, useBuilderStoreSync, useRenderSettings } from '@plitzi/sdk-shared/store';
import useWorkingPlace from '@pmodules/App/hooks/useWorkingPlace';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import NavigationProvider from './NavigationProvider';

import type { Element } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStore: vi.fn(),
  useBuilderStoreSync: vi.fn(),
  useRenderSettings: vi.fn()
}));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: vi.fn() }));

const page = (id: string, slug: string): Element =>
  ({ id, definition: { type: 'page' }, attributes: { name: id, slug } }) as unknown as Element;

const PAGES: Record<string, Element> = {
  home: page('home', 'home'),
  'page-2': page('page-2', 'book'),
  'not-found': page('not-found', '*')
};

const BASE = '/spaces/turnero/update';

/** What the provider last told the builder's store under a path. */
const told = (path: string): unknown => {
  const synced = vi.mocked(useBuilderStoreSync).mock.lastCall;
  const paths = synced?.[0] as string[] | undefined;

  return synced?.[1][paths?.indexOf(path) ?? -1];
};

/** The page the provider told the builder's store it is on. */
const currentPageId = (): unknown => told('navigation.currentPageId');

const settings = (previewMode: boolean) =>
  ({ previewMode, environment: 'main' }) as unknown as ReturnType<typeof useRenderSettings>; // What the provider reads.

beforeEach(() => {
  vi.mocked(useRenderSettings).mockReturnValue(settings(false));
  vi.mocked(useBuilderStoreSync).mockClear();
  vi.mocked(useBuilderStore).mockReturnValue([[[], PAGES, undefined, undefined, []]] as unknown as ReturnType<
    typeof useBuilderStore
  >);
  vi.mocked(useBuilderNetwork).mockReturnValue({
    server: { basePath: BASE, environment: 'main' }
  } as unknown as ReturnType<typeof useBuilderNetwork>);
});

// Regression: the routes became relative to the router's mount (a tenant's `/acme`), and the builder inside the
// dashboard — the host's router, no basename — matched its own `/spaces/<space>/update/<page>` against none of them:
// every page of every space opened as its 404.
describe("the builder's canvas opens the page its address names", () => {
  it("under the host's router, which leaves the builder's mount in the address", () => {
    render(
      <MemoryRouter initialEntries={[`${BASE}/page-2`]}>
        <NavigationProvider>page</NavigationProvider>
      </MemoryRouter>
    );

    expect(currentPageId()).toBe('page-2');
  });

  it('under its own router, mounted at the base', () => {
    render(
      <MemoryRouter basename={BASE} initialEntries={[`${BASE}/page-2`]}>
        <NavigationProvider>page</NavigationProvider>
      </MemoryRouter>
    );

    expect(currentPageId()).toBe('page-2');
  });

  it('and the 404 page only for an address no page answers', () => {
    render(
      <MemoryRouter initialEntries={[`${BASE}/nowhere`]}>
        <NavigationProvider>page</NavigationProvider>
      </MemoryRouter>
    );

    expect(currentPageId()).toBe('not-found');
  });
});

// A page that shows its own address, and a test that checks it, read the editor's: its mount, its branch.
it('tells the page its address as a visitor has it, without the mount nor the place', () => {
  render(
    <MemoryRouter initialEntries={[`${BASE}/book?branch=spring&environment=main&day=2`]}>
      <NavigationProvider>page</NavigationProvider>
    </MemoryRouter>
  );

  expect(told('navigation.href')).toMatch(/^https?:\/\/[^/]+\/book\?day=2$/);
});

describe('an address a redirect leads on from', () => {
  const lost = page('not-found', '*');
  const pages = { ...PAGES, 'not-found': { ...lost, attributes: { ...lost.attributes, pageType: 'notFound' } } };

  const drawAt = (at: string, previewMode: boolean, to = 'page-2') => {
    vi.mocked(useRenderSettings).mockReturnValue(settings(previewMode));
    vi.mocked(useBuilderStore).mockReturnValue([
      [[], pages, undefined, undefined, [], [{ from: '/*', to }]]
    ] as unknown as ReturnType<typeof useBuilderStore>);

    return render(
      <MemoryRouter basename={BASE} initialEntries={[`${BASE}${at}`]}>
        <NavigationProvider>page</NavigationProvider>
      </MemoryRouter>
    );
  };

  it('opens its page in Preview, as the published page does', () => {
    drawAt('/old', true);
    expect(currentPageId()).toBe('page-2');
  });

  it('says where it goes when that is another site', () => {
    expect(drawAt('/old', true, 'https://other.example/').container.textContent).toContain('https://other.example/');
  });

  it('is the 404 page to an author editing, or looking at it', () => {
    drawAt('/old', false);
    expect(currentPageId()).toBe('not-found');
    drawAt('/not-found', true);
    expect(currentPageId()).toBe('not-found');
  });
});

describe('a page opened on a branch', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  // The address of the next page named no branch: Back, or a reload, opened the draft and the edits went there.
  it('is opened on that branch, and Back stays on it', async () => {
    window.history.replaceState(null, '', `${BASE}/home?branch=spring-menu`);
    const { result } = renderHook(() => useWorkingPlace('main', vi.fn()));
    render(
      <BrowserRouter basename={BASE}>
        <NavigationProvider>page</NavigationProvider>
      </BrowserRouter>
    );
    const { drawnKey } = result.current;
    const open = (pageId: string) => act(() => (told('navigation.navigate') as (url: string) => void)(pageId));

    open('page-2');
    expect(currentPageId()).toBe('page-2');
    expect(window.location.search).toBe('?branch=spring-menu');
    open('home');

    await act(async () => {
      const back = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
      window.history.back();
      await back;
    });

    expect(currentPageId()).toBe('page-2');
    expect(result.current.place).toEqual({ environment: 'main', branch: 'spring-menu' });
    expect(result.current.drawnKey).toBe(drawnKey);
  });
});
