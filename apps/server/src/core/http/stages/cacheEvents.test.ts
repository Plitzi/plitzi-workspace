import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';

import { describe, expect, it, vi } from 'vitest';

import { CACHE_EVENTS_PATH, createCacheEventsStage } from './cacheEvents';

import type { CacheFilter, CacheManager } from '../../../types';
import type { BaseContext } from '@plitzi/sdk-kernel/http';

const SECRET = 'a-secret-the-backend-and-this-server-share-0123';

const signed = (body: string, secret = SECRET): string => createHmac('sha256', secret).update(body).digest('hex');

/** A cache that says what it was asked to drop, and drops two of anything. */
const cacheOf = () => {
  const asked: (CacheFilter | undefined)[] = [];
  const cache: CacheManager = {
    invalidate: filter => {
      asked.push(filter);

      return 2;
    },
    clear: vi.fn(),
    size: 10
  };

  return { asked, cache };
};

/** An event posted to the server, through the stage alone: what it answered and what it dropped. */
const post = async (
  body: unknown,
  {
    signature,
    method = 'POST',
    path = CACHE_EVENTS_PATH,
    read,
    cache = cacheOf().cache
  }: {
    signature?: string;
    method?: string;
    path?: string;
    read?: (body: unknown) => unknown;
    cache?: CacheManager | null;
  } = {}
) => {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const answer = { status: 200, body: undefined as unknown };
  const ctx = {
    raw: Readable.from([Buffer.from(text)]),
    req: {
      path,
      method,
      hostname: 'salons.example',
      headers: { 'x-plitzi-signature': signature ?? signed(text) },
      ctx: {}
    },
    res: {
      setStatus: (code: number) => (answer.status = code),
      setHeader: vi.fn(),
      send: (value: string) => (answer.body = JSON.parse(value) as unknown),
      end: vi.fn()
    }
    // Only what the stage reads is given: the rest of a page server's context is no part of what is checked.
  } as unknown as BaseContext;
  const stage = createCacheEventsStage({ secret: SECRET, ...(read ? { read } : {}) }, () => cache);
  const handled = await stage(ctx);

  return { handled, ...answer };
};

describe('what a backend tells the server of its data (`cache.events`)', () => {
  it('drops the pages of the tenant whose data changed, and answers what it dropped', async () => {
    const { asked, cache } = cacheOf();
    const answer = await post({ type: 'pages.changed', tenant: 'lola' }, { cache });

    expect(answer.status).toBe(200);
    expect(asked).toEqual([{ tenant: 'lola' }]);
    expect(answer.body).toEqual({
      results: [
        {
          type: 'pages.changed',
          tenant: 'lola',
          dropped: 2,
          message:
            '2 kept pages and answers of tenant lola dropped here — every other process and replica serving it drops its own'
        }
      ]
    });
  });

  it('takes several at once, each narrowed as it says, and drops every page for one that names nothing', async () => {
    const { asked, cache } = cacheOf();
    await post(
      [
        { type: 'pages.changed', spaceId: 3, environment: 'production', hostname: 'salons.example' },
        { type: 'pages.changed' }
      ],
      { cache }
    );

    expect(asked).toEqual([{ spaceId: 3, environment: 'production', hostname: 'salons.example' }, {}]);
  });

  it('reads a backend’s own payload through `read`', async () => {
    const { asked, cache } = cacheOf();
    await post(
      { event: 'menu.updated', salon: 'north' },
      { cache, read: body => ({ type: 'pages.changed', tenant: (body as { salon: string }).salon }) }
    );

    expect(asked).toEqual([{ tenant: 'north' }]);
  });

  it('refuses an event not signed with the shared secret, before reading it', async () => {
    const { asked, cache } = cacheOf();
    const body = JSON.stringify({ type: 'pages.changed' });
    const answer = await post(body, { cache, signature: signed(body, 'another-secret-that-is-long-enough-000') });

    expect(answer.status).toBe(401);
    expect(asked).toEqual([]);
  });

  it('refuses what does not read as one, naming what it takes — a field it does not know included', async () => {
    const { asked, cache } = cacheOf();
    const unknown = await post({ type: 'pages.changed', salon: 'lola' }, { cache });
    const wrong = await post({ type: 'page.changed' }, { cache });
    const notJson = await post('{ nope', { cache });

    expect(unknown.status).toBe(400);
    expect(JSON.stringify(unknown.body)).toContain('salon');
    expect(JSON.stringify(unknown.body)).toContain('tenant');
    expect(wrong.status).toBe(400);
    expect(JSON.stringify(wrong.body)).toContain('pages.changed');
    expect(notJson.status).toBe(400);
    expect(asked).toEqual([]);
  });

  it('says so when this server keeps no pages', async () => {
    const answer = await post({ type: 'pages.changed', tenant: 'lola' }, { cache: null });

    expect(answer.status).toBe(200);
    expect(JSON.stringify(answer.body)).toContain('keeps no pages');
  });

  it('answers only a POST to its own address', async () => {
    expect((await post({ type: 'pages.changed' }, { method: 'GET' })).status).toBe(405);
    expect((await post({ type: 'pages.changed' }, { path: '/lola' })).handled).toBe(false);
  });

  it('refuses a secret too short to sign with, as the server starts', () => {
    expect(() => createCacheEventsStage({ secret: 'short' }, () => null)).toThrow(/at least 32/);
  });
});
