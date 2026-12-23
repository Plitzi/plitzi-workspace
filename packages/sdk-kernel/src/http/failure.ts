import { randomUUID } from 'node:crypto';

/**
 * Whatever was thrown, as it is answered — the one reading of it for every server and route, so a store out of reach or
 * a value no column takes is said as what it is, and what nobody planned for says so without its words: those go to the
 * log, under the `reference` the answer carries.
 */
export type Failure = {
  status: number;
  code: string;
  message: string;
  /** Seconds to wait before asking again, for what passes on its own. */
  retryAfter?: number;
  /** Nobody planned for it: a defect, logged whole under this. */
  reference?: string;
};

const UNAVAILABLE: Failure = {
  status: 503,
  code: 'UNAVAILABLE',
  message: 'The data behind this could not be reached just now: try again in a few seconds.',
  retryAfter: 5
};

const BAD_VALUE: Failure = {
  status: 400,
  code: 'BAD_USER_INPUT',
  message: 'Something sent is not a value this takes: too long, too large or of another type.'
};

/** What a store's driver — Prisma, mysql2, MongoDB's — names its own errors by, read without loading any. */
const BY_CODE: Readonly<Record<string, Failure>> = {
  // MySQL out of reach, its pool full, a deadlock lost: each passes.
  P1001: UNAVAILABLE,
  P1002: UNAVAILABLE,
  P1008: UNAVAILABLE,
  P1017: UNAVAILABLE,
  P2024: UNAVAILABLE,
  P2028: UNAVAILABLE,
  P2034: UNAVAILABLE,
  ECONNREFUSED: UNAVAILABLE,
  ECONNRESET: UNAVAILABLE,
  ETIMEDOUT: UNAVAILABLE,
  PROTOCOL_CONNECTION_LOST: UNAVAILABLE,
  ER_CON_COUNT_ERROR: UNAVAILABLE,
  ER_LOCK_DEADLOCK: UNAVAILABLE,
  ER_LOCK_WAIT_TIMEOUT: UNAVAILABLE,
  // The same, as numbers: what Prisma's MariaDB adapter keeps of an error it has no name for. The server's own first
  // — shutting down, read-only after a failover, a lock waited for too long — then its driver's: no connection to be had,
  // or one that closed or went quiet.
  ...Object.fromEntries(
    [
      1040, 1053, 1203, 1205, 1213, 1290, 1836, 1927, 45001, 45004, 45009, 45012, 45013, 45019, 45026, 45027, 45028,
      45035, 45037, 45042, 45061
    ].map(code => [String(code), UNAVAILABLE])
  ),
  ...Object.fromEntries([1264, 1292, 1366, 1406, 3140].map(code => [String(code), BAD_VALUE])),
  ER_DATA_TOO_LONG: BAD_VALUE,
  ER_WARN_DATA_OUT_OF_RANGE: BAD_VALUE,
  ER_TRUNCATED_WRONG_VALUE: BAD_VALUE,
  P2000: BAD_VALUE,
  P2006: BAD_VALUE,
  P2007: BAD_VALUE,
  P2011: BAD_VALUE,
  P2012: BAD_VALUE,
  P2020: BAD_VALUE,
  P2033: BAD_VALUE,
  P2002: { status: 409, code: 'CONFLICT', message: 'There is one like it already: somebody may have just made it.' },
  // Raised both ways: writing what points at a row that is gone, and removing a row something points at.
  P2003: {
    status: 409,
    code: 'CONFLICT',
    message: 'Something this depends on is not there any more, or something else still uses it: read it again.'
  },
  P2025: { status: 404, code: 'NOT_FOUND', message: 'It is not there any more: somebody may have just removed it.' },
  ER_DUP_ENTRY: {
    status: 409,
    code: 'CONFLICT',
    message: 'There is one like it already: somebody may have just made it.'
  },
  '11000': { status: 409, code: 'CONFLICT', message: 'There is one like it already: somebody may have just made it.' }
};

const AWAY = new Set([
  'PrismaClientInitializationError',
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoPoolClearedError',
  'MongoWaitQueueTimeoutError',
  'MongoTopologyClosedError',
  'MaxRetriesPerRequestError'
]);

const TYPED = new Set(['PrismaClientValidationError', 'BSONError', 'BSONRuntimeError']);

/**
 * A query asking for what the client knows nothing of, or leaving out what it needs: ours, whatever was sent — a client
 * older than the code that calls it, above all. Read as a bad value it answered 400 with nothing in the log.
 */
const MISWRITTEN = /Unknown (?:argument|field)|Argument `[^`]+` is missing/;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** An error that says itself what it answers: a refusal of ours, or a parser's own — with a status under 500, or 503. */
const saidByItself = (error: Record<string, unknown>, message: string): Failure | undefined => {
  const extensions = isObject(error.extensions) ? error.extensions : {};
  const http = isObject(extensions.http) ? extensions.http : {};
  const status = [http.status, error.status].find(each => typeof each === 'number');
  const code = typeof extensions.code === 'string' ? extensions.code : undefined;
  if (code !== undefined && code !== 'INTERNAL_SERVER_ERROR') {
    return { status: status ?? 400, code, message };
  }

  return status !== undefined && ((status >= 400 && status < 500) || status === 503)
    ? { status, code: code ?? 'REFUSED', message }
    : undefined;
};

/** How deep a cause is looked for: Prisma wraps what its adapter refused with, and a service what Prisma did. */
const CAUSES_MOST = 5;

/** What an error was raised for: its `cause` — or, under a Prisma error with no code of its own, its adapter's. */
const causeOf = (error: Record<string, unknown>): unknown => {
  const adapter = isObject(error.meta) ? error.meta.driverAdapterError : undefined;

  return error.cause ?? (isObject(adapter) ? adapter.cause : undefined);
};

const knownFailure = (error: unknown): Failure | undefined => {
  let cause: unknown = error;
  for (let depth = 0; depth < CAUSES_MOST && isObject(cause); depth += 1) {
    const name = typeof cause.name === 'string' ? cause.name : '';
    const message = typeof cause.message === 'string' ? cause.message : '';
    const code = typeof cause.code === 'string' || typeof cause.code === 'number' ? String(cause.code) : '';
    const said = saidByItself(cause, message);
    if (said) {
      return said;
    }

    if (AWAY.has(name)) {
      return UNAVAILABLE;
    }

    if (TYPED.has(name)) {
      return MISWRITTEN.test(message) ? undefined : BAD_VALUE;
    }

    if (Object.hasOwn(BY_CODE, code)) {
      return BY_CODE[code];
    }

    cause = causeOf(cause);
  }

  return undefined;
};

export const failureOf = (error: unknown): Failure => {
  const known = knownFailure(error);
  if (known) {
    return known;
  }

  const reference = randomUUID().slice(0, 8);

  return {
    status: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: `Something broke here, not in what you sent. If it goes on, say this reference: ${reference}.`,
    reference
  };
};
