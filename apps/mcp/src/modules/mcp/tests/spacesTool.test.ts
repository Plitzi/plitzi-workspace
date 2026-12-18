import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { emptySpace } from '../helpers';
import { serverInstructions, widgetsOnlyInstructions } from '../helpers/guide/instructions';
import { createMcpServer } from '../server';

import type { AgentSpace, SSRAdapters, SSRGrant } from '@plitzi/sdk-kernel/types';

/**
 * A connection is one space, chosen when the person connected it: asked to work on another, the agent cannot move it,
 * and must still know which one it is on, which others the person has, and what to tell them to do.
 */

const MEMBER: SSRGrant = { spaceId: 7, scope: 'agent', userId: 3, client: 'Claude', canWrite: true };

const SPACES: AgentSpace[] = [
  { name: 'Illo Recap 2026', address: 'https://illo-recap-2026.plitzi.app', current: true },
  { name: 'Café Lumen', address: 'https://cafe-lumen.plitzi.app', current: false }
];

const adaptersWith = (spaces?: (grant: SSRGrant) => Promise<AgentSpace[]>): Partial<SSRAdapters> => ({
  authoring: {
    schema: { get: () => Promise.resolve(emptySpace().schema) },
    style: { get: () => Promise.resolve(emptySpace().style) },
    ...(spaces ? { spaces } : {})
  }
});

const connect = async (grant: SSRGrant | undefined, adapters: Partial<SSRAdapters>) => {
  const server = await createMcpServer({ adapters, getGrant: () => Promise.resolve(grant) });
  const client = new Client({ name: 'test', version: '1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

  return client;
};

/** What the tool answered: its one text block, the JSON every tool's answer is. */
const answerOf = async (client: Client): Promise<Record<string, unknown>> => {
  const result = await client.callTool({ name: 'plitzi_spaces', arguments: {} });
  const content: unknown[] = Array.isArray(result.content) ? result.content : [];
  const [first] = content;
  const text = isRecord(first) && typeof first.text === 'string' ? first.text : '{}';
  const parsed: unknown = JSON.parse(text);

  return isRecord(parsed) ? parsed : {};
};

describe('plitzi_spaces', () => {
  it('names the space this connection is on and the person’s others, with the steps to move it', async () => {
    let asked: SSRGrant | undefined;
    const client = await connect(
      MEMBER,
      adaptersWith(grant => {
        asked = grant;

        return Promise.resolve(SPACES);
      })
    );

    const answer = await answerOf(client);

    expect(asked).toEqual(MEMBER);
    expect(answer.current).toEqual({ name: 'Illo Recap 2026', address: 'https://illo-recap-2026.plitzi.app' });
    expect(answer.others).toEqual([{ name: 'Café Lumen', address: 'https://cafe-lumen.plitzi.app' }]);
    expect(answer.toWorkOnAnother).toContain('Only the person can do this');
    expect(answer.toWorkOnAnother).toContain("in Claude's connector settings");
    expect(answer.toWorkOnAnother).toContain('disconnect Plitzi');
  });

  it('still says how to move it where the deployment lists no spaces', async () => {
    const answer = await answerOf(await connect(MEMBER, adaptersWith()));

    expect(answer).not.toHaveProperty('current');
    expect(answer.note).toMatch(/ask the person which one/);
    expect(answer.toWorkOnAnother).toContain('disconnect Plitzi');
  });

  it('is offered on a connection with no space, which it says, with the steps to connect one', async () => {
    const client = await connect(
      undefined,
      adaptersWith(() => Promise.resolve(SPACES))
    );
    const { tools } = await client.listTools();

    expect(tools.map(tool => tool.name)).toContain('plitzi_spaces');

    const answer = await answerOf(client);

    expect(answer.current).toBeNull();
    expect(answer.toWorkOnAnother).toContain('choose the space');
  });

  it('is what the instructions send an agent to, on either kind of connection', () => {
    expect(serverInstructions).toContain('plitzi_spaces');
    expect(widgetsOnlyInstructions).toContain('plitzi_spaces');
  });
});
