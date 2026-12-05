/**
 * A page drawn before its space went under maintenance learns it from its calls: the space's server refuses every one
 * while it lasts — a server element's data, an action, a function's route — with a 503 that says `reason:
 * 'maintenance'` (`createSpaceMaintenanceStage`, or the deployment's own maintenance). Whoever makes a call reports such
 * an answer here, and the page listening — the SDK's — loads itself from the server, which draws the maintenance page.
 * Left to each call, the visitor kept a page whose every section went empty and every button failed, until a reload.
 *
 * Shared through `globalThis`, as the auth failure channel is: the SDK and a plugin bundling its own copy of this
 * package report to the same listeners.
 */

export type SpaceMaintenanceSignal = {
  /** The call that was refused: one to the space's own server — reported only by whoever knows it is. */
  url: string;
};

export type SpaceMaintenanceListener = (signal: SpaceMaintenanceSignal) => void;

/** Whether an answer says its space is under maintenance — 503, `reason: 'maintenance'` — rather than failing. */
export const maintenanceAnswered = (status: number, body: unknown): boolean =>
  status === 503 && typeof body === 'object' && body !== null && 'reason' in body && body.reason === 'maintenance';

/**
 * Whether a URL is the page's own host, where a space's routes are (`/fn/…`): what a request that may go anywhere — a
 * webhook, a provider's query — reports a maintenance of. Another site's 503 says nothing of this space.
 */
export const isPageHost = (url: string): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
};

const CHANNEL_VERSION = 1;

const LISTENERS = Symbol.for(`plitzi.spaceMaintenanceListeners.v${String(CHANNEL_VERSION)}`);

const listenersOf = (scope: typeof globalThis & { [LISTENERS]?: unknown }): Set<SpaceMaintenanceListener> => {
  const found = scope[LISTENERS];
  if (found === undefined) {
    const created = new Set<SpaceMaintenanceListener>();
    scope[LISTENERS] = created;

    return created;
  }

  if (found instanceof Set) {
    // Only this module writes the key, versioned by the shape of what it holds: a set under it is a set of listeners.
    return found as Set<SpaceMaintenanceListener>;
  }

  console.error(
    `[maintenance] ${LISTENERS.toString()} holds ${typeof found}, not the set of listeners every copy of ` +
      '@plitzi/sdk-shared shares: this copy keeps its own, so a maintenance it reports reaches only the page of this copy.'
  );

  return new Set();
};

const listeners = listenersOf(globalThis);

/** Tells the page a call was refused for its space's maintenance. A listener that fails is said, never thrown. */
export const reportSpaceMaintenance = (signal: SpaceMaintenanceSignal): void => {
  listeners.forEach(listener => {
    try {
      listener(signal);
    } catch (error) {
      console.error('[maintenance] A listener failed on a refusal for maintenance:', error);
    }
  });
};

export const onSpaceMaintenance = (listener: SpaceMaintenanceListener): (() => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};
