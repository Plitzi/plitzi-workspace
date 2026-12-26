import { isRecord } from '@plitzi/sdk-shared/helpers';

/**
 * Bumped when what a renewal answers changes shape in a way an older copy could not read: copies on either side of the
 * bump then renew on their own, rather than reading each other's answer wrong.
 */
const VERSION = 1;

const RENEWALS = Symbol.for(`plitzi.sessionRenewals.v${String(VERSION)}`);

/** The renewals every copy of this module on a page has under way: the builder carries its own beside the SDK's. */
const renewalsOf = (scope: typeof globalThis & { [RENEWALS]?: unknown }): Map<string, Promise<unknown>> => {
  const found = scope[RENEWALS];
  if (found instanceof Map) {
    // Only this module writes the key, versioned by the shape of what it holds.
    return found as Map<string, Promise<unknown>>;
  }

  const created = new Map<string, Promise<unknown>>();
  scope[RENEWALS] = created;

  return created;
};

/** How long a tab waits for another's renewal before making its own: one that hangs holds no other back. */
const TURN_MS = 10_000;

/**
 * `renew` once no other tab of this site is renewing. Two tabs renew at the same instant — the session they share ends
 * at one — and the browser's session is one: in turn, the second carries what the first was given.
 */
const inTurn = async <T>(renew: () => Promise<T>): Promise<T> => {
  // Not in a page served without TLS, nor outside a browser.
  const locks = typeof navigator === 'undefined' ? undefined : (navigator as { locks?: LockManager }).locks;
  if (!locks) {
    return renew();
  }

  let started: Promise<T> | undefined;
  try {
    return await locks.request('plitzi.session', { signal: AbortSignal.timeout(TURN_MS) }, () => (started = renew()));
  } catch (error) {
    if (started) {
      throw error;
    }

    return renew();
  }
};

/**
 * One renewal of a session at a time in a page, whoever asks for it: asked while one is under way, its answer.
 *
 * A renewal replaces the credential it is made with. The page and the builder in it each hold the session and hear the
 * same refusal: renewed twice at once, the second carried a credential the first had just replaced, was refused — and
 * that refusal cleared the browser's session, signing the person out while they worked.
 *
 * `key` names the session: where it is renewed, and with what.
 */
export const pageRenewal = <T extends { status: number }>(key: string, renew: () => Promise<T>): Promise<T> => {
  const renewals = renewalsOf(globalThis);
  const underWay = renewals.get(key);
  if (underWay) {
    // Another copy's answer is of the same version of this module: an answer of a request, with its status.
    return underWay.then(answer => (isRecord(answer) && 'status' in answer ? (answer as T) : renew()));
  }

  const renewal = inTurn(renew).finally(() => renewals.delete(key));
  renewals.set(key, renewal);

  return renewal;
};
