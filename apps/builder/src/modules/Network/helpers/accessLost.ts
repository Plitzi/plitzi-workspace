import { CombinedGraphQLErrors } from '@apollo/client/errors';

/**
 * A space the person may not see any more while the builder is open on it: an administrator removed them, or Plitzi
 * stopped serving it. Heard from whichever says so first — a request refused, or the subscriptions closed — and said
 * once by the network provider in place of the builder: left as it was, they went on editing what no longer saved.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export const onAccessLost = (listener: Listener): (() => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

/** The reason the server closes a listener's socket with once its person may not see the space (its `watchAccess`). */
const ACCESS_REFUSED = 'Access Not Authorized';

/** Hears a closed connection's reason, and answers whether it was the access and not the session. */
export const hearAccessRefused = (reason: string): boolean => {
  if (reason !== ACCESS_REFUSED) {
    return false;
  }

  listeners.forEach(listener => {
    listener();
  });

  return true;
};

/** Whether a request was refused because the person holds no role in the space at all, or the space is not served. */
export const isAccessLost = (error: unknown): boolean =>
  CombinedGraphQLErrors.is(error) &&
  error.errors.some(
    ({ extensions }) =>
      extensions?.code === 'SPACE_NOT_SERVED' || (extensions?.code === 'FORBIDDEN' && extensions.role === null)
  );
