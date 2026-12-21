import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { GLOBAL_SOURCES } from '@plitzi/sdk-authoring';

import { emptySpace } from '../helpers';
import { guideContents, guideQuickstart, guideText, guideTopics, serverInstructions } from '../helpers/guide';
import { CLIENT_TEXT_LIMIT, widgetsOnlyInstructions } from '../helpers/guide/instructions';
import { readResource, registerResources } from '../resources';
import { registerRenderResources } from '../resources/renderGuide';
import { tools } from '../tools';
import { operation } from '../tools/operations';

import type { McpLog } from '../helpers/log';
import type { McpServer } from '@modelcontextprotocol/server';

/** The guide is the agent's manual, and nothing but this file ties it to the server it describes. It drifted every way
 *  there is: operations nobody explained, resources nobody could find, globals that no longer exist. */

const ENV = { environment: 'main' } as const;

/** Every URI the server registers, written the way the guide writes them (`{env}` for the environment). */
const registeredUris = (): string[] => {
  const uris: string[] = [];
  // Only `registerResource` is called while registering; the rest of the server is never reached.
  const server = {
    registerResource: (_name: string, uri: string | { uriTemplate: { toString: () => string } }) => {
      uris.push(typeof uri === 'string' ? uri : uri.uriTemplate.toString());
    }
  } as unknown as McpServer;
  // Registering logs nothing; a read would, and none happens here.
  const log = {} as McpLog;

  // With the history adapter, so its resources are registered — and held to the guide — like every other.
  registerResources(server, vi.fn(), ENV, log, true, vi.fn());
  registerRenderResources(server, log);

  return uris.map(uri => uri.replaceAll(`/${ENV.environment}`, '/{env}'));
};

describe('plitzi://guide', () => {
  it('explains every operation plitzi_apply accepts', () => {
    const types = operation.options.map(option => option.shape.type.value);
    const missing = types.filter(type => !guideText.includes(`\`${type}`));

    expect(missing).toEqual([]);
  });

  // A per-item template counts as named when its listing is: the guide writes `/{ref} for one` beside the list.
  it('names every resource the server registers', () => {
    const uris = registeredUris();
    const missing = uris.filter(uri => !guideText.includes(uri.replace(/\/\{[a-zA-Z]+\}$/u, '')));

    expect(uris.length).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });

  it('lists the global sources the linter accepts, and no others', () => {
    for (const source of GLOBAL_SOURCES) {
      expect(guideText).toContain(`\`${source}\``);
    }

    expect(guideText).not.toMatch(/`collection`/u);
  });

  // The whole was 118 KB in one read: an agent that needed how to write a binding paid for tenants and reviews.
  it('is read by topic: each named in the contents, and none long enough to cost what the whole did', () => {
    for (const [topic, text] of Object.entries(guideTopics)) {
      expect(guideContents).toContain(`plitzi://guide/${topic}`);
      expect(readResource(emptySpace(), ENV, `plitzi://guide/${topic}`)?.data).toBe(text);
    }

    expect(guideContents.length).toBeLessThan(6_000);
  });

  it('sends nobody to a topic there is not', () => {
    const texts = [guideText, guideQuickstart, serverInstructions, JSON.stringify(z.toJSONSchema(operation))];
    const named = texts.flatMap(text => [...text.matchAll(/plitzi:\/\/guide\/([a-z-]+)/gu)].map(([, topic]) => topic));

    expect(named.length).toBeGreaterThan(10);
    expect([...new Set(named)].filter(topic => !(topic in guideTopics))).toEqual([]);
  });

  // Past the limit a client drops the rest in silence: what the end of the instructions said, no agent ever read.
  it('says nothing on connecting that a client cuts off', () => {
    const cut = [
      ...tools.map(({ name, description }) => ({ name, length: description.length })),
      { name: 'instructions', length: serverInstructions.length },
      { name: 'instructions without a space', length: widgetsOnlyInstructions.length }
    ].filter(({ length }) => length > CLIENT_TEXT_LIMIT);

    expect(cut).toEqual([]);
  });
});
