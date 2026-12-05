import { OFFLINE_WORKER_PATH } from '@plitzi/sdk-shared/navigation';

/** The worker registered for the whole site, whatever state it is in — or nothing. */
const workerOf = (registration: ServiceWorkerRegistration): ServiceWorker | null =>
  registration.active ?? registration.waiting ?? registration.installing;

/**
 * The space's maintenance page kept in the browser for when its server cannot be reached, where the server that drew
 * this page says the space has one (`offlineFallback`): Plitzi's offline worker registered for the site (`offline.ts`
 * of `@plitzi/sdk-server`). A worker of the space's own is never replaced; Plitzi's is taken away again once the space
 * has no maintenance page. Answers what it did, for the console to say.
 */
export const keepOfflineFallback = async (wanted: boolean): Promise<'registered' | 'removed' | 'left'> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return 'left';
  }

  const existing = await navigator.serviceWorker.getRegistration('/');
  const worker = existing ? workerOf(existing) : null;
  const ours = worker !== null && new URL(worker.scriptURL).pathname === OFFLINE_WORKER_PATH;
  if (!wanted) {
    if (existing && ours) {
      await existing.unregister();

      return 'removed';
    }

    return 'left';
  }

  // The space's own worker holds the site: Plitzi's stays out of its way.
  if (existing && worker && !ours) {
    return 'left';
  }

  await navigator.serviceWorker.register(OFFLINE_WORKER_PATH, { scope: '/' });

  return 'registered';
};
