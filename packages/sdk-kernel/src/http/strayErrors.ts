import { serverLog } from '../log/serverLog';

/** What a connection fails with, by its peer or the network's doing — never by this process's own state. */
const NETWORK_CODES: ReadonlySet<string> = new Set([
  'EADDRNOTAVAIL',
  'EAI_AGAIN',
  'ECONNABORTED',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTDOWN',
  'EHOSTUNREACH',
  'ENETDOWN',
  'ENETUNREACH',
  'ENOTFOUND',
  'ETIMEDOUT'
]);

/**
 * Whether an error nobody caught is one connection's: a peer that hung up, a name with no address, a network with no
 * route to it. Its request has failed already, and nothing else of the process has to do with it — unlike any other
 * uncaught error, after which nobody knows what was left half done. A server that cannot listen is not one.
 */
export const isStraySocketError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }

  // What a name with several addresses fails with: one error for each it tried.
  if (error instanceof AggregateError && error.errors.length > 0) {
    return error.errors.every(isStraySocketError);
  }

  const { code, syscall } = error as NodeJS.ErrnoException; // A system error's own fields, absent on any other.

  return syscall !== 'listen' && code !== undefined && NETWORK_CODES.has(code);
};

/**
 * Keeps the process serving past a stray socket's error, which is said and goes no further: ended by it, one space's
 * request to a service that was away stopped every other space's runs. Any other uncaught error is said and ends the
 * process, as Node ends it. For a deployment with no `uncaughtException` handler of its own (`closeOnSignals` calls it);
 * one that has its own asks `isStraySocketError` there. Answers a function that removes it.
 */
export const outliveStraySocketErrors = (): (() => void) => {
  const onUncaught = (error: unknown, origin: NodeJS.UncaughtExceptionOrigin): void => {
    if (isStraySocketError(error)) {
      serverLog.error('server', 'a connection failed with nothing listening to it; the server goes on', error);

      return;
    }

    serverLog.error('server', `${origin}: exiting`, error);
    process.exit(1);
  };

  process.on('uncaughtException', onUncaught);

  return () => {
    process.off('uncaughtException', onUncaught);
  };
};
