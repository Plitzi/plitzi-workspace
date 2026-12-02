import { execute, selectOne, selectRows } from './query';
import { createSessionStore } from './sessions';
import { activityDue } from '../identity/sessionActivity';

import type { Tables } from './config';
import type { Queryable } from './query';
import type {
  AccountAccess,
  AccountAdapters,
  AccountQuery,
  AccountRecord,
  AccountStatus,
  MfaRecord,
  SessionContext
} from '../identity';
import type { Actor, IdentityAdapters, SpaceMembership, StoredSpaceToken } from '../identity';
import type { SpaceScope } from '../identity';
import type { PersonalSealing } from '../sealing';
import type { SSRSession } from '../types';

interface AccountRow {
  id: number;
  username: string;
  email: string;
  username_sealed?: string | null;
  email_sealed?: string | null;
  password_hash: string | null;
  status: string;
  verified: number;
  /** Joined from the session this lookup came in on, where there is one. */
  session_id?: number;
  session_expires_at?: number | null;
  session_last_active_at?: number | null;
  refresh_expires_at?: number | null;
  session_started_at?: number | null;
}

const ACCOUNT_COLUMNS =
  'a.id, a.username, a.email, a.username_sealed, a.email_sealed, a.password_hash, a.status, a.verified';

/**
 * A person's address and username as the row keeps them: in the clear, or — a store that seals them — an index in the
 * column a lookup reads and the sealed value beside it, opened here.
 */
const identityOf = (row: AccountRow, sealing?: PersonalSealing): { username: string; email: string } =>
  sealing && row.email_sealed && row.username_sealed
    ? { username: sealing.open(row.username_sealed), email: sealing.open(row.email_sealed) }
    : { username: row.username, email: row.email };

const toRecord = (row: AccountRow, sealing?: PersonalSealing): AccountRecord => ({
  id: row.id,
  ...identityOf(row, sealing),
  active: row.status === 'active',
  verified: row.verified === 1,
  ...(row.password_hash ? { passwordHash: row.password_hash } : {}),
  ...(row.refresh_expires_at !== null && row.refresh_expires_at !== undefined
    ? { refreshExpiresAt: row.refresh_expires_at }
    : {}),
  ...(row.session_started_at !== null && row.session_started_at !== undefined
    ? { sessionStartedAt: row.session_started_at }
    : {})
});

/**
 * An opaque single-use token, as a lookup key. Empty is not one.
 *
 * Clearing a reset token is written as `setResetToken(userId, '')` — the flows say so — and an empty string stored
 * as an empty string is a value that MATCHES: one lookup would then return whichever account was cleared first, and
 * a password-reset link with no token in it would work. Stored as NULL, and never looked up when blank.
 */
const asLookup = (token: string): string | undefined => (token.trim() === '' ? undefined : token);

const accessRows = (rows: { role: string; permission: string | null }[]): AccountAccess => {
  const roles = new Set<string>();
  const permissions = new Set<string>();

  for (const row of rows) {
    roles.add(row.role);
    if (row.permission) {
      permissions.add(row.permission);
    }
  }

  return { roles: [...roles], permissions: [...permissions] };
};

