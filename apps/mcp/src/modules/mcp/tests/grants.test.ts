import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it, vi } from 'vitest';

import { codeGrantErrorCode, emptySpace, noSpaceErrorCode, readOnlyGrantErrorCode } from '../helpers';
import { createMcpServer } from '../server';

import type { SSRAdapters, SSRGrant } from '@plitzi/sdk-kernel/types';

/**
 * Which grant reaches a space. A site's credential — the `render` token every published page embeds, a self-hosting
 * `host` key — names a space too, but the draft, its history, its functions' source and its private data are not a
 * site's to read: only a member's `agent` grant attaches the space.
 */

const reading = () => {
  const read = vi.fn();
  const adapters: Partial<SSRAdapters> = {
    authoring: {
      schema: {
        get: () => {
          read('schema');

          return Promise.resolve(emptySpace().schema);
        }
      },
      style: { get: () => Promise.resolve(emptySpace().style) },
      changes: () => {
        read('changes');

        return Promise.resolve({ changes: [], nextBefore: null });
      },
      data: {
        get: () => {
          read('data');

          return Promise.resolve({ available: true, version: 'v', files: { 'secret.json': '{"key":1}' } });
        }
      }
    }
  };

  return { read, adapters };
};

const connect = async (grant: SSRGrant, adapters: Partial<SSRAdapters>) => {
  const server = await createMcpServer({ adapters, getGrant: () => Promise.resolve(grant) });
  const client = new Client({ name: 'test', version: '1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

  return client;
};

const SITE_GRANTS: SSRGrant[] = [
  { spaceId: 9, scope: 'render', canWrite: false },
  { spaceId: 9, scope: 'host', canWrite: false }
];

describe('the grant a space is reached by', () => {
  it.each(SITE_GRANTS)('offers a $scope credential no tool that reads or writes the space', async grant => {
    const { adapters } = reading();
    const client = await connect(grant, adapters);

    const names = (await client.listTools()).tools.map(tool => tool.name);

    expect(names).toContain('plitzi_render');
    expect(names.filter(name => ['plitzi_apply', 'plitzi_search', 'plitzi_activity'].includes(name))).toEqual([]);
  });

  it.each(SITE_GRANTS)('reads nothing of the space for a $scope credential — its history, its data', async grant => {
    const { read, adapters } = reading();
    const client = await connect(grant, adapters);

    const answer = await client.callTool({
      name: 'plitzi_read',
      arguments: { uris: ['plitzi://changes/main', 'plitzi://data/main', 'plitzi://schema/main/pages'] }
    });

    expect(JSON.stringify(answer)).not.toContain('secret.json');
    expect(JSON.stringify(answer)).toContain(noSpaceErrorCode);
    await expect(client.readResource({ uri: 'plitzi://data/main' })).rejects.toThrow();
    expect(read).not.toHaveBeenCalled();
  });

  it('attaches the space to a member’s agent grant', async () => {
    const { read, adapters } = reading();
    const client = await connect({ spaceId: 9, scope: 'agent', userId: 4, canWrite: false }, adapters);

    const data = await client.readResource({ uri: 'plitzi://data/main' });

    expect(JSON.stringify(data)).toContain('secret.json');
    expect(read).toHaveBeenCalledWith('data');
  });

  // A role that views or edits only the content never had the right to change the design: the consumer says so, and
  // the agent hears that rather than that access was lost.
  it('refuses a write with the consumer’s reason, and keeps nothing', async () => {
    const saveSchema = vi.fn();
    const client = await connect(
      {
        spaceId: 9,
        scope: 'agent',
        userId: 4,
        canWrite: false,
        readOnlyReason: 'the member who authorized it can edit the content of this space, not its design'
      },
      {
        authoring: {
          ...reading().adapters.authoring,
          schema: { get: () => Promise.resolve(emptySpace().schema), save: saveSchema }
        }
      }
    );

    const answer = await client.callTool({
      name: 'plitzi_apply',
      arguments: { operations: [{ type: 'upsertPage', ref: 'home', slug: 'home' }] }
    });

    expect(JSON.stringify(answer)).toContain(readOnlyGrantErrorCode);
    expect(JSON.stringify(answer)).toContain('can edit the content of this space, not its design');
    expect(saveSchema).not.toHaveBeenCalled();
  });

  // A designer's agent changes the design and none of the code, and hears so before anything of the batch is kept.
  it.each([false, true])(
    'refuses a batch with code in it, whole (dryRun %s), and saves the design alone',
    async dryRun => {
      const save = vi.fn(() => Promise.resolve());
      const saveFunctions = vi.fn();
      const client = await connect(
        {
          spaceId: 9,
          scope: 'agent',
          userId: 4,
          canWrite: true,
          codeRefusal: 'the member who authorized it is "Can design" on this space'
        },
        {
          authoring: {
            ...reading().adapters.authoring,
            schema: { get: () => Promise.resolve(emptySpace().schema), save },
            functions: {
              get: () =>
                Promise.resolve({ available: true, version: 'v', files: {}, manifest: null, offer: null, sizes: [] }),
              save: saveFunctions
            }
          }
        }
      );
      const page = { type: 'upsertPage', ref: 'home', slug: 'home' };
      const code = { type: 'upsertFunctionFile', path: 'quote.ts', content: 'export const x = 1;' };

      const refused = await client.callTool({ name: 'plitzi_apply', arguments: { operations: [page, code], dryRun } });

      expect(JSON.stringify(refused)).toContain(codeGrantErrorCode);
      expect(JSON.stringify(refused)).toContain('Can design');
      expect(save).not.toHaveBeenCalled();
      expect(saveFunctions).not.toHaveBeenCalled();

      const kept = await client.callTool({ name: 'plitzi_apply', arguments: { operations: [page] } });

      expect(JSON.stringify(kept)).not.toContain(codeGrantErrorCode);
      expect(save).toHaveBeenCalledOnce();
    }
  );
});
