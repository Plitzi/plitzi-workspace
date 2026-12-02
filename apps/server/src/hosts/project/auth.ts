import { createHmac } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { generateTokenKeys } from '@plitzi/sdk-kernel/tokens';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { AuthSettings } from '../../core/auth/createAuth';
import type { UsersAdapter } from '../../core/auth/users';
import type { TokenKeys } from '@plitzi/sdk-kernel/tokens';

/**
 * A project's people, with what the project's server already holds for whatever the project did not say (RFC 0036 §7):
 * the keys credentials are signed with (made once and kept in `state/auth-keys.json`, or `PLITZI_TOKEN_KEYS`), the
 * secret (derived from `PLITZI_SIGNING_SECRET`), who it is (`PUBLIC_URL`, else the project's own mark), where sessions are
 * kept (`state/sessions.db`, for every process of the server).
 */

/** `PLITZI_TOKEN_KEYS`: the keys a deployment keeps as a secret of its own, as `generateTokenKeys()` writes them. */
const TOKEN_KEYS_ENV = 'PLITZI_TOKEN_KEYS';
const KEYS_FILE = 'auth-keys.json';
const SESSIONS_FILE = 'sessions.db';

const isTokenKeys = (value: unknown): value is TokenKeys =>
  isRecord(value) &&
  Array.isArray(value.verifying) &&
  value.verifying.every(key => isRecord(key) && typeof key.kid === 'string' && typeof key.publicKey === 'string') &&
  (value.signing === undefined ||
    (isRecord(value.signing) && typeof value.signing.kid === 'string' && typeof value.signing.privateKey === 'string'));

const keysFrom = (text: string, where: string): TokenKeys => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }

  if (!isTokenKeys(parsed)) {
    throw new Error(
      `${where} holds no keys: { signing: { kid, privateKey }, verifying: [{ kid, publicKey }] }, as generateTokenKeys() ` +
        '(@plitzi/sdk-kernel/tokens) writes them — or remove it, and the project makes new ones (every session ends).'
    );
  }

  return parsed;
};

/**
 * The keys this project signs credentials with: the environment's, or the ones it made the first time and keeps — made
 * by whichever process gets there first, read by the rest. Never committed: `state/` is the deployment's.
 */
const projectKeys = (stateDir: string): TokenKeys => {
  const given = process.env[TOKEN_KEYS_ENV];
  if (given) {
    return keysFrom(given, TOKEN_KEYS_ENV);
  }

  const file = path.join(stateDir, KEYS_FILE);
  try {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(file, `${JSON.stringify(generateTokenKeys(), null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  } catch (error: unknown) {
    if (!isRecord(error) || error.code !== 'EEXIST') {
      throw error;
    }
  }

  return keysFrom(readFileSync(file, 'utf-8'), `state/${KEYS_FILE}`);
};

/**
 * The project's auth secret — what signs its CSRF tokens — derived from `PLITZI_SIGNING_SECRET`, so the project keeps
 * one secret and a token of one use is never one of the other.
 */
const projectSecret = (): string => {
  const signing = process.env.PLITZI_SIGNING_SECRET ?? '';
  if (signing.length < 32) {
    throw new Error(
      'adapters.users in src/config/serverOptions.ts signs with PLITZI_SIGNING_SECRET, which .env does not hold (32 ' +
        'characters or more): `openssl rand -base64 48` makes one — or say auth.secret beside it.'
    );
  }

  return createHmac('sha256', signing).update('plitzi-project-auth').digest('base64url');
};

/** How the project's credentials are made: what it said in `auth`, the rest the server's. */
export const projectAuthSettings = (
  given: Partial<AuthSettings> | undefined,
  { stateDir, mark }: { stateDir: string; mark: string }
): AuthSettings => ({
  ...given,
  tokens: {
    ...given?.tokens,
    keys: given?.tokens?.keys ?? projectKeys(stateDir),
    issuer: given?.tokens?.issuer ?? process.env.PUBLIC_URL ?? `urn:plitzi:project:${mark}`
  },
  secret: given?.secret ?? projectSecret()
});

/** The project's people as its server serves them: their sessions in `state/sessions.db` unless it keeps them itself. */
export const projectUsers = async (users: UsersAdapter, { stateDir }: { stateDir: string }): Promise<UsersAdapter> => ({
  ...users,
  // Opened only for a project that keeps sessions here: `node:sqlite` is not loaded by every server that starts.
  sessions:
    users.sessions ??
    (await import('@plitzi/sdk-actions/sqlite')).createSqliteKv({
      file: path.join(stateDir, SESSIONS_FILE),
      table: 'sessions'
    })
});
