import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { onAuthFailure } from '@plitzi/sdk-shared/auth';
import { onSpaceMaintenance } from '@plitzi/sdk-shared/maintenance';
import { queryCache } from '@plitzi/sdk-shared/queries';

import webHook from './webHook';

const invalidateAfterWrite = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock('@plitzi/sdk-shared/queries', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/queries')>()),
  invalidateAfterWrite
}));

const fetchMock = vi.fn();

// An interaction callback is declared over every step's params; this one is webHook's, which these tests pass whole.
const call = webHook.callback as (values: Record<string, unknown>) => Promise<{ response: unknown }>;

const send = (params: Record<string, unknown>, status = 200) => {
  fetchMock.mockResolvedValue({
    ok: status < 400,
    status,
    json: () => Promise.resolve({ at: fetchMock.mock.calls.length })
  });

  return call({
    url: 'https://api.test/cart/items',
    method: 'get',
    body: {},
    authorizationToken: '',
    credentials: 'same-origin',
    ...params
  });
};

beforeEach(async () => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  await queryCache.reset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  invalidateAfterWrite.mockClear();
});

const answers = (...statuses: number[]) => {
  for (const status of statuses) {
    fetchMock.mockResolvedValueOnce({
      ok: status < 400,
      status,
      json: () => Promise.resolve(status === 401 ? { error: 'Authentication required', reason: 'missing' } : { ok: 1 })
    });
  }
};

const base = {
  url: 'https://api.test/spaces/7',
  method: 'post',
  body: {},
  authorizationToken: '',
  credentials: 'include'
};

describe('webHook', () => {
  // A tab back after its token's life: the click was answered "Authentication required" by a session that one renewal
  // later was good, and the flow said so in a toast.
  it('asks a refused request again, once, when auth renewed the session because of it', async () => {
    const reasons: string[] = [];
    const stop = onAuthFailure(({ reason }) => {
      reasons.push(reason);

      return true;
    });
    answers(401, 200);

    const { response } = await call(base);
    stop();

    expect(response).toEqual({ status: 200, data: { ok: 1 } });
    expect(reasons).toEqual(['missing']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('answers the refusal as it was when the session ended, when it carries its own token, or the second time', async () => {
    let renews = false;
    const stop = onAuthFailure(() => renews);

    answers(401);
    expect((await call(base)).response).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    renews = true;
    answers(401);
    expect((await call({ ...base, authorizationToken: 'a-token' })).response).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    answers(401, 401);
    expect((await call(base)).response).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    stop();
  });

  // A route of the space's own, refused since the page was drawn: the page is told, to load its maintenance page.
  it('tells the page of a maintenance its own host answered, and nothing of another site’s', async () => {
    const heard = vi.fn();
    const stop = onSpaceMaintenance(heard);
    const refusal = {
      ok: false,
      status: 503,
      json: () => Promise.resolve({ error: 'Back soon', reason: 'maintenance' })
    };
    fetchMock.mockResolvedValue(refusal);

    await call({ ...base, url: '/fn/orders' });
    await call({ ...base, url: 'https://elsewhere.test/fn/orders' });
    stop();

    expect(heard.mock.calls).toEqual([[{ url: '/fn/orders' }]]);
  });

  it('hands on any answer, an error status included, for the next step to read', async () => {
    const { response } = await send({ method: 'post' }, 401);

    expect(response).toEqual({ status: 401, data: { at: 1 } });
    expect(invalidateAfterWrite).not.toHaveBeenCalled();
  });

  it('fails when no answer arrives at all, saying which request and why', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(
      call({ url: 'https://api.test/cart', method: 'post', body: {}, authorizationToken: '', credentials: 'omit' })
    ).rejects.toThrow('POST https://api.test/cart got no answer: Failed to fetch');
  });

  it('is declared from its spec, params and all', () => {
    expect(webHook).toMatchObject({ action: 'webHook', type: 'utility' });
    expect(Object.keys(webHook.params as object)).toEqual(
      expect.arrayContaining(['url', 'method', 'cache', 'staleTime', 'invalidateQueries', 'invalidateElements'])
    );
  });

  it('refreshes what a successful write asked for, the site it wrote to by default', async () => {
    await send({ method: 'post' });
    expect(invalidateAfterWrite).toHaveBeenLastCalledWith({
      mode: undefined,
      fallback: 'origin',
      elements: undefined,
      url: 'https://api.test/cart/items'
    });

    await send({ method: 'delete', invalidateQueries: 'elements', invalidateElements: ['cart'] });
    expect(invalidateAfterWrite).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'elements', elements: ['cart'] })
    );
  });

  it('a read or a refused write refreshes nothing', async () => {
    await send({ method: 'get' });
    await send({ method: 'head' });
    await send({ method: 'delete' }, 403);

    expect(invalidateAfterWrite).not.toHaveBeenCalled();
  });

  it('sends an empty object for a write left with no body, never the text ""', async () => {
    await send({ method: 'post', body: '' });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBe('{}');
  });

  it('sends the fields of a write that has them', async () => {
    await send({ method: 'post', body: { email: 'ada@example.com' } });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBe('{"email":"ada@example.com"}');
  });

  it('sends the headers the author named, keeping the two the step owns', async () => {
    await send({
      method: 'post',
      authorizationToken: 'tok',
      headers: { 'x-api-key': 'k1', Authorization: 'Bearer other', 'content-type': 'text/plain', 'x-empty': '' }
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toEqual({
      'x-api-key': 'k1',
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok'
    });
  });

  /** `multipart/form-data` written by hand has no boundary, and no server can split the parts without one. */
  it('lets fetch write the content type of a form with a file, boundary and all', async () => {
    await send({ method: 'post', body: { name: 'photo', file: new Blob(['x']) } });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.headers).not.toHaveProperty('Content-Type');
  });

  it('keeps apart two cached reads that differ only in a header', async () => {
    await send({ cache: true, headers: { 'x-tenant': 'a' } });
    await send({ cache: true, headers: { 'x-tenant': 'b' } });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('sends a head without a body', async () => {
    await send({ method: 'head', body: { a: '1' } });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBeUndefined();
  });

  it('asks every time for an uncached read', async () => {
    await send({});
    await send({});

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('serves a cached read from the query cache while it is fresh', async () => {
    const first = await send({ cache: true, staleTime: 60 });
    const second = await send({ cache: true, staleTime: '60' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
    expect(first).toEqual({ response: { status: 200, data: { at: 1 } } });
  });

  it('does not keep a refused read', async () => {
    await send({ cache: true }, 500);
    await send({ cache: true }, 500);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
