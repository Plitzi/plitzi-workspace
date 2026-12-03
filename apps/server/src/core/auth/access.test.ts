import { describe, expect, it, vi } from 'vitest';

import { withAccess } from './access';

import type { IdentityAnswers } from './access';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { SSRUser } from '@plitzi/sdk-shared';

const ada = { id: 1, username: 'ada', roles: [], permissions: [] } as unknown as SSRUser; // The fields read here.

describe('withAccess', () => {
  it('answers a signed-in person through the deployment’s access, and nobody as nobody', async () => {
    const access = vi.fn((user: SSRUser) => Promise.resolve({ ...user, permissions: ['tenantBrand'] }));
    const signedIn = withAccess<IdentityAnswers>({ getUser: () => Promise.resolve(ada) }, access); // Only getUser is read.
    const guest = withAccess<IdentityAnswers>({ getUser: () => Promise.resolve(undefined) }, access);
    const req = {} as SSRRequest;
    const res = {} as SSRResponseHelpers;

    expect((await signedIn.getUser?.(req, res))?.permissions).toEqual(['tenantBrand']);
    expect(await guest.getUser?.(req, res)).toBeUndefined();
    expect(access).toHaveBeenCalledTimes(1);
  });
});
