import { SkillsClient } from '@modelcontextprotocol/client/ext/skills';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { startMcpEndpoint } from './mcpEndpoint';
import { guideTopics } from '../helpers/guide';
import { SPACE_SKILLS } from '../skills';

import type { McpEndpoint } from './mcpEndpoint';

// The guide as skills, read by a real client of 2026-07-28 over HTTP: its own checks of digests, sizes and frontmatter
// are what Claude holds a skill to before it loads it.
describe('the guide as skills', () => {
  let endpoint: McpEndpoint;
  let skills: SkillsClient;

  beforeAll(async () => {
    endpoint = await startMcpEndpoint({ spaceId: 1, modern: true });
    skills = new SkillsClient(endpoint.client);
  });

  afterAll(async () => {
    await endpoint.close();
  });

  it('is offered to a client that speaks 2026-07-28, the tools and resources beside it', async () => {
    expect(endpoint.client.getProtocolEra()).toBe('modern');
    expect(endpoint.client.getServerCapabilities()?.extensions).toHaveProperty(['io.modelcontextprotocol/skills']);

    const { tools } = await endpoint.client.listTools();
    expect(tools.map(({ name }) => name)).toEqual(expect.arrayContaining(['plitzi_apply', 'plitzi_read']));

    const guide = await endpoint.client.readResource({ uri: 'plitzi://guide/styling' });
    expect(guide.contents[0]).toMatchObject({ text: guideTopics.styling });
  });

  it('lists each task’s skill, and each loads whole with every file it names', async () => {
    const { skills: listed } = await skills.list();

    expect(listed.map(({ uri }) => uri).sort()).toEqual(
      [...Object.keys(SPACE_SKILLS), 'render-widget'].map(name => `skill://${name}/SKILL.md`).sort()
    );
    for (const { uri } of listed) {
      const { skill } = await skills.get(uri);
      const main = await skills.read(skill);
      const body = main.text ?? '';
      const named = [...body.matchAll(/\]\((references\/[a-z-]+\.md)\)/gu)].map(([, file]) => file);

      expect(named.length, uri).toBeGreaterThan(1);
      expect(skill.resources, uri).toHaveLength(named.length + 1);
      for (const file of named) {
        expect(await skills.read(skill, file), file).toHaveProperty('text');
      }
    }
  });

  // The extension answers these reads itself: the log line is the only place that says which skills agents load.
  it('names the skill read in the access log, and no address a client made up', async () => {
    const { skill } = await skills.get('skill://style-space/SKILL.md');
    await skills.read(skill, 'references/motion.md');
    await endpoint.client.readResource({ uri: 'skill://x\n[MCP] forged.md' }).catch(() => undefined);

    await vi.waitFor(() => {
      expect(endpoint.operations).toContain('resources/read skill://style-space/references/motion.md');
      expect(endpoint.operations.at(-1)).toBe('resources/read');
    });
  });

  it('carries every topic of the guide, each in one skill', () => {
    const carried = Object.values(SPACE_SKILLS).flatMap(({ topics }) => topics as readonly string[]);

    expect([...carried].sort()).toEqual(Object.keys(guideTopics).sort());
  });

  it('offers a connection with no space the widget’s alone', async () => {
    const guest = await startMcpEndpoint({ modern: true });
    try {
      const { skills: listed } = await new SkillsClient(guest.client).list();

      expect(listed.map(({ uri }) => uri)).toEqual(['skill://render-widget/SKILL.md']);
    } finally {
      await guest.close();
    }
  });
});

describe('a client of 2026-07-28', () => {
  it('draws a widget, its data in the answer', async () => {
    const endpoint = await startMcpEndpoint({ modern: true });
    try {
      const result = await endpoint.client.callTool({
        name: 'plitzi_render',
        arguments: {
          operations: [
            {
              type: 'upsertElement',
              pageRef: 'render',
              element: { ref: 'title', type: 'heading', subType: 'h1', props: { content: 'Hello' } }
            }
          ]
        }
      });

      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toHaveProperty('offlineData');
    } finally {
      await endpoint.close();
    }
  });

  it('reads a refused call as its result, as a client of 2025 does', async () => {
    const endpoint = await startMcpEndpoint({ spaceId: 1, modern: true, refusal: 'No calls left today.' });
    try {
      expect(
        await endpoint.client.callTool({ name: 'plitzi_describe_operation', arguments: { op: 'upsertElement' } })
      ).toMatchObject({ isError: true, content: [{ type: 'text', text: 'No calls left today.' }] });
    } finally {
      await endpoint.close();
    }
  });

  // An open stream is a connection held for a server that is already gone.
  it('is held on no stream: no list changes are promised, and a subscription is refused', async () => {
    const endpoint = await startMcpEndpoint({ modern: true });
    try {
      expect(endpoint.client.getServerCapabilities()).toMatchObject({
        tools: { listChanged: false },
        resources: { listChanged: false }
      });

      const answer = await endpoint.request({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          'MCP-Protocol-Version': '2026-07-28',
          'Mcp-Method': 'subscriptions/listen'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'subscriptions/listen',
          params: {
            notifications: { toolsListChanged: true },
            _meta: {
              'io.modelcontextprotocol/protocolVersion': '2026-07-28',
              'io.modelcontextprotocol/clientInfo': { name: 'e2e', version: '1' },
              'io.modelcontextprotocol/clientCapabilities': {}
            }
          }
        })
      });

      expect(await answer.json()).toHaveProperty('error');
    } finally {
      await endpoint.close();
    }
  });
});
