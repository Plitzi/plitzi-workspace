import { useEffect } from 'react';

import { pConsole } from '@plitzi/sdk-shared/devTools';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { onSpaceMaintenance } from '@plitzi/sdk-shared/maintenance';

import type { StoreApi } from '@plitzi/nexus';
import type { CommonState } from '@plitzi/sdk-shared';

const RELOAD_KEY = 'plitzi:maintenance-reload';

/** How long an address loaded again for a maintenance is not loaded again for one. */
export const RELOAD_AGAIN_AFTER_MS = 60_000;

/**
 * Whether `here` may be loaded again for a maintenance now — marked so if it may: once a minute per address. A page the
 * server still draws as itself while its calls are refused (an author's preview) is not loaded again and again, and a
 * maintenance begun again later loads it once more. A browser that keeps nothing cannot tell, so it is never loaded.
 */
export const markMaintenanceReload = (here: string, now = Date.now()): boolean => {
  try {
    const last: unknown = JSON.parse(window.sessionStorage.getItem(RELOAD_KEY) ?? 'null');
    if (isRecord(last) && last.here === here && typeof last.at === 'number' && now - last.at < RELOAD_AGAIN_AFTER_MS) {
      return false;
    }

    window.sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ here, at: now }));

    return true;
  } catch {
    return false;
  }
};

/**
 * A page drawn before its space went under maintenance learns it from a call refused for it (`onSpaceMaintenance`): it
 * is loaded again from the server, which draws the maintenance page at this address. Left as it was, its server
 * sections stayed empty and every button failed until the visitor reloaded it by hand. A page that already is the
 * maintenance page (`render.maintenance`) stays; so does one this does not own the address of (`enabled`).
 */
const useMaintenanceReload = ({ enabled, store }: { enabled: boolean; store: StoreApi<CommonState> }) => {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return undefined;
    }

    return onSpaceMaintenance(({ url }) => {
      if (store.get('render.maintenance')) {
        return;
      }

      const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (!markMaintenanceReload(here)) {
        pConsole.warning(
          'navigation',
          `${url} was refused: the space is under maintenance, but ${here} was loaded again for it less than a minute ago and still drew this page — it is left as it is`,
          { status: 'warning' }
        );

        return;
      }

      pConsole.info('navigation', `${url} was refused: the space is under maintenance, so ${here} is loaded again`, {
        status: 'info'
      });
      window.location.reload();
    });
  }, [enabled, store]);
};

export default useMaintenanceReload;
