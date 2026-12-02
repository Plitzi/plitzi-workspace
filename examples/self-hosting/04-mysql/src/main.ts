import { createPublicKey } from 'node:crypto';

import { consoleLogger } from '@plitzi/sdk-kernel/log';
import { createMysqlStore } from '@plitzi/sdk-kernel/mysql';
import { generateTokenKeys } from '@plitzi/sdk-kernel/tokens';
import { createJsonAdapters, createServer } from '@plitzi/sdk-server';

import { seed } from './seed.ts';
// The same two pages as the sessions example. What changes here is not what gets rendered — it is where the people
// come from, and copying two hundred lines of page definition across would bury the one difference that matters.
import { offlineData } from '../../03-sessions/src/space.ts';

import type { TokenKeys } from '@plitzi/sdk-kernel/tokens';
import type { AuthSettings } from '@plitzi/sdk-server/auth';

const PORT = Number(process.env.PORT ?? 4008);
// Loopback unless told otherwise: a container publishes a port only from an address it listens on.
const HOST = process.env.HOST ?? '127.0.0.1';
const COOKIE = 'example_mysql_session';

/**
 * Where the database is.
 *
 * Asked for rather than assumed — which is the honest shape for this: a store that hard-codes a host works on
 * exactly one machine. The defaults point at the MySQL this repository already runs in docker, so the example
 * starts with no arguments, and every one of them is an environment variable away from somebody else's server.
 */
const store = await createMysqlStore({
  url: process.env.DATABASE_URL,
  host: process.env.MYSQL_HOST ?? '127.0.0.1',
  port: Number(process.env.MYSQL_PORT ?? 33006),
  user: process.env.MYSQL_USER ?? 'user',
  password: process.env.MYSQL_PASSWORD ?? 'password',
  // Its own database on a server that has others. Nothing here touches anything outside it.
  database: process.env.MYSQL_DATABASE ?? 'plitzi_example',
  // Required, and the reason is the line above: `account`, `role` and `session` are names anything might already
  // have. A prefix you chose makes a collision mean a real collision.
  tablePrefix: process.env.MYSQL_TABLE_PREFIX ?? 'plitzi_',
  // Both are development conveniences and both say so: the point of an example is that it runs, and neither
  // creating a database nor altering tables is something a production application should be able to do.
  ensureDatabase: true,
  autoMigrate: true,
  log: message => console.log(message),
  /**
   * The one thing the store cannot supply: where mail goes. A real deployment hands this to its provider — here it
   * prints, so the sign-in code and the verification link are readable without an SMTP account.
   *
   * Giving it is what turns `passwordless` and the reset flows on. `GET /auth/capabilities` reports the result, and
   * there is no second switch that could disagree with it.
   */
  mail: {
    send: message => {
      console.log(`[example] mail → ${message.to} (${message.template}):`, message.data);

      return Promise.resolve();
    }
  }
});

await seed(store);

/**
 * Who signs in: `store.users` is every adapter the server asks of a deployment's people, already written — accounts by
 * id, by username, by address, their sessions, their roles, the space memberships. Compare with the sibling example,
 * where the accounts are a file you maintain: that file is the price of bringing your own user table, and this is what
 * it costs not to have one. Below, how their credentials are made.
 */
/** The key pair a deployment keeps: its private key and its id, as `AUTH_SIGNING_KEY` (PEM) and `AUTH_KEY_ID`. */
const keysFromEnv = (): TokenKeys | undefined => {
  const privateKey = process.env.AUTH_SIGNING_KEY;
  const kid = process.env.AUTH_KEY_ID;
  if (!privateKey || !kid) {
    return undefined;
  }

  return {
    signing: { kid, privateKey },
    verifying: [{ kid, publicKey: createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }) }]
  };
};

const auth: AuthSettings = {
  tokens: {
    // The deployment's key pair (`generateTokenKeys()` once, kept as a secret). Without one in the environment this
    // example makes a pair at start, so its sessions end when it restarts.
    keys: keysFromEnv() ?? generateTokenKeys(),
    issuer: `http://127.0.0.1:${PORT}`
  },
  // Signs the CSRF token: 32 characters or more, from `openssl rand -base64 48`.
  secret: process.env.AUTH_SECRET ?? 'example-secret-do-not-ship-it-is-public',
  cookie: { name: COOKIE },
  policy: {
    /**
     * Support acting as a customer, and the switch that offers it at all: with no permission named there is no
     * `/auth/admin/impersonate`. The session it hands out carries `act` (RFC 8693) so every request made with it
     * can be told from one the account holder made, lives fifteen minutes, and cannot renew.
     */
    impersonationPermission: 'impersonate',
    // Every act worth recording, in one feed: an audit trail, a webhook and an alert are the same thing.
    onEvent: event => console.log(`[example] ${event.type}`, { userId: event.userId, actorId: event.actorId })
  }
};

const server = createServer({
  port: PORT,
  devMode: process.env.NODE_ENV !== 'production',
  logger: consoleLogger,
  adapters: {
    ...createJsonAdapters({ offlineData: offlineData({ sessionHintCookie: `${COOKIE}_hint` }) }),
    users: store.users
  },
  auth
});

await server.listen(PORT, HOST);

// The pool outlives the process otherwise: node will not exit while a MySQL connection is open, so ^C hangs.
const shutdown = (): void => {
  void store.close().finally(() => process.exit(0));
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log(`[example] a space with your own users on http://127.0.0.1:${PORT}/`);
console.log('[example] sign in as ada / password, or grace / password');
