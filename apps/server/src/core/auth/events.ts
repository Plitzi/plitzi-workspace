import { verifySignature } from '@plitzi/sdk-kernel/http';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { AuthOutcome } from './api';
import type { AuthRequest } from './routes';
import type { SignatureVerification } from '@plitzi/sdk-kernel/http';
import type { AccountAdapters, KvSessions } from '@plitzi/sdk-kernel/identity';

/**
 * What the accounts' own backend tells this server as it happens (`POST /auth/events`): an account blocked or deleted
 * there has its sessions here ended at once, and one whose roles changed is told so in every session it holds — rather
 * than at its next renewal, which is when this server would otherwise read the accounts again. Each event is signed by
 * the backend with a secret both hold; one not signed so is refused before anything is read of it.
 */

export const ACCOUNT_EVENT_TYPES = ['account.blocked', 'account.deleted', 'account.changed'] as const;

export type AccountEventType = (typeof ACCOUNT_EVENT_TYPES)[number];

/** One thing that happened to an account, by the id the accounts give it (`AccountRecord.id`). */
export type AccountEvent = { type: AccountEventType; userId: number };

export type AccountEventsConfig = {
  /** What the backend signs each event's body with (an HMAC), and this server checks it by: at least 32 characters. */
  secret: string;
  /**
   * How the backend signs: the header its signature travels in and the digest — `x-plitzi-signature` and `sha256` unless
   * said, the signature as hex, base64, `sha256=<hex>` or Stripe's `t=…,v1=…`. A `timestampHeader` signs the moment
   * too (`<timestamp>.<body>`), and `toleranceSeconds` refuses one older than that: a replay.
   */
  signature?: Partial<SignatureVerification>;
  /**
   * The backend's own payload, read as these events — for one that sends its own shape and cannot send this one. None,
   * and the body is `{ type, userId }` or a list of them. What it answers is checked as either.
   */
  read?: (body: unknown) => unknown;
};

/** What one event did, as the backend is answered. */
type EventResult = AccountEvent & { ended?: number; refreshed?: number; message: string };

const SIGNATURE: SignatureVerification = { header: 'x-plitzi-signature', algorithm: 'sha256' };

const refused = (status: number, error: string): AuthOutcome => ({ ok: false, status, body: { error } });

const sessionsCount = (count: number): string => (count === 1 ? '1 session' : `${String(count)} sessions`);

const isEventType = (value: unknown): value is AccountEventType => ACCOUNT_EVENT_TYPES.some(type => type === value);

/** The events a body says, or what is wrong with it — every one checked before any is applied. */
const eventsOf = (value: unknown): { ok: true; events: AccountEvent[] } | { ok: false; problem: string } => {
  const entries = Array.isArray(value) ? value : [value];
  const events: AccountEvent[] = [];
  for (const [index, entry] of entries.entries()) {
    const at = entries.length > 1 ? `event ${String(index + 1)}` : 'the event';
    if (!isRecord(entry) || !isEventType(entry.type)) {
      return { ok: false, problem: `${at} is none of ${ACCOUNT_EVENT_TYPES.join(', ')}: { type, userId }` };
    }

    if (typeof entry.userId !== 'number' || !Number.isInteger(entry.userId)) {
      return { ok: false, problem: `${at} (${entry.type}) names no account: its userId is the account's id, a number` };
    }

    events.push({ type: entry.type, userId: entry.userId });
  }

  return events.length > 0 ? { ok: true, events } : { ok: false, problem: 'no event was sent' };
};

/** The route that hears them, given the accounts and — when this server keeps the sessions — its session store. */
export const createAccountEvents = ({
  config,
  adapters,
  sessions,
  revoked
}: {
  config: AccountEventsConfig;
  adapters: Pick<AccountAdapters, 'clearSession'>;
  sessions?: KvSessions;
  /** Told of an account whose sessions were changed or ended here, so no process answers them as they were. */
  revoked?: (userId: number) => Promise<void>;
}) => {
  if (config.secret.length < 32) {
    throw new Error(
      `createAuth's \`events.secret\` is ${String(config.secret.length)} characters; the backend signs its events with ` +
        'it, so it takes at least 32 — `openssl rand -base64 48` makes one, given to both'
    );
  }

  const verification: SignatureVerification = { ...SIGNATURE, ...config.signature };

  const apply = async ({ type, userId }: AccountEvent): Promise<EventResult> => {
    if (type === 'account.changed') {
      if (!sessions) {
        return {
          type,
          userId,
          message: 'Nothing kept here to change: the account store answers who a session is itself'
        };
      }

      const { refreshed, ended } = await sessions.refreshAccount(userId);
      await revoked?.(userId);

      return {
        type,
        userId,
        refreshed,
        ended,
        message:
          ended > 0
            ? `The accounts no longer answer for an active account ${String(userId)}: its ${sessionsCount(ended)} ended`
            : `${sessionsCount(refreshed)} told who account ${String(userId)} is now`
      };
    }

    if (sessions) {
      const ended = await sessions.endAccount(userId);
      await revoked?.(userId);

      return { type, userId, ended, message: `${sessionsCount(ended)} of account ${String(userId)} ended` };
    }

    await adapters.clearSession({ userId });

    return { type, userId, message: `The sessions of account ${String(userId)} ended` };
  };

  return {
    handle: async (req: AuthRequest): Promise<AuthOutcome> => {
      const raw = req.rawBody ?? '';
      const signed = verifySignature(verification, config.secret, req.headers, raw);
      if (!signed.ok) {
        return refused(
          401,
          `The event is not signed with the secret this server shares with the backend: ${signed.reason}`
        );
      }

      let body: unknown;
      try {
        body = raw ? JSON.parse(raw) : undefined;
      } catch {
        return refused(400, 'The event is not JSON');
      }

      const read = eventsOf(config.read ? config.read(body) : body);
      if (!read.ok) {
        return refused(400, `The event does not read: ${read.problem}`);
      }

      const results: EventResult[] = [];
      for (const event of read.events) {
        results.push(await apply(event));
      }

      return { ok: true, body: { results } };
    }
  };
};
