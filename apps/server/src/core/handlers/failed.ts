import { failureOf } from '@plitzi/sdk-kernel/http';
import { serverLog } from '@plitzi/sdk-kernel/log';

import type { Failure } from '@plitzi/sdk-kernel/http';

/** Where it failed, and the `reference` its answer carries when nobody planned for it: log it beside the error. */
export type FailedRoute = { method: string; path: string; reference?: string };

export type ReportError = (error: unknown, route: FailedRoute) => void;

/** What a route that threw answers (`failureOf`), told to whoever listens — the server's log, with nobody. */
export const reportFailure = (scope: string, error: unknown, route: FailedRoute, onError?: ReportError): Failure => {
  const failure = failureOf(error);
  const { method, path } = route;
  if (onError) {
    onError(error, { method, path, ...(failure.reference === undefined ? {} : { reference: failure.reference }) });
  } else {
    const said = failure.reference === undefined ? '' : ` (reference ${failure.reference})`;
    serverLog.error(scope, `${method} ${path} failed${said}`, error);
  }

  return failure;
};
