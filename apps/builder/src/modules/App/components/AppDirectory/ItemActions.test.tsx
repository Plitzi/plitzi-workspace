// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import ItemActions from './ItemActions';

import type { Element } from '@plitzi/sdk-shared';
import type { ContextType } from 'react';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
const showDialog = vi.fn(() => Promise.resolve(true));
vi.mock('@plitzi/plitzi-ui/Modal', () => ({
  default: {
    Header: ({ children }: { children: unknown }) => children,
    Body: ({ children }: { children: unknown }) => children
  },
  useModal: () => ({ showDialog })
}));
const addToast = vi.fn();
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));

const page = (id: string, attributes: Record<string, unknown> = {}): Element => ({
  id,
  attributes: { name: id, slug: id, ...attributes },
  definition: { type: 'page', label: id, rootId: id, items: [], styleSelectors: { base: '' } }
});

const onZoom = vi.fn();
const emit = vi.fn(() => Promise.resolve());
const bridge = { eventBridge: { emit } } as unknown as ContextType<typeof EventBridgeContext>;

/** The builder's store as the actions read it: each path asked for, its value. */
const drawn = (id: string, flat: Record<string, Element>, props: Record<string, boolean> = {}) => {
  vi.mocked(useBuilderStore).mockImplementation(((paths: unknown) => [
    (paths as string[]).map(path =>
      path === `schema.flat.${id}`
        ? flat[id]
        : path === 'schema.flat'
          ? flat
          : path === 'schema.pages'
            ? Object.keys(flat)
            : undefined
    )
  ]) as unknown as typeof useBuilderStore);

  return render(
    <EventBridgeContext value={bridge}>
      <ItemActions id={id} type="page" onZoom={onZoom} {...props} />
    </EventBridgeContext>
  );
};

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /^More about/ }));

describe('a page’s actions in the Pages panel', () => {
  beforeEach(() => {
    emit.mockClear();
    addToast.mockClear();
  });

  it('makes a page the maintenance page, the one before it a page like any other first — never two', async () => {
    const flat = { closed: page('closed', { pageType: 'maintenance' }), paused: page('paused') };
    drawn('paused', flat);
    openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Use as maintenance page' }));

    await waitFor(() => {
      expect(emit).toHaveBeenCalledTimes(2);
    });
    const [[, , before], [, , after]] = emit.mock.calls as unknown as [string, string, Element][];
    expect(before.id).toBe('closed');
    // A page again, at an address of its own.
    expect(before.attributes).not.toHaveProperty('pageType');
    expect(before.attributes).toMatchObject({ slug: 'closed' });
    expect(after).toMatchObject({ id: 'paused', attributes: { pageType: 'maintenance', default: false } });
    expect(addToast).toHaveBeenCalledWith(
      '"paused" is the maintenance page; "closed" is now an ordinary page',
      expect.anything()
    );
  });

  it('makes a page the unavailable page, the one before it a page like any other first', async () => {
    const flat = { down: page('down', { pageType: 'unavailable' }), sorry: page('sorry') };
    drawn('sorry', flat);
    openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Use as unavailable page' }));

    await waitFor(() => {
      expect(emit).toHaveBeenCalledTimes(2);
    });
    const [[, , before], [, , after]] = emit.mock.calls as unknown as [string, string, Element][];
    expect(before.id).toBe('down');
    expect(before.attributes).not.toHaveProperty('pageType');
    expect(after).toMatchObject({ id: 'sorry', attributes: { pageType: 'unavailable', default: false } });
    expect(addToast).toHaveBeenCalledWith(
      '"sorry" is the unavailable page; "down" is now an ordinary page',
      expect.anything()
    );
  });

  it('offers neither to the unavailable page, nor the unavailable page to the maintenance page', () => {
    const flat = {
      down: page('down', { pageType: 'unavailable' }),
      closed: page('closed', { pageType: 'maintenance' })
    };
    for (const [id, props] of [
      ['down', { unavailable: true }],
      ['closed', { maintenance: true }]
    ] as const) {
      const { unmount } = drawn(id, flat, props);
      openMenu();
      expect(screen.queryByRole('menuitem', { name: 'Use as unavailable page' })).toBeNull();
      expect(screen.queryByRole('menuitem', { name: 'Use as maintenance page' })).toBeNull();
      unmount();
    }
  });

  it('offers it to no home, no 404 page and not to the maintenance page itself', () => {
    const flat = { home: page('home'), missing: page('missing'), closed: page('closed', { pageType: 'maintenance' }) };
    for (const [id, props] of [
      ['home', { defaultPage: true }],
      ['missing', { notFound: true }],
      ['closed', { maintenance: true }]
    ] as const) {
      const { unmount } = drawn(id, flat, props);
      openMenu();
      expect(screen.queryByRole('menuitem', { name: 'Use as maintenance page' })).toBeNull();
      unmount();
    }
  });

  it('offers to look at a page, and to remove it, whatever it is', () => {
    drawn('home', { home: page('home') }, { defaultPage: true });
    openMenu();

    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Show its preview', 'Delete page']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Show its preview' }));
    expect(onZoom).toHaveBeenCalledOnce();
  });
});
