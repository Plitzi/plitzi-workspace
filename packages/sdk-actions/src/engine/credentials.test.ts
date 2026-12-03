import { describe, expect, it, vi } from 'vitest';

import { CREDENTIAL_KINDS, credentialReader } from './credentials';

import type { SpaceCredential } from '@plitzi/sdk-kernel/types';

/**
 * A space's credentials as each use reads them: the deployment answers what a credential is (`space.credential`,
 * `{ kind, values }`) and the platform decides what each use may read — never the deployment, which once had to give
 * the same lookup twice with a filter of its own each time.
 */

const KEPT: Record<string, SpaceCredential> = {
  api: { kind: 'custom', values: { token: 't-1' } },
  mail: { kind: 'smtp', values: { host: 'smtp.example.com', user: 'u', password: 'p' } },
  billing: { kind: 'stripe', values: { secretKey: 'sk_test_1' } },
  deploys: { kind: 'github', values: { token: 'ghp_1' } }
};

const find = vi.fn((_spaceId: number, identifier: string) => Promise.resolve(KEPT[identifier]));

describe('the credentials each use may read', () => {
  it('lets a connector read a custom credential, and nothing else', async () => {
    const read = credentialReader(find, 'connector');

    expect(await read?.(1, 'api')).toEqual({ token: 't-1' });
    await expect(read?.(1, 'billing')).rejects.toThrow(
      'Credential "billing" is a stripe credential: a connector reads only custom ones'
    );
    await expect(read?.(1, 'mail')).rejects.toThrow('a connector reads only custom ones');
  });

  it('lets an action read the kinds its tasks use, and never another', async () => {
    const read = credentialReader(find, 'action');

    expect(await read?.(1, 'api')).toEqual({ token: 't-1' });
    expect(await read?.(1, 'mail')).toMatchObject({ host: 'smtp.example.com' });
    expect(await read?.(1, 'billing')).toEqual({ secretKey: 'sk_test_1' });
    await expect(read?.(1, 'deploys')).rejects.toThrow(
      `Credential "deploys" is a github credential: an action reads only ${CREDENTIAL_KINDS.action.join(', ')} ones`
    );
  });

  it('answers nobody for a credential the space has not got', async () => {
    expect(await credentialReader(find, 'action')?.(1, 'missing')).toBeUndefined();
  });

  it('refuses what is not a credential, saying the shape it expected', async () => {
    // A deployment's answer the types did not see: what the reader is for.
    const loose = credentialReader(() => Promise.resolve({ token: 'flat' }) as never, 'action');

    await expect(loose?.(1, 'api')).rejects.toThrow(
      'space.credential answered credential "api" in no shape it reads: { kind, values } — values are text by name'
    );
  });

  it('is no reader at all where the deployment keeps no credentials', () => {
    expect(credentialReader(undefined, 'connector')).toBeUndefined();
  });
});
