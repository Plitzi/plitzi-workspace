import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it, vi } from 'vitest';

import { buildSpace, openBranchesOnly } from './helpers';
import { createMcpServer } from '../server';

import type { SSRAdapters } from '@plitzi/sdk-kernel/types';
import type { Schema } from '@plitzi/sdk-shared';
import type { OpenBranch, WorkingPlace } from '@plitzi/sdk-shared/branches';

/**
 * A branch named by a call is where that call works: read, written and checked there. Every answer said a branch's
 * write was saved while it landed on the draft — the server worked on the draft whatever the call named.
 */

const OPEN: OpenBranch[] = [
  { name: 'spring-campaign', environment: 'main', underReview: false },
  { name: 'held', environment: 'main', underReview: true }
];

const connect = async (branches: OpenBranch[] | null = OPEN) => {
  const saved = vi.fn<(place: WorkingPlace, schema: Schema) => void>();
  const read = vi.fn<(place: WorkingPlace) => void>();
  const adapters: Partial<SSRAdapters> = {
    authoring: {
      schema: {
        get: (_spaceId, place) => {
          read(place);

          return Promise.resolve(buildSpace().schema);
        },
        save: (_spaceId, place, schema) => {
          saved(place, schema);

          return Promise.resolve();
        }
      },
      style: { get: () => Promise.resolve(buildSpace().style), save: () => Promise.resolve() },
      ...(branches ? { branches: openBranchesOnly(branches) } : {})
    }
  };
  const server = await createMcpServer({
    adapters,
    getGrant: () => Promise.resolve({ spaceId: 9, scope: 'agent', userId: 4, canWrite: true })
  });
  const client = new Client({ name: 'test', version: '1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

  return { client, saved, read };
};

const relabel = (where: { environment?: string; branch?: string } = {}) => ({
  name: 'plitzi_apply',
  arguments: {
    ...where,
    operations: [{ type: 'upsertVariable', name: 'accent', variableType: 'text', value: 'teal' }]
  }
});

const answerOf = (result: Awaited<ReturnType<Client['callTool']>>): Record<string, unknown> => {
  const [first] = result.content as { type: string; text: string }[];

  return JSON.parse(first.text) as Record<string, unknown>;
};

describe('an agent naming a branch', () => {
  it('reads and saves that branch, and never the draft', async () => {
    const { client, saved, read } = await connect();

    const answer = answerOf(await client.callTool(relabel({ branch: 'spring-campaign' })));

    expect(answer).toMatchObject({ applied: true, persisted: true });
    expect(read).toHaveBeenCalledWith({ environment: 'main', branch: 'spring-campaign' });
    expect(read).not.toHaveBeenCalledWith({ environment: 'main' });
    expect(saved.mock.calls.map(([environment]) => environment)).toEqual([
      { environment: 'main', branch: 'spring-campaign' }
    ]);
  });

  it('works on the draft when it names none', async () => {
    const { client, saved } = await connect();

    await client.callTool(relabel());

    expect(saved.mock.calls.map(([environment]) => environment)).toEqual([{ environment: 'main' }]);
  });

  it('is refused a branch that is not open, naming the open ones, and nothing is read or saved', async () => {
    const { client, saved, read } = await connect();

    const answer = answerOf(await client.callTool(relabel({ branch: 'no-such-branch' })));

    expect(answer).toMatchObject({
      error: 'bad-value',
      validValues: ['spring-campaign', 'held']
    });
    expect(answer.message).toContain('no open branch "no-such-branch"');
    expect(read).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
  });

  it('is told a branch is named apart from the environment, when one is given as an environment', async () => {
    const { client, saved } = await connect();

    const answer = answerOf(await client.callTool(relabel({ environment: 'branch:spring-campaign' })));

    expect(answer).toMatchObject({ error: 'bad-value', validValues: ['main'] });
    expect(answer.message).toContain('{ environment: "main", branch: "spring-campaign" }');
    expect(saved).not.toHaveBeenCalled();
  });

  it('is refused a published environment: it is published from the draft, never edited', async () => {
    const { client, saved } = await connect();

    const answer = answerOf(await client.callTool(relabel({ environment: 'production' })));

    expect(answer).toMatchObject({ error: 'bad-value' });
    expect(answer.message).toContain('"production" is not one an agent edits');
    expect(saved).not.toHaveBeenCalled();
  });

  it('is refused a write on a branch its review holds, and may still try it as a dry run', async () => {
    const { client, saved } = await connect();

    const refused = answerOf(await client.callTool(relabel({ branch: 'held' })));
    const tried = answerOf(
      await client.callTool({
        ...relabel({ branch: 'held' }),
        arguments: { ...relabel({ branch: 'held' }).arguments, dryRun: true }
      })
    );

    expect(refused.message).toContain('under review');
    expect(tried).toMatchObject({ dryRun: true });
    expect(saved).not.toHaveBeenCalled();
  });

  it('is told the deployment keeps no branches when it has none to check against', async () => {
    const { client, saved } = await connect(null);

    const answer = answerOf(await client.callTool(relabel({ branch: 'spring-campaign' })));

    expect(answer.message).toContain('keeps no branches');
    expect(saved).not.toHaveBeenCalled();
  });

  it('reads a branch’s resource on that branch, and is told where one of elsewhere is of', async () => {
    const { client } = await connect();

    const onBranch = answerOf(
      await client.callTool({
        name: 'plitzi_read',
        arguments: { branch: 'spring-campaign', uris: ['plitzi://schema/main/branches/spring-campaign/pages'] }
      })
    );
    const onDraft = answerOf(
      await client.callTool({
        name: 'plitzi_read',
        arguments: { uris: ['plitzi://schema/main/branches/spring-campaign/pages'] }
      })
    );

    expect(onBranch).toMatchObject({ results: [{ uri: 'plitzi://schema/main/branches/spring-campaign/pages' }] });
    expect(JSON.stringify(onBranch)).not.toContain('"error"');
    expect(onDraft).toMatchObject({ results: [{ error: 'bad-value' }] });
    expect(JSON.stringify(onDraft)).toContain('branch: \\"spring-campaign\\"');
  });

  it('finds the open branches in the primer, where it was read and which server answered', async () => {
    const { client } = await connect();

    const primer = await client.readResource({ uri: 'plitzi://primer/main' });
    const [contents] = primer.contents as { text: string }[];
    const data = (JSON.parse(contents.text) as { data: Record<string, unknown> }).data;

    expect(data.server).toEqual({ name: 'plitzi-mcp', version: expect.stringMatching(/^\d+\.\d+\.\d+/) as unknown });
    expect(data.environment).toBe('main');
    expect(data.branches).toEqual([{ name: 'spring-campaign' }, { name: 'held', underReview: true }]);
  });
});
