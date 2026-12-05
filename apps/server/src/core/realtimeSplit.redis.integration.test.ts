import { request as httpRequest } from 'node:http';

import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createWorker, engineOnWorker } from '@plitzi/sdk-actions/worker';
import { unusedPort } from '@plitzi/sdk-kernel/http';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { createServer } from './createServer';
import { announce, CHANNELS, schema } from './tests/counterSpace';
import { createJsonAdapters } from '../adapters/jsonAdapters';

import type { SSRServer } from '../types';
import type { HttpServer } from '@plitzi/sdk-kernel/http';
import type { RedisConnection } from '@plitzi/sdk-kernel/redis';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

/**
 * Pages on a page server, actions on a worker (`engineOnWorker` and `createWorker`), against a real Redis: the page
 * server serves the pages their channels, the worker publishes on them — and what an action run there says reaches a
 * page here. Skipped — not failed — on a machine with no Redis (`REDIS_TEST_URL`, default the port plitzi-sdk-server's
 * services publish). Every key is under this run's prefix, and removed.
 */
const URL = process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:63790';
const PREFIX = `sdk-server-test:split-${String(process.pid)}:`;

const connect = async (): Promise<Redis | undefined> => {
  const client = new Redis(URL, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 1_500 });

  return client.connect().then(
    () => client,
    () => undefined
  );
};

const pagesClient = await connect();
const workerClient = pagesClient ? await connect() : undefined;
const available = Boolean(pagesClient && workerClient);

const processOn = (client: Redis | undefined): RedisConnection => ({ client: () => client, prefix: PREFIX });

const offlineData = {
  schema: { ...schema, settings: { ...schema.settings, channels: CHANNELS } },
  style: EMPTY_STYLE_SCHEMA
} as unknown as OfflineDataRaw; // a space document with its channels declared: the one field this test adds
const space = {
  ...createJsonAdapters({ offlineData }).space,
  action: (_spaceId: number, actionId: string) => Promise.resolve(actionId === announce.id ? announce : undefined)
};

let pages: SSRServer | undefined;
let worker: HttpServer | undefined;
let pagesPort = 0;
let workerPort = 0;

beforeAll(async () => {
  if (!available) {
    return;
  }

  pagesPort = await unusedPort();
  workerPort = await unusedPort();
  const pagesRedis = processOn(pagesClient);
  pages = createServer({
    redis: pagesRedis,
    adapters: createJsonAdapters({ offlineData }),
    engine: engineOnWorker({ adapters: { space }, redis: pagesRedis })
  });
  worker = createWorker({
    httpVersion: 1,
    redis: processOn(workerClient),
    adapters: { space },
    action: { jobs: false }
  });
  await pages.listen(pagesPort, '127.0.0.1');
  await worker.listen(workerPort, '127.0.0.1');
});

afterAll(async () => {
  await pages?.close();
  await worker?.close();
  if (pagesClient) {
    const keys = await pagesClient.keys(`${PREFIX}*`);
    if (keys.length > 0) {
      await pagesClient.del(...keys);
    }
  }

  pagesClient?.disconnect();
  workerClient?.disconnect();
});

/** A page's stream of a topic on the page server: resolves with the first message of `type` it hears. */
const heard = (topic: string, type: string) =>
  new Promise<{ ready: Promise<void>; message: Promise<unknown>; close: () => void }>((resolve, reject) => {
    let onReady: () => void = () => undefined;
    let onMessage: (data: unknown) => void = () => undefined;
    const ready = new Promise<void>(found => {
      onReady = found;
    });
    const message = new Promise<unknown>(found => {
      onMessage = found;
    });
    const req = httpRequest(
      {
        host: '127.0.0.1',
        port: pagesPort,
        path: `/_realtime?topics=${topic}`,
        headers: { host: 'space.test', accept: 'text/event-stream' }
      },
      res => {
        if (res.statusCode !== 200) {
          reject(new Error(`the page server answered the stream ${String(res.statusCode)}`));

          return;
        }

        let buffer = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          buffer += chunk;
          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() ?? '';
          for (const block of blocks) {
            const event = /^event: (.*)$/m.exec(block)?.[1];
            const data = /^data: (.*)$/m.exec(block)?.[1];
            if (event === 'ready') {
              onReady();
            }

            const parsed: unknown = data === undefined ? undefined : JSON.parse(data);
            if (
              event === 'message' &&
              typeof parsed === 'object' &&
              parsed !== null &&
              'type' in parsed &&
              parsed.type === type
            ) {
              onMessage(parsed);
            }
          }
        });
        resolve({ ready, message, close: () => req.destroy() });
      }
    );
    req.on('error', reject);
    req.end();
  });

describe.skipIf(!available)('pages on a page server, their actions on a worker', () => {
  it('serves the channels on the page server, never the worker', async () => {
    const page = await heard('scores:1', 'score');
    await page.ready;
    page.close();

    expect((await fetch(`http://127.0.0.1:${String(workerPort)}/_realtime?topics=scores:1`)).status).toBe(404);
  });

  it('passes on what an action run on the worker says, through the Redis they share', async () => {
    const page = await heard('scores:1', 'score');
    await page.ready;
    const run = await fetch(`http://127.0.0.1:${String(workerPort)}/_action`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ actionId: announce.id, input: {} })
    });

    expect(run.status, await run.clone().text()).toBe(200);
    await expect(page.message).resolves.toMatchObject({ topic: 'scores:1', type: 'score', data: { points: 7 } });
    page.close();
  });
});
