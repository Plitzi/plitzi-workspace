import { describe, expect, it, vi } from 'vitest';

import { createSpaceAccountsStage, withSpaceAccounts } from './spaceAccounts';

import type { SpaceAccountsConfig } from './spaceAccounts';
import type { SSRContext } from '../http/pageContext';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { SSRUser } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-kernel/deployment', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-kernel/deployment')>()),
  knowHostDeployment: () => Promise.resolve()
}));

/** A space whose people are kept where nothing answers: its auth cannot be made. */
const unreachable: SpaceAccountsConfig = {
  authOf: () => Promise.reject(new Error('pool timeout: failed to retrieve a connection from pool'))
};

const requestTo = (path: string) =>
  ({ path, ctx: { spaceDeployment: { spaceId: 36, environment: 'main', revision: 0 } } }) as unknown as SSRRequest; // What the stages read of a request.

// Every page of a space that signs its own people in failed — for every visitor, signed in or not — while the store
// its people are kept in did not answer: a page server started during a MySQL outage served none of Turnero.
describe('a space whose people cannot be reached', () => {
  it('draws its pages for nobody signed in — never as the deployment’s people, a realm apart', async () => {
    const platformPerson: SSRUser = {
      token: 'platform-session',
      id: 1,
      username: 'ada',
      email: 'ada@example.com',
      verified: true,
      permissions: [],
      roles: []
    };
    const deployment = vi.fn<(req: SSRRequest) => Promise<SSRUser | undefined>>(() => Promise.resolve(platformPerson));
    const adapters = withSpaceAccounts({ getUser: deployment }, unreachable);

    expect(await adapters.getUser(requestTo('/lola'))).toBeUndefined();
    expect(deployment).not.toHaveBeenCalled();
  });

  it('answers its sign-in flows that its accounts are not answering, and lets its pages through', async () => {
    const stage = createSpaceAccountsStage(unreachable, '/auth');
    const answered: { status?: number; body?: string } = {};
    const res = {
      setStatus: (status: number) => {
        answered.status = status;
      },
      setHeader: vi.fn(),
      send: (body: string) => {
        answered.body = body;
      }
    };
    const context = (path: string) => ({ req: requestTo(path), res }) as unknown as SSRContext; // What the stage reads.

    expect(await stage(context('/auth/login'))).toBe(true);
    expect(answered.status).toBe(503);
    expect(JSON.parse(answered.body ?? '{}')).toMatchObject({ reason: 'accounts_unavailable' });

    expect(await stage(context('/lola'))).toBe(false);
  });
});
