import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { hashPassword } from '@plitzi/sdk-kernel/identity';
import { createMysqlStore } from '@plitzi/sdk-kernel/mysql';
import { createSealingKey, personalSealing } from '@plitzi/sdk-kernel/sealing';
import { dropTablesOfThisRun, runName, TEST_KEYS } from '@plitzi/sdk-kernel/testing';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createAuth } from './auth/createAuth';
import { TEST_SECRET } from './auth/tests/keys';
import { createServer } from './createServer';
import { createJsonAdapters } from '../adapters/jsonAdapters';
import { withSpace } from './tests/withSpace';
import { createSpaceAdapters } from '../adapters/space';

import type { SSRServer } from '../types';
import type { AuthSettings } from './auth/createAuth';
import type { UsersAdapter } from './auth/users';
import type { MysqlStore } from '@plitzi/sdk-kernel/mysql';

/**
 * A space that signs its own people in: on its host, its own accounts sign in and the platform's are
 * nobody — and a credential of one realm is refused by the other. Against a real MySQL, with the space's accounts
 * sealed as the platform keeps them; skipped, saying so, where there is none.
 */

const CONFIG = {
  host: process.env.MYSQL_HOST ?? '127.0.0.1',
  port: Number(process.env.MYSQL_PORT ?? 33006),
  user: process.env.MYSQL_USER ?? 'user',
  password: process.env.MYSQL_PASSWORD ?? 'password',
  database: process.env.MYSQL_TEST_DATABASE ?? 'plitzi_example'
};
const BASE = 'itest_space_accounts';
const PASSWORD = 'a long enough password';

const storeOf = async (prefix: string, sealed: boolean): Promise<MysqlStore | undefined> => {
  try {
    return await createMysqlStore({
      ...CONFIG,
      tablePrefix: `${runName(BASE)}_${prefix}_`,
      ensureDatabase: true,
      // Confirming an address is offered with something that mails: here, nothing is sent.
      mail: { send: () => Promise.resolve() },
      ...(sealed ? { sealing: personalSealing(createSealingKey()) } : {})
    });
  } catch {
    return undefined;
  }
};

const platformStore = await storeOf('platform', false);
const spaceStore = platformStore ? await storeOf('space', true) : undefined;
if (!spaceStore) {
  console.log('[itest] no MySQL to sign anybody in against: the space accounts test is skipped');
}

const PORT = await unusedPort();
const BASE_URL = `http://127.0.0.1:${PORT}`;
let server: SSRServer | undefined;

const login = (username: string) =>
  fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: PASSWORD })
  });

describe.skipIf(!spaceStore)('a space that signs its own people in', { timeout: 60_000 }, () => {
  let platformToken = '';

  beforeAll(async () => {
    if (!platformStore || !spaceStore) {
      return;
    }

    const passwordHash = await hashPassword(PASSWORD);
    const ada = await platformStore.users.accounts.signup?.createAccount?.({
      username: 'ada',
      email: 'ada@example.com',
      passwordHash
    });
    const bob = await spaceStore.users.accounts.signup?.createAccount?.({
      username: 'bob',
      email: 'bob@example.com',
      passwordHash
    });
    await platformStore.users.accounts.verification?.setVerified(ada?.id ?? 0, true);
    await spaceStore.users.accounts.verification?.setVerified(bob?.id ?? 0, true);

    const settings: AuthSettings = {
      tokens: { keys: TEST_KEYS, issuer: 'https://platform.test' },
      secret: TEST_SECRET,
      csrf: false
    };
    const platform = createAuth({ users: platformStore.users, ...settings });
    // The space's people, and what the deployment keeps of who holds what — a tenant's owner, say — beyond their store.
    const spaceUsers: UsersAdapter = {
      ...spaceStore.users,
      access: user => Promise.resolve({ ...user, roles: ['owner'], permissions: ['tenantManage'] })
    };
    const signedIn = await platform.api.login({ username: 'ada', password: PASSWORD }, { headers: {} } as never);
    const issued = (signedIn.body as { access_token?: unknown }).access_token;
    platformToken = typeof issued === 'string' ? issued : '';

    const spaces = createSpaceAdapters({ resolvers: [() => Promise.resolve({ spaceId: 7 })] });
    server = createServer({
      port: PORT,
      adapters: {
        ...withSpace(createJsonAdapters({ offlineData: { schema: EMPTY_SCHEMA.schema, style: EMPTY_STYLE_SCHEMA } }), {
          resolve: spaces.resolve
        }),
        users: {
          ...platformStore.users,
          spaces: { usersOf: spaceId => Promise.resolve(spaceId === 7 ? spaceUsers : undefined) }
        }
      },
      auth: settings
    });
    await server.listen(PORT, '127.0.0.1');
    // The schema holds no page: the server is up once its sign-in answers.
    await vi.waitFor(async () => {
      expect((await fetch(`${BASE_URL}/auth/session`)).status).toBe(401);
    });
  });

  afterAll(async () => {
    await server?.close();
    if (platformStore) {
      await dropTablesOfThisRun(platformStore.pool, BASE);
      await platformStore.close();
    }

    await spaceStore?.close();
  });

  it("signs in the space's own people, and says who they are", async () => {
    const answer = await login('bob');
    expect(answer.status).toBe(200);
    const token = String(((await answer.json()) as { access_token?: unknown }).access_token);

    const session = await fetch(`${BASE_URL}/auth/session`, { headers: { authorization: `Bearer ${token}` } });
    expect(session.status).toBe(200);
    expect(JSON.stringify(await session.json())).toContain('bob@example.com');
  });

  it('tells a person what they hold here, as the page they are on was drawn with', async () => {
    // Told from the account alone, an owner signed in on their tenant's page held nothing there, and it hid itself.
    const answer = await login('bob');
    const granted = (await answer.json()) as { access_token?: unknown; details?: { permissions?: unknown } };
    expect(granted.details?.permissions).toEqual(['tenantManage']);

    const session = await fetch(`${BASE_URL}/auth/session`, {
      headers: { authorization: `Bearer ${String(granted.access_token)}` }
    });
    const told = (await session.json()) as { details?: { roles?: unknown; permissions?: unknown } };
    expect(told.details).toMatchObject({ roles: ['owner'], permissions: ['tenantManage'] });
  });

  it("is nobody's for an account of the platform", async () => {
    expect((await login('ada')).status).toBe(401);
  });

  it("refuses the platform's credential: a session of one realm is nothing in the other", async () => {
    expect(platformToken).not.toBe('');
    const session = await fetch(`${BASE_URL}/auth/session`, { headers: { authorization: `Bearer ${platformToken}` } });

    expect(session.status).toBe(401);
  });
});
