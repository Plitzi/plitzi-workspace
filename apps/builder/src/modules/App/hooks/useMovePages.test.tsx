import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import useMovePages from './useMovePages';

import type { Element, PageFolder } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
const addToast = vi.fn();
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));

const emit = vi.fn<(...args: unknown[]) => Promise<void>>(() => Promise.resolve());

/** The attributes the last element written carries. */
const lastWritten = (): Record<string, unknown> | undefined =>
  (emit.mock.lastCall?.[2] as Element | undefined)?.attributes;

const page = (id: string, attributes: Record<string, unknown>): Element => ({
  id,
  attributes: { slug: id, folder: '', ...attributes },
  definition: { rootId: id, label: id, type: 'page', items: [], styleSelectors: { base: '' } }
});

const FOLDERS: PageFolder[] = [
  { id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' },
  { id: 'settings', name: 'Settings', slug: 'settings', parentId: 'dashboard' },
  { id: 'account', name: 'Account', slug: '' }
];

const FLAT = {
  frame: {
    ...page('frame', { tenant: 'required', name: 'Salon frame' }),
    definition: {
      rootId: 'frame',
      label: 'Salon frame',
      type: 'layoutContainer',
      items: [],
      styleSelectors: { base: '' }
    }
  },
  book: page('book', { tenant: 'required', name: 'Book', layout: 'frame' }),
  missing: page('missing', { pageType: 'notFound', folder: 'account' }),
  lost: page('lost', { pageType: 'notFound' })
};

const moving = () => {
  vi.mocked(useBuilderStore).mockImplementation((() => [
    [FLAT, ['book', 'missing', 'lost'], FOLDERS]
  ]) as unknown as typeof useBuilderStore);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EventBridgeContext value={{ eventBridge: { emit } } as never}>{children}</EventBridgeContext>
  );

  return renderHook(() => useMovePages(), { wrapper }).result.current;
};

beforeEach(() => {
  emit.mockClear();
  addToast.mockClear();
});

describe('useMovePages — moving in the Pages panel and its map', () => {
  it('moves a page to a site’s top level, of that site from then on — and to what both share, of none', () => {
    const { moveElement } = moving();

    moveElement('book', { site: 'space' });
    expect(lastWritten()).toMatchObject({ folder: '', tenant: 'none' });
    // Still in the salon's frame: said at once.
    expect(addToast).toHaveBeenCalledWith(
      expect.stringContaining('still uses the layout "Salon frame"'),
      expect.anything()
    );

    moveElement('book', { site: 'shared' });
    expect(lastWritten()).not.toHaveProperty('tenant');
  });

  it('never puts a folder inside itself, nor inside a folder of its own', () => {
    const { moveFolder } = moving();

    moveFolder('dashboard', { folder: 'settings' });
    moveFolder('dashboard', { folder: 'dashboard' });
    expect(emit).not.toHaveBeenCalled();

    moveFolder('settings', { folder: 'account' });
    expect(emit).toHaveBeenLastCalledWith(
      'main',
      'schemaUpdatePageFolder',
      expect.objectContaining({ parentId: 'account' })
    );
  });

  it('refuses a 404 page where its folder already has one, and says why', () => {
    const { moveElement } = moving();

    moveElement('lost', { folder: 'account' });
    expect(emit).not.toHaveBeenCalled();
    expect(addToast).toHaveBeenCalledWith(expect.stringContaining('already has its 404 page'), expect.anything());
  });
});
