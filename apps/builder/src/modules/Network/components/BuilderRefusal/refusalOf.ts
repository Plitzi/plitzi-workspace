import { CombinedGraphQLErrors, ServerParseError } from '@apollo/client/errors';

/** Why the builder could not open its space, as the person reads it: what happened, what to do, and the way out. */
export type BuilderRefusalKind = 'signedOut' | 'notFound' | 'unreachable' | 'outdated' | 'other';

export type BuilderRefusal = { kind: BuilderRefusalKind; title: string; description: string };

/** What the builder says once its person may not see the space it is open on. */
export const ACCESS_REMOVED: BuilderRefusal = {
  kind: 'notFound',
  title: 'You no longer have access to this space',
  description:
    'An administrator removed you from it, or your role there ended. What you had saved is still there. Ask one of ' +
    'its administrators if you need to come back.'
};

/** Whether the server refused with a reason for the person: a space deleted, or taken offline, or not their role's. */
const saysWhy = (error: unknown): boolean =>
  CombinedGraphQLErrors.is(error) &&
  error.errors.some(({ extensions }) => extensions?.code === 'SPACE_NOT_SERVED' || extensions?.code === 'FORBIDDEN');

/**
 * The refusal a failed load reads as. A credential the server no longer takes and a session that ended are the same thing
 * to the person — sign in again — and a space they cannot reach is said as not found, as the API says it.
 */
export const refusalOf = (error: unknown): BuilderRefusal => {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const status =
    typeof error === 'object' && error !== null && 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode
      : undefined;

  // Not the API's answer: a gateway's own page, or — answered 200 — a Wi-Fi's that asks to sign in to it.
  const isNotTheApi = ServerParseError.is(error) || (status !== undefined && (status < 400 || status >= 500));
  if (message === 'Failed to fetch' || isNotTheApi) {
    return {
      kind: 'unreachable',
      title: 'The builder cannot reach Plitzi',
      description: 'Your connection or Plitzi may be down. Your saved work is safe on the server.'
    };
  }

  // Plitzi was released since this page was opened, past what it still takes from an older builder.
  if (status === 426) {
    return {
      kind: 'outdated',
      title: 'Plitzi was updated',
      description:
        'This version of the builder is out of date. Reload the page to get the current one. Your saved work is safe.'
    };
  }

  if (saysWhy(error) && message) {
    return { kind: 'notFound', title: 'You cannot open this space', description: message };
  }

  if (status === 401 || /authenticat|not authorized|session|credential|token/i.test(message)) {
    return {
      kind: 'signedOut',
      title: 'Your session has ended',
      description: 'Sign in again to continue where you were. Your saved work is safe.'
    };
  }

  if (status === 404 || status === 403 || /not found/i.test(message)) {
    return {
      kind: 'notFound',
      title: 'You cannot open this space',
      description: 'It was deleted, moved to another workspace or taken offline by Plitzi, or your access was removed.'
    };
  }

  return {
    kind: 'other',
    title: 'The builder could not open this space',
    description: message ? `The server said: ${message}` : 'The server gave no reason.'
  };
};