export const createAccountStore = (db: Queryable, t: Tables, sealing?: PersonalSealing) => {
  const sessions = createSessionStore(db, t);
  // What a lookup finds a person's value by: itself, or its index where the store seals it.
  const lookupOf = (value: string): string => (sealing ? sealing.index(value) : value);
  const record = (row: AccountRow): AccountRecord => toRecord(row, sealing);

  const findBy = (column: string, value: unknown): Promise<AccountRow | undefined> =>
    selectOne<AccountRow>(db, `SELECT ${ACCOUNT_COLUMNS} FROM ${t.account} a WHERE a.${column} = ? LIMIT 1`, [value]);

  const loadAccess = async (userId: number): Promise<AccountAccess> =>
    accessRows(
      await selectRows<{ role: string; permission: string | null }>(
        db,
        `SELECT r.name AS role, p.name AS permission
           FROM ${t.accountRole} ar
           JOIN ${t.role} r ON r.id = ar.role_id
           LEFT JOIN ${t.rolePermission} rp ON rp.role_id = r.id
           LEFT JOIN ${t.permission} p ON p.id = rp.permission_id
          WHERE ar.account_id = ?`,
        [userId]
      )
    );

  return {
    /**
     * Looked up BY THE TOKEN, which is what makes a session revocable: writing a new pair over the row retires the
     * previous one, so a credential that no longer matches is dead however valid its signature still is.
     *
     * A suspended account resolves to nothing at all rather than to an actor the caller then has to remember to
     * check — deactivating somebody has to end the session they are already holding, not just the next login.
     */
    findAccountByToken: async (token: string): Promise<Actor | undefined> => {
      const row = await selectOne<AccountRow>(
        db,
        `SELECT ${ACCOUNT_COLUMNS}, s.id AS session_id, s.expires_at AS session_expires_at,
                s.last_active_at AS session_last_active_at
           FROM ${t.session} s
           JOIN ${t.account} a ON a.id = s.account_id
          WHERE s.token = ? AND a.status = 'active'
          LIMIT 1`,
        [token]
      );

      if (!row) {
        return undefined;
      }

      const now = Math.floor(Date.now() / 1000);
      if (row.session_id !== undefined && activityDue(row.session_last_active_at, now)) {
        // Not awaited, and a failure is nothing to refuse a request over: it is the label on a list.
        void execute(db, `UPDATE ${t.session} SET last_active_at = ? WHERE id = ?`, [now, row.session_id]).catch(
          () => undefined
        );
      }

      const { roles, permissions } = await loadAccess(row.id);

      return {
        id: row.id,
        ...identityOf(row, sealing),
        verified: row.verified === 1,
        roles,
        permissions,
        token,
        expiresAt: row.session_expires_at ?? 0
      };
    },

    findSpaceToken: async (token: string): Promise<StoredSpaceToken | undefined> => {
      const row = await selectOne<{ space_id: number; scope: SpaceScope; account_id: number | null }>(
        db,
        `SELECT space_id, scope, account_id FROM ${t.spaceToken} WHERE token = ? LIMIT 1`,
        [token]
      );

      if (!row) {
        return undefined;
      }

      return {
        spaceId: row.space_id,
        scope: row.scope,
        ...(row.account_id !== null ? { userId: row.account_id } : {})
      };
    },

    findMembership: async (userId: number, spaceId: number): Promise<SpaceMembership | undefined> => {
      const rows = await selectRows<{ is_owner: number; role: string; permission: string | null }>(
        db,
        `SELECT sm.is_owner, r.name AS role, p.name AS permission
           FROM ${t.spaceMember} sm
           JOIN ${t.role} r ON r.id = sm.role_id
           LEFT JOIN ${t.rolePermission} rp ON rp.role_id = r.id
           LEFT JOIN ${t.permission} p ON p.id = rp.permission_id
          WHERE sm.account_id = ? AND sm.space_id = ?`,
        [userId, spaceId]
      );

      if (rows.length === 0) {
        return undefined;
      }

      const { roles, permissions } = accessRows(rows);

      return { spaceId, isOwner: rows[0].is_owner === 1, role: roles[0], permissions };
    },

    loadAccess,

    /**
     * A sign-in adds a session; a renewal replaces the one it names.
     *
     * The replace is an UPDATE on purpose, not a delete-then-insert: it keeps the row's identity, so the device
     * somebody sees in their session list is still the same device after it renews, and a session revoked in the
     * instant between the two cannot come back. When the update matches nothing — the session was revoked while
     * this renewal was in flight — **no row is written**. The caller walks away with a credential that is not
     * stored, which is a signed-out user rather than a revoked session resurrected.
     */
    saveSession: async (userId: number, session: SSRSession, context?: SessionContext): Promise<void> => {
      const replaces = context?.replaces;

      if (replaces?.refreshToken !== undefined || replaces?.accessToken !== undefined) {
        const column = replaces.refreshToken !== undefined ? 'refresh_token' : 'token';
        const value = replaces.refreshToken ?? replaces.accessToken;

        await execute(
          db,
          `UPDATE ${t.session}
              SET token = ?, expires_at = ?, refresh_token = ?, refresh_expires_at = ?
            WHERE ${column} = ? AND account_id = ?`,
          [
            session.token,
            session.expiresAt,
            session.refreshToken ?? null,
            session.refreshExpiresAt ?? null,
            value,
            userId
          ]
        );

        return;
      }

      await execute(
        db,
        `INSERT INTO ${t.session}
           (account_id, token, expires_at, refresh_token, refresh_expires_at, user_agent, ip, app_name, app_id, host)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          session.token,
          session.expiresAt,
          session.refreshToken ?? null,
          session.refreshExpiresAt ?? null,
          // Truncated rather than refused: a browser that sends a 4KB user agent has not done anything wrong, and
          // failing a sign-in over a label nobody reads would be absurd.
          context?.client?.userAgent?.slice(0, 255) ?? null,
          context?.client?.ip ?? null,
          context?.client?.app?.name.slice(0, 120) ?? null,
          context?.client?.app?.softwareId?.slice(0, 64) ?? null,
          context?.client?.host?.slice(0, 255) ?? null
        ]
      );
    },

    /**
     * By whichever half the caller is holding, or every session of an account.
     *
     * An empty target clears NOTHING — a `WHERE` assembled from no conditions is a `WHERE` that matches every row,
     * and the statement that would sign out an entire deployment must not be reachable by leaving an argument off.
     */
    clearSession: async (target: {
      accessToken?: string;
      refreshToken?: string;
      userId?: number;
      host?: string;
    }): Promise<void> => {
      // A site's sessions of one account: both, never either — `OR` would end the account's everywhere.
      if (target.host !== undefined) {
        if (target.userId !== undefined) {
          await execute(db, `DELETE FROM ${t.session} WHERE account_id = ? AND host = ?`, [target.userId, target.host]);
        }

        return;
      }

      const conditions: string[] = [];
      const params: unknown[] = [];

      if (target.userId !== undefined) {
        conditions.push('account_id = ?');
        params.push(target.userId);
      }

      if (target.accessToken !== undefined) {
        conditions.push('token = ?');
        params.push(target.accessToken);
      }

      if (target.refreshToken !== undefined) {
        conditions.push('refresh_token = ?');
        params.push(target.refreshToken);
      }

      if (conditions.length === 0) {
        return;
      }

      await execute(db, `DELETE FROM ${t.session} WHERE ${conditions.join(' OR ')}`, params);
    },

    findByUsername: async (username: string): Promise<AccountRecord | undefined> => {
      const row = await findBy('username', lookupOf(username));

      return row ? record(row) : undefined;
    },

    findByEmail: async (email: string): Promise<AccountRecord | undefined> => {
      const row = await findBy('email', lookupOf(email));

      return row ? record(row) : undefined;
    },

    /** `refreshExpiresAt` comes off the ROW: it is the deadline renewal honours, over the token's own expiry. */
    findByRefreshToken: async (token: string): Promise<AccountRecord | undefined> => {
      const row = await selectOne<AccountRow>(
        db,
        `SELECT ${ACCOUNT_COLUMNS}, s.refresh_expires_at, UNIX_TIMESTAMP(s.created_at) AS session_started_at
           FROM ${t.session} s
           JOIN ${t.account} a ON a.id = s.account_id
          WHERE s.refresh_token = ?
          LIMIT 1`,
        [token]
      );

      return row ? record(row) : undefined;
    },

    createAccount: async (account: {
      username: string;
      email: string;
      passwordHash: string;
      termsAccepted?: { version: string; at: Date };
    }): Promise<AccountRecord> => {
      const result = await execute(
        db,
        `INSERT INTO ${t.account} (username, email, username_sealed, email_sealed, password_hash, terms_version, terms_accepted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          lookupOf(account.username),
          lookupOf(account.email),
          sealing ? sealing.seal(account.username) : null,
          sealing ? sealing.seal(account.email) : null,
          account.passwordHash,
          account.termsAccepted?.version ?? null,
          account.termsAccepted?.at ?? null
        ]
      );

      return {
        id: result.insertId,
        username: account.username,
        email: account.email,
        active: true,
        verified: false,
        passwordHash: account.passwordHash
      };
    },

    setPassword: async (userId: number, passwordHash: string): Promise<void> => {
      await execute(db, `UPDATE ${t.account} SET password_hash = ? WHERE id = ?`, [passwordHash, userId]);
    },

    setResetToken: async (userId: number, token: string): Promise<void> => {
      await execute(db, `UPDATE ${t.account} SET reset_token = ? WHERE id = ?`, [asLookup(token) ?? null, userId]);
    },

    findByResetToken: async (token: string): Promise<AccountRecord | undefined> => {
      const lookup = asLookup(token);
      if (!lookup) {
        return undefined;
      }

      const row = await findBy('reset_token', lookup);

      return row ? record(row) : undefined;
    },

    setValidationToken: async (userId: number, token: string): Promise<void> => {
      await execute(db, `UPDATE ${t.account} SET validation_token = ? WHERE id = ?`, [asLookup(token) ?? null, userId]);
    },

    findByValidationToken: async (token: string): Promise<AccountRecord | undefined> => {
      const lookup = asLookup(token);
      if (!lookup) {
        return undefined;
      }

      const row = await findBy('validation_token', lookup);

      return row ? record(row) : undefined;
    },

    /**
     * The address is parked in its own column, so nothing that resolves an account by email can find it: it is not
     * this account's address until it is confirmed, and a lookup that matched it would let an unconfirmed change
     * take over a sign-in identifier.
     */
    setPendingEmail: async (userId: number, email: string, token: string): Promise<void> => {
      await execute(
        db,
        `UPDATE ${t.account} SET pending_email = ?, pending_email_sealed = ?, pending_email_token = ? WHERE id = ?`,
        [lookupOf(email), sealing ? sealing.seal(email) : null, asLookup(token) ?? null, userId]
      );
    },

    findByPendingEmail: async (token: string): Promise<{ account: AccountRecord; email: string } | undefined> => {
      const lookup = asLookup(token);
      if (!lookup) {
        return undefined;
      }

      const row = await selectOne<AccountRow & { pending_email: string | null; pending_email_sealed: string | null }>(
        db,
        `SELECT ${ACCOUNT_COLUMNS}, a.pending_email, a.pending_email_sealed FROM ${t.account} a
          WHERE a.pending_email_token = ? LIMIT 1`,
        [lookup]
      );
      const pending =
        sealing && row?.pending_email_sealed ? sealing.open(row.pending_email_sealed) : row?.pending_email;

      // A token with no address beside it is a half-written row, not a confirmation anybody can act on.
      return row && pending ? { account: record(row), email: pending } : undefined;
    },

    clearPendingEmail: async (userId: number): Promise<void> => {
      await execute(
        db,
        `UPDATE ${t.account} SET pending_email = NULL, pending_email_sealed = NULL, pending_email_token = NULL WHERE id = ?`,
        [userId]
      );
    },

    setVerified: async (userId: number, verified: boolean): Promise<void> => {
      await execute(db, `UPDATE ${t.account} SET verified = ?, validation_token = NULL WHERE id = ?`, [
        verified ? 1 : 0,
        userId
      ]);
    },

    findById: async (userId: number): Promise<AccountRecord | undefined> => {
      const row = await findBy('id', userId);

      return row ? record(row) : undefined;
    },

    /**
     * Only the columns the caller named. A blanket UPDATE cannot tell "leave the email alone" from "clear it", and
     * a profile form that posts one field would wipe the other.
     */
    updateAccount: async (userId: number, changes: { username?: string; email?: string }): Promise<AccountRecord> => {
      const columns: string[] = [];
      const params: unknown[] = [];

      if (changes.username !== undefined) {
        columns.push('username = ?', 'username_sealed = ?');
        params.push(lookupOf(changes.username), sealing ? sealing.seal(changes.username) : null);
      }

      if (changes.email !== undefined) {
        columns.push('email = ?', 'email_sealed = ?');
        params.push(lookupOf(changes.email), sealing ? sealing.seal(changes.email) : null);
      }

      if (columns.length > 0) {
        await execute(db, `UPDATE ${t.account} SET ${columns.join(', ')} WHERE id = ?`, [...params, userId]);
      }

      const row = await findBy('id', userId);
      if (!row) {
        throw new Error(`@plitzi/sdk-kernel/mysql: account ${userId} disappeared while being updated.`);
      }

      return record(row);
    },

    setStatus: async (userId: number, status: AccountStatus): Promise<void> => {
      await execute(db, `UPDATE ${t.account} SET status = ? WHERE id = ?`, [status, userId]);
    },

    /**
     * The row goes, and its sessions with it — the foreign key cascades, so there is no window in which a deleted
     * account still has a working credential. A deployment that has to keep the row for its content or its invoices
     * replaces this adapter with one that anonymises instead; the sessions still have to go.
     */
    deleteAccount: async (userId: number): Promise<void> => {
      await execute(db, `DELETE FROM ${t.account} WHERE id = ?`, [userId]);
    },

    listAccounts: async (query: AccountQuery): Promise<{ accounts: AccountRecord[]; total: number }> => {
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (query.search && sealing) {
        // A sealed address is found whole or not at all: nothing of it can be matched in part without reading it.
        conditions.push('(a.username = ? OR a.email = ?)');
        params.push(lookupOf(query.search), lookupOf(query.search));
      } else if (query.search) {
        conditions.push('(a.username LIKE ? OR a.email LIKE ?)');
        // Escaped, or a search for `100%` matches every account and one for `_` matches all of them too.
        const like = `%${query.search.replace(/[%_\\]/g, character => `\\${character}`)}%`;
        params.push(like, like);
      }

      if (query.status) {
        conditions.push('a.status = ?');
        params.push(query.status);
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
      const offset = Math.max(query.offset ?? 0, 0);

      const counted = await selectOne<{ total: number }>(
        db,
        `SELECT COUNT(*) AS total FROM ${t.account} a ${where}`,
        params
      );

      const rows = await selectRows<AccountRow>(
        db,
        `SELECT ${ACCOUNT_COLUMNS} FROM ${t.account} a ${where} ORDER BY a.id ASC LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      );

      return { accounts: rows.map(record), total: counted?.total ?? 0 };
    },

    /** Exactly these roles, which means the ones not named are taken away. Unknown names are ignored, not created. */
    setRoles: async (userId: number, roles: string[]): Promise<void> => {
      await execute(db, `DELETE FROM ${t.accountRole} WHERE account_id = ?`, [userId]);

      if (roles.length === 0) {
        return;
      }

      const placeholders = roles.map(() => '?').join(', ');
      await execute(
        db,
        `INSERT INTO ${t.accountRole} (account_id, role_id)
         SELECT ?, id FROM ${t.role} WHERE name IN (${placeholders})`,
        [userId, ...roles]
      );
    },

    saveOtp: async (code: {
      purpose: string;
      identifier: string;
      codeHash: string;
      expiresAt: number;
      userId?: number;
    }): Promise<void> => {
      // The previous code for the same purpose and address stops working the moment a new one is asked for: two
      // live codes means the older one is a second, quieter way in.
      // An identifier is an address or a username: its index, where the store seals them.
      const identifier = lookupOf(code.identifier);
      await execute(db, `DELETE FROM ${t.otp} WHERE purpose = ? AND identifier = ?`, [code.purpose, identifier]);
      await execute(
        db,
        `INSERT INTO ${t.otp} (account_id, purpose, identifier, code_hash, expires_at) VALUES (?, ?, ?, ?, ?)`,
        [code.userId ?? null, code.purpose, identifier, code.codeHash, code.expiresAt]
      );
    },

    findOtp: async (purpose: string, identifier: string) => {
      const row = await selectOne<{ id: number; code_hash: string; expires_at: number; account_id: number | null }>(
        db,
        `SELECT id, code_hash, expires_at, account_id FROM ${t.otp}
          WHERE purpose = ? AND identifier = ? ORDER BY id DESC LIMIT 1`,
        [purpose, lookupOf(identifier)]
      );

      if (!row) {
        return undefined;
      }

      return {
        id: row.id,
        codeHash: row.code_hash,
        expiresAt: row.expires_at,
        ...(row.account_id !== null ? { userId: row.account_id } : {})
      };
    },

    consumeOtp: async (id: number): Promise<void> => {
      await execute(db, `DELETE FROM ${t.otp} WHERE id = ?`, [id]);
    },

    /**
     * The second factor. `recovery_codes` is a newline-separated list of digests, not a JSON blob: it is only ever
     * read whole and written whole, and a text column that a human can read in a crisis beats one they cannot.
     */
    loadMfa: async (userId: number): Promise<MfaRecord | undefined> => {
      const row = await selectOne<{
        secret: string;
        confirmed_at: number | null;
        recovery_codes: string | null;
        last_used_step: number | null;
      }>(db, `SELECT secret, confirmed_at, recovery_codes, last_used_step FROM ${t.mfa} WHERE account_id = ? LIMIT 1`, [
        userId
      ]);

      if (!row) {
        return undefined;
      }

      return {
        secret: row.secret,
        ...(row.confirmed_at !== null ? { confirmedAt: row.confirmed_at } : {}),
        recoveryCodes: (row.recovery_codes ?? '').split('\n').filter(Boolean),
        ...(row.last_used_step !== null ? { lastUsedStep: row.last_used_step } : {})
      };
    },

    saveMfa: async (userId: number, mfaRecord: MfaRecord): Promise<void> => {
      await execute(
        db,
        `INSERT INTO ${t.mfa} (account_id, secret, confirmed_at, recovery_codes, last_used_step) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           secret = VALUES(secret), confirmed_at = VALUES(confirmed_at), recovery_codes = VALUES(recovery_codes),
           last_used_step = VALUES(last_used_step)`,
        [
          userId,
          mfaRecord.secret,
          mfaRecord.confirmedAt ?? null,
          (mfaRecord.recoveryCodes ?? []).join('\n'),
          mfaRecord.lastUsedStep ?? null
        ]
      );
    },

    deleteMfa: async (userId: number): Promise<void> => {
      await execute(db, `DELETE FROM ${t.mfa} WHERE account_id = ?`, [userId]);
    },

    listSessions: (userId: number, currentToken?: string) => sessions.list(userId, currentToken),
    revokeSession: (userId: number, sessionId: number) => sessions.revoke(userId, sessionId),
    revokeOtherSessions: (userId: number, currentToken: string) => sessions.revokeOthers(userId, currentToken)
  } satisfies IdentityAdapters & AccountAdapters;
};

/** Every adapter of an account store on MySQL, each one there: what `createMysqlStore` groups as `users`. */
export type MysqlAccountStore = ReturnType<typeof createAccountStore>;
