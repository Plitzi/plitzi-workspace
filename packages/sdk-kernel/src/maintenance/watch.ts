import { NOT_UNDER_MAINTENANCE } from './state';
import { serverLog } from '../log/serverLog';

import type { MaintenanceState, MaintenanceStore } from './state';

/**
 * Whether this process is under maintenance, as last read: every request asks, so it is read in the background — every
 * `everyMs`, 2 s by default, which is how long `off` takes to reach every replica — never on a request's way.
 *
 * One watch per process, whoever starts it: the servers that run in it (a page server, a worker, an Express role of the
 * same deployment) all read the same store.
 */

let current: MaintenanceState = NOT_UNDER_MAINTENANCE;
let watching: { where: string; stop: () => void; ready: Promise<void>; users: number } | undefined;

/** What this process is answering by: under maintenance or not. */
export const maintenanceNow = (): MaintenanceState => current;

const said = (state: MaintenanceState): string =>
  state.on
    ? `under maintenance${state.message ? `: ${state.message}` : ''}${state.until ? ` (until ${state.until})` : ''}`
    : 'out of maintenance: serving';

/**
 * Starts reading the store, and answers once it has been read once — so a server that awaits it serves nothing before it
 * knows — and how to stop. A store that cannot be read keeps the last state it gave, and says so once.
 */
export const watchMaintenance = (
  store: MaintenanceStore,
  options: { everyMs?: number } = {}
): { ready: Promise<void>; stop: () => void } => {
  if (watching) {
    if (watching.where !== store.where) {
      serverLog.warn(
        'Maintenance',
        `This process already reads maintenance from ${watching.where}; ${store.where} is not read — start the deployment's own watch first`
      );
    }

    watching.users += 1;
    const kept = watching;

    return {
      ready: kept.ready,
      stop: () => {
        kept.users -= 1;
        if (kept.users === 0) {
          kept.stop();
        }
      }
    };
  }

  let failing = false;
  const read = async (): Promise<void> => {
    try {
      const next = await store.read();
      if (next.on !== current.on || (next.on && current.on && next.since !== current.since)) {
        serverLog.warn('Maintenance', `This process is ${said(next)} — ${store.where}`);
      }

      current = next;
      failing = false;
    } catch (error) {
      if (!failing) {
        failing = true;
        serverLog.warn(
          'Maintenance',
          `${store.where} could not be read; this process keeps answering as ${current.on ? 'under maintenance' : 'serving'}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
  };

  const timer = setInterval(() => {
    void read();
  }, options.everyMs ?? 2000);
  timer.unref();
  const ready = read();
  watching = {
    where: store.where,
    ready,
    users: 1,
    stop: () => {
      clearInterval(timer);
      watching = undefined;
      current = NOT_UNDER_MAINTENANCE;
    }
  };
  const own = watching;

  return {
    ready,
    stop: () => {
      own.users -= 1;
      if (own.users === 0) {
        own.stop();
      }
    }
  };
};
