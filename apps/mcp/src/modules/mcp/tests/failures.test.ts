import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { describe, expect, it, vi } from 'vitest';

import { buildSpace } from './helpers';
import { createMcpServer } from '../server';

import type { AuthoringAdapter, ServerLogEvent } from '@plitzi/sdk-kernel/types';

/**
 * What a call answers when something throws: the words of whoever refused, a store away as passing, and a defect by the
 * reference its log line carries. The words of the code went to the agent as they were — a path, a statement.
 */

const connect = async (thrown?: Error, held: Pick<AuthoringAdapter, 'connectors' | 'components'> = {}) => {
  const logger = vi.fn<(event: ServerLogEvent) => void>();
  const server = await createMcpServer({
    adapters: {
      authoring: {
        schema: {
          get: () => (thrown ? Promise.reject(thrown) : Promise.resolve(buildSpace().schema)),
          save: () => Promise.resolve()
        },
        style: { get: () => Promise.resolve(buildSpace().style), save: () => Promise.resolve() },
        ...held
      }
    },
    getGrant: () => Promise.resolve({ spaceId: 9, scope: 'agent', userId: 4, canWrite: true }),
    logger
  });
  const client = new Client({ name: 'test', version: '1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  const call = async (name: string, args: Record<string, unknown>) => {
    const { content, isError } = await client.callTool({ name, arguments: args });
    const [first] = content as { text: string }[];

    return { isError, said: JSON.parse(first.text) as Record<string, string> };
  };

  return { client, call, logger };
};

describe('a call that throws', () => {
  it('names a defect by a reference, whose words are in the log alone', async () => {
    const { call, client, logger } = await connect(new TypeError('secret of the code'));

    const { isError, said } = await call('plitzi_search', { query: 'home' });

    expect(isError).toBe(true);
    expect(said.error).toBe('INTERNAL_SERVER_ERROR');
    expect(said.message).toContain(said.reference);
    expect(JSON.stringify(said)).not.toContain('secret');
    expect(JSON.stringify(logger.mock.calls)).toMatch(
      new RegExp(`secret of the code \\(reference ${said.reference}\\)`)
    );
    await expect(client.readResource({ uri: 'plitzi://primer/main' })).rejects.toThrow(/say this reference/);
  });

  it('says a store away as passing', async () => {
    const { call } = await connect(Object.assign(new Error('connect 10.0.0.1:27017'), { code: 'ECONNREFUSED' }));

    const { said } = await call('plitzi_search', { query: 'home' });

    expect(said.error).toBe('UNAVAILABLE');
    expect(said.message).not.toContain('10.0.0.1');
  });

  // Listed with its operations' types alone, so the protocol lets one through without its fields.
  it('says which field an operation of plitzi_render lacks', async () => {
    const { call } = await connect();

    const { said } = await call('plitzi_render', { operations: [{ type: 'upsertFont' }] });

    expect(said.error).toBe('bad-value');
    expect(said.message).toContain('operations[0]');
  });

  // Read as none, an agent wrote the connectors again over the ones that were there.
  it('never says a space holds nothing because it could not be read', async () => {
    const away = Object.assign(new Error('gone'), { code: 'ECONNREFUSED' });
    const unread = await connect(undefined, {
      connectors: { list: () => Promise.reject(away), save: () => Promise.resolve(), delete: () => Promise.resolve() }
    });

    expect((await unread.call('plitzi_search', { query: 'home' })).said.error).toBe('UNAVAILABLE');

    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const undescribed = await connect(undefined, { components: () => Promise.reject(away) });

    expect((await undescribed.call('plitzi_search', { query: 'home' })).isError).toBeFalsy();
    expect(String(said.mock.calls.at(0)?.at(0))).toContain('the components of space 9 could not be read');
    said.mockRestore();
  });

  it('takes a refused token as no space, and one nobody could look up as a failure', async () => {
    const served = (thrown: Error) => createMcpServer({ adapters: {}, getGrant: () => Promise.reject(thrown) });

    await expect(served(Object.assign(new Error('no'), { status: 401 }))).resolves.toBeDefined();
    await expect(served(Object.assign(new Error('gone'), { code: 'ECONNREFUSED' }))).rejects.toThrow('gone');
  });
});
