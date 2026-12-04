import { createServer as createHttpServer } from 'node:http';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createPlatform } from './platform';
import { actions, schema } from './tests/counterSpace';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { SpaceAdapter, SpaceCredential } from '@plitzi/sdk-kernel/types';
import type { ActionEntry, OfflineDataRaw, SpaceRevision } from '@plitzi/sdk-shared';
import type { FunctionsDefinition } from '@plitzi/sdk-shared/functions';

/**
 * A deployment's information, given once per subject: everything of the space a request and a run read is
 * `adapters.space`, what is recorded of the traffic `adapters.metering`. Over real HTTP, through `createPlatform`: each
 * member reaches what reads it, and what used to be said elsewhere is refused at start, naming where it goes now.
 */

const PORT = await unusedPort();
const ECHO_PORT = await unusedPort();
const BASE = `http://127.0.0.1:${String(PORT)}`;
const ECHO = `http://127.0.0.1:${String(ECHO_PORT)}`;

const offlineData: OfflineDataRaw = { schema, style: EMPTY_STYLE_SCHEMA };

/** A call whose answer is a flag the space declares, as of the revision it runs. */
const flagged: ActionEntry = {
  id: 'flagged',
  document: {
    name: 'flagged',
    nodes: {
      start: {
        id: 'start',
        title: 'start',
        type: 'trigger',
        action: 'call',
        params: { access: 'public' },
        preview: {},
        elementId: null,
        beforeNode: '',
        afterNode: 'out',
        flowId: 'flow',
        enabled: true
      },
      out: {
        id: 'out',
        title: 'out',
        type: 'task',
        action: 'flow.output',
        params: { values: '{"beta": {{ flags.beta }}}' },
        preview: {},
        elementId: null,
        beforeNode: 'start',
        afterNode: '',
        flowId: 'flow',
        enabled: true
      }
    }
  }
};

const CREDENTIALS: Record<string, SpaceCredential> = {
  api: { kind: 'custom', values: { token: 't-1' } },
  deploys: { kind: 'github', values: { token: 'ghp_1' } }
};

/** The space's code: what it reads of the space's data, and a request that names one of its credentials. */
const probe: FunctionsDefinition = {
  allow: { hosts: ['127.0.0.1'] },
  routes: {
    'GET /menu': async (_request, ctx) => Response.json(await ctx.data('menu.json')),
    'GET /call': async (request, ctx) => {
      const credential = new URL(request.url).searchParams.get('credential') ?? '';
      const answer = await ctx.fetch(`${ECHO}/`, {
        credential: { name: credential, headers: { authorization: 'Bearer {{ token }}' } }
      });

      return new Response(await answer.text());
    }
  }
};

const meter = vi.fn(() => Promise.resolve(undefined));
/** What the space's document is at: a test moves it to say the document changed. */
let documentVersion = 'v1';
const echoed: string[] = [];

let documentReads: ReturnType<typeof vi.fn<NonNullable<SpaceAdapter['document']>>>;
let echo: ReturnType<typeof createHttpServer>;
let server: SSRServer;

beforeAll(async () => {
  echo = createHttpServer((req, res) => {
    echoed.push(req.headers.authorization ?? '');
    res.end(req.headers.authorization ?? '');
  });
  await new Promise<void>(resolve => echo.listen(ECHO_PORT, '127.0.0.1', resolve));

  const json = createJsonAdapters({ offlineData });
  documentReads = vi.fn(json.space.document);
  server = createPlatform({
    port: PORT,
    outbound: { privateOrigins: [ECHO] },
    adapters: {
      ...json,
      space: {
        ...json.space,
        document: documentReads,
        version: () => Promise.resolve(documentVersion),
        action: (_spaceId, actionId) => Promise.resolve([...actions, flagged].find(entry => entry.id === actionId)),
        credential: (_spaceId, identifier) => Promise.resolve(CREDENTIALS[identifier]),
        data: () => Promise.resolve({ 'menu.json': '{"dish":"soup"}' }),
        flags: () => Promise.resolve({ beta: { value: true, rules: [] } })
      },
      metering: { meter }
    },
    action: { jobs: false },
    functions: { native: [probe] }
  });
  await server.listen(PORT, '127.0.0.1');
  await vi.waitFor(async () => {
    expect((await fetch(`${BASE}/`)).status).toBe(200);
  });
});

