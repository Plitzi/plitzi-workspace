import { afterEach, describe, expect, it } from 'vitest';

import { forgetSchemas, reportSchema, reportedSchemas } from './registry';
import { healthStage } from '../http/stages/health';

import type { BaseContext } from '../http/types';

afterEach(forgetSchemas);

/** `/health` as the stage answers it, read back as JSON. */
const health = async (): Promise<Record<string, unknown>> => {
  let body = '';
  const ctx = {
    config: {},
    req: { path: '/health' },
    res: {
      setHeader: () => undefined,
      setStatus: () => undefined,
      send: (sent: string) => {
        body = sent;
      }
    }
  } as unknown as BaseContext; // only what the stage reads of a request and a response

  await healthStage(ctx);

  return JSON.parse(body) as Record<string, unknown>;
};

describe('the schemas a process keeps', () => {
  it('are one entry each, the lowest version of every store that keeps it, migrating only where all of them do', () => {
    reportSchema({ component: 'sdk-server-auth', version: 8, latest: 8, migrates: true, where: 'space_1_' });
    reportSchema({ component: 'sdk-server-auth', version: 7, latest: 8, migrates: false, where: 'space_2_' });
    reportSchema({ component: 'sdk-actions-jobs', version: 2, latest: 2, migrates: true });
    // Said again by the same store: still one store.
    reportSchema({ component: 'sdk-actions-jobs', version: 2, latest: 2, migrates: true });

    expect(reportedSchemas()).toEqual([
      { component: 'sdk-actions-jobs', version: 2, latest: 2, migrates: true, stores: 1 },
      { component: 'sdk-server-auth', version: 7, latest: 8, migrates: false, stores: 2 }
    ]);
  });

  it('are answered at /health — what an upgrade reads — and absent where no store keeps one', async () => {
    expect(await health()).not.toHaveProperty('schemas');

    reportSchema({ component: 'sdk-server-auth', version: 8, latest: 8, migrates: true });

    expect(await health()).toMatchObject({
      schemas: [{ component: 'sdk-server-auth', version: 8, latest: 8, migrates: true, stores: 1 }]
    });
  });
});
