import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore, useBuilderStoreSync } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import NavigationProvider from './NavigationProvider';

import type { Element } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStore: vi.fn(),
  useBuilderStoreSync: vi.fn(),
  useRenderSettings: () => ({ previewMode: false, environment: 'main' })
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

/** The page the provider told the builder's store it is on. */
const currentPageId = (): unknown => {
  const synced = vi.mocked(useBuilderStoreSync).mock.lastCall;
  const paths = synced?.[0] as string[] | undefined;

  return synced?.[1][paths?.indexOf('navigation.currentPageId') ?? -1];
};

beforeEach(() => {
  vi.mocked(useBuilderStoreSync).mockClear();
  vi.mocked(useBuilderStore).mockReturnValue([[[], PAGES, undefined, undefined, []]] as unknown as ReturnType<
    typeof useBuilderStore
  >);
  vi.mocked(useBuilderNetwork).mockReturnValue({
    server: { basePath: BASE, environment: 'main' }
  } as unknown as ReturnType<typeof useBuilderNetwork>);
});

// Regression: the routes became relative to the router's mount (a business's `/acme`), and the builder inside the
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
