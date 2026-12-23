import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pageRenamedTo } from './pageRenamedTo';
import PageWatch, { GONE_MS } from './PageWatch';

const { store, addToast } = vi.hoisted(() => ({
  store: { pageId: '', pages: [] as string[], flat: {} },
  addToast: vi.fn()
}));

vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStore: () => [[store.pageId, store.pages, store.flat]]
}));

const page = (name: string) => ({ attributes: { name }, definition: { label: 'Page' } });

const Where = () => <output>{useLocation().pathname}</output>;

const tree = () => (
  <>
    <PageWatch />
    <Where />
  </>
);

const open = () => {
  const view = render(tree(), {
    wrapper: ({ children }) => <MemoryRouter initialEntries={['/about']}>{children}</MemoryRouter>
  });

  return (next: Partial<typeof store>) => {
    Object.assign(store, next);
    view.rerender(tree());
  };
};

describe('PageWatch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    addToast.mockClear();
    store.pageId = 'about';
    store.pages = ['home', 'about', 'missing'];
    store.flat = { home: page('Home'), about: page('About us'), missing: page('Not found') };
  });

  afterEach(() => vi.useRealTimers());

  it('goes home and says which page is gone', () => {
    const change = open();
    change({ pageId: 'missing', pages: ['home', 'missing'] });
    act(() => {
      vi.advanceTimersByTime(GONE_MS);
    });

    expect(screen.getByRole('status').textContent).toBe('/');
    expect(addToast).toHaveBeenCalledTimes(1);
    expect(addToast.mock.calls[0][0]).toContain('About us');
  });

  it('follows a page renamed, and says nothing', () => {
    const change = open();
    change({ pageId: 'missing', pages: ['home', 'team', 'missing'], flat: { ...store.flat, team: page('About us') } });
    act(() => {
      vi.advanceTimersByTime(GONE_MS);
    });

    expect(screen.getByRole('status').textContent).toBe('/team');
    expect(addToast).not.toHaveBeenCalled();
  });

  it('stays while another page goes', () => {
    const change = open();
    change({ pages: ['about', 'missing'] });
    act(() => {
      vi.advanceTimersByTime(GONE_MS);
    });

    expect(screen.getByRole('status').textContent).toBe('/about');
    expect(addToast).not.toHaveBeenCalled();
  });
});

describe('pageRenamedTo', () => {
  it('reads a rename, and never a page removed as another came', () => {
    expect(pageRenamedTo('b', ['a', 'b'], ['a', 'c'])).toBe('c');
    expect(pageRenamedTo('b', ['a', 'b', 'c'], ['a', 'c', 'd'])).toBeUndefined();
    expect(pageRenamedTo('b', ['a', 'b'], ['a'])).toBeUndefined();
  });
});