afterAll(async () => {
  await server.close();
  await new Promise<void>(resolve => echo.close(() => resolve()));
});

const call = (actionId: string) =>
  fetch(`${BASE}/_action`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ actionId, input: {} })
  });

describe('the space, given once as adapters.space', () => {
  it('runs its actions (action) and reads its flags as of the run (flags)', async () => {
    expect((await call('bump')).status).toBe(200);
    expect(await (await call('flagged')).json()).toMatchObject({ output: { beta: true } });
  });

  it('serves its page (resolve, document), and meters it (metering.meter)', async () => {
    meter.mockClear();
    const page = await fetch(`${BASE}/`);

    expect(page.status).toBe(200);
    expect(meter).toHaveBeenCalledWith(expect.objectContaining({ kind: 'page_view', spaceId: 1 }));
  });

  it('reads its document once while its version holds, and again once it moves (version)', async () => {
    await fetch(`${BASE}/`);
    documentReads.mockClear();

    expect((await fetch(`${BASE}/`)).status).toBe(200);
    expect((await call('bump')).status).toBe(200);
    expect(documentReads).not.toHaveBeenCalled();

    documentVersion = 'v2';
    expect((await fetch(`${BASE}/`)).status).toBe(200);
    expect(documentReads).toHaveBeenCalledTimes(1);
  });

  it('answers its code its data (data)', async () => {
    expect(await (await fetch(`${BASE}/fn/menu`)).json()).toEqual({ dish: 'soup' });
  });

  it('writes a credential of a kind a run reads into its request, and refuses one of another kind (credential)', async () => {
    echoed.length = 0;

    expect(await (await fetch(`${BASE}/fn/call?credential=api`)).text()).toBe('Bearer t-1');
    expect((await fetch(`${BASE}/fn/call?credential=deploys`)).status).toBe(500);
    expect(echoed).toEqual(['Bearer t-1']);
  });
});

describe('what used to be said elsewhere', () => {
  const json = createJsonAdapters({ offlineData });

  it('is refused at start: a space adapter beside the space', () => {
    const loose = { ...json, getSpaceDeployment: json.space.resolve };

    expect(() => createPlatform({ port: PORT + 1, adapters: loose })).toThrow(
      "createServer's adapters do not take getSpaceDeployment: getSpaceDeployment is adapters.space.resolve."
    );
  });

  it('is refused at start: the actions’ lookups and the connectors’, now the space’s', () => {
    const lookups = { getAction: () => Promise.resolve(undefined) };

    expect(() => createPlatform({ port: PORT + 1, adapters: json, action: { lookups } } as never)).toThrow(
      'action.lookups is adapters.space: action, actions, scheduled, credential, connector, functions, pluginFunctions, data, flags'
    );
    expect(() =>
      createPlatform({ port: PORT + 1, adapters: json, connectors: { getConnector: lookups.getAction } } as never)
    ).toThrow('connectors is adapters.space: connector, credential');
  });
});

describe('a domain that follows its environment', () => {
  const asked: SpaceRevision[] = [];
  let followed: SSRServer;
  let followedPort: number;

  beforeAll(async () => {
    followedPort = await unusedPort();
    const json = createJsonAdapters({ offlineData });
    followed = createPlatform({
      adapters: {
        ...json,
        space: {
          ...json.space,
          resolve: () => Promise.resolve({ spaceId: 1, environment: 'production', revision: 0 }),
          latestRevision: () => Promise.resolve(3),
          // The list alone: one action is found in it.
          actions: (_spaceId, at) => {
            asked.push(at);

            return Promise.resolve(actions);
          }
        }
      },
      action: { jobs: false }
    });
    await followed.listen(followedPort, '127.0.0.1');
  });

  afterAll(async () => {
    await followed.close();
  });

  it('runs the action of its latest revision (latestRevision), found in the list (actions)', async () => {
    const answer = await fetch(`http://127.0.0.1:${String(followedPort)}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actionId: 'bump', input: {} })
    });

    expect(answer.status).toBe(200);
    expect(asked).toContainEqual({ environment: 'production', revision: 3 });
    expect(asked).not.toContainEqual({ environment: 'production', revision: 0 });
  });
});
