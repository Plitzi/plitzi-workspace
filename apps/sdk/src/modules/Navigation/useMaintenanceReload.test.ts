import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createStore } from '@plitzi/nexus';
import { reportSpaceMaintenance } from '@plitzi/sdk-shared/maintenance';

import useMaintenanceReload, { markMaintenanceReload, RELOAD_AGAIN_AFTER_MS } from './useMaintenanceReload';

import type { CommonState } from '@plitzi/sdk-shared';

const reload = vi.fn();

beforeEach(() => {
  vi.stubGlobal('location', { pathname: '/menu', search: '?day=mon', hash: '', reload });
});

afterEach(() => {
  reload.mockReset();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

/** A page as the hook reads it: whether it already is its space's maintenance page. */
const pageStore = (maintenance = false) =>
  createStore<CommonState>({
    render: maintenance ? { maintenance: { since: '2026-12-05T10:00:00.000Z' } } : {}
  });

describe('a page drawn before its space went under maintenance', () => {
  it('loads itself again when a call is refused for it, once however many are', () => {
    const { unmount } = renderHook(() => useMaintenanceReload({ enabled: true, store: pageStore() }));

    reportSpaceMaintenance({ url: '/_rsc?location=%2Fmenu' });
    reportSpaceMaintenance({ url: '/_action' });
    unmount();
    reportSpaceMaintenance({ url: '/_action' });

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('stays where it already is the maintenance page, and where it owns no address of its own', () => {
    const maintained = renderHook(() => useMaintenanceReload({ enabled: true, store: pageStore(true) }));
    const embedded = renderHook(() => useMaintenanceReload({ enabled: false, store: pageStore() }));

    reportSpaceMaintenance({ url: '/_action' });
    maintained.unmount();
    embedded.unmount();

    expect(reload).not.toHaveBeenCalled();
  });
});

describe('an address loaded again for a maintenance', () => {
  it('is not loaded again within a minute — a page the server still draws as itself — and is after', () => {
    expect(markMaintenanceReload('/menu', 1_000)).toBe(true);
    expect(markMaintenanceReload('/menu', 1_000 + RELOAD_AGAIN_AFTER_MS - 1)).toBe(false);
    expect(markMaintenanceReload('/specials', 2_000)).toBe(true);
    expect(markMaintenanceReload('/menu', 2_000 + RELOAD_AGAIN_AFTER_MS)).toBe(true);
  });

  it('is never loaded again where the browser keeps nothing, which could not tell a second load from a first', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(markMaintenanceReload('/menu')).toBe(false);
    vi.restoreAllMocks();
  });
});
