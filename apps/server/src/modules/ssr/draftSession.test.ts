import { describe, it, expect, vi, beforeEach } from 'vitest';

import { PREVIEW_COOKIE } from '@plitzi/sdk-kernel/identity';

import { renderSSR } from './handler';
import { createMemoryDraftStore, takeDraftOverride } from './preview';
import { createUnavailableCopies } from './unavailableCopies';
import { PluginManager } from '../../plugins/manager';

import type { ServerCaches } from '../../helpers/cache';
import type { SSRPageServerConfig, SSRServerConfig } from '../../types';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

/**
 * A draft is unsaved work being looked at, and everything asserted here follows from that one sentence: it must not
 * be billed, must not be cached, must not be indexed, and — the part that is new — must survive being reloaded, or
 * nobody can iterate against it.
 */

const drawn: { status?: number } = {};

vi.mock('./buildBody', () => ({
  buildBody: () => Promise.resolve({ body: '<html>draft</html>', result: { ...drawn }, nonce: '' })
}));

const draft = { schema: { flat: {} }, style: {} } as unknown as OfflineDataRaw;

const meter = vi.fn().mockResolvedValue({ degrade: false });

const request = (query: Record<string, string> = {}, cookie?: string): SSRRequest =>
  ({
    method: 'GET',
    path: '/',
    protocol: 'https',
    headers: cookie ? { cookie } : {},
    query,
    ctx: { spaceDeployment: { spaceId: 42, environment: 'production', revision: 3 } }
  }) as unknown as SSRRequest;

const response = () => {
  const headers: Record<string, string | string[]> = {};

  return {
    headers,
    res: {
      setHeader: (name: string, value: string | string[]) => {
        headers[name] = value;
      },
      removeHeader: (name: string) => {
        Reflect.deleteProperty(headers, name);
      },
      send: () => undefined
    } as unknown as SSRResponseHelpers
  };
};

const render = (req: SSRRequest, res: SSRResponseHelpers, config: SSRPageServerConfig) =>
  renderSSR(req, res, config, () => '<html>templated</html>', new PluginManager({}), {
    html: undefined,
    offlineData: undefined,
    unavailable: createUnavailableCopies()
  } as unknown as ServerCaches);

const configWith = (store: ReturnType<typeof createMemoryDraftStore>): SSRPageServerConfig =>
  ({
    adapters: { meter },
    devMode: false,
    draftStore: store,
    preview: { enabled: true, sessionTtlMs: 900_000 }
  }) as unknown as SSRPageServerConfig;

beforeEach(() => {
  vi.clearAllMocks();
  delete drawn.status;
});

describe('the draft store', () => {
  it('spends a one-shot token on the render that uses it', async () => {
    const store = createMemoryDraftStore();
    await store.put('once', draft, { ttlMs: 60_000, spaceId: 42 });

    expect(await store.take('once')).toMatchObject({ reusable: false });
    expect(await store.take('once')).toBeUndefined();
  });

  /** The whole point of a session: the second look has to work, or "iterate" means "mint another token". */
  it('leaves a reusable token where it is', async () => {
    const store = createMemoryDraftStore();
    await store.put('session', draft, { ttlMs: 60_000, spaceId: 42, reusable: true });

    expect(await store.take('session')).toMatchObject({ reusable: true });
    expect(await store.take('session')).toMatchObject({ reusable: true });
  });

  it('ends a session when it is dropped', async () => {
    const store = createMemoryDraftStore();
    await store.put('session', draft, { ttlMs: 60_000, spaceId: 42, reusable: true });
    await store.drop('session');

    expect(await store.take('session')).toBeUndefined();
  });

  it('stops resolving a session once it has expired', async () => {
    const store = createMemoryDraftStore();
    await store.put('session', draft, { ttlMs: -1, spaceId: 42, reusable: true });

    expect(await store.take('session')).toBeUndefined();
  });
});

describe('resolving which draft a request is looking at', () => {
  const config = (store: ReturnType<typeof createMemoryDraftStore>) =>
    ({ draftStore: store }) as unknown as SSRServerConfig;

  it('reads the token from the query', async () => {
    const store = createMemoryDraftStore();
    await store.put('tok', draft, { ttlMs: 60_000, spaceId: 42, reusable: true });

    expect(await takeDraftOverride(request({ __pt: 'tok' }), config(store))).toMatchObject({ token: 'tok' });
  });

  /**
   * A draft belongs to the space it was made from. Rendered under another space's host it would be one space's
   * authored content served from another's origin, so it is not applied there at all.
   */
  it('ignores a draft made from another space', async () => {
    const store = createMemoryDraftStore();
    await store.put('tok', draft, { ttlMs: 60_000, spaceId: 7, reusable: true });

    expect(await takeDraftOverride(request({ __pt: 'tok' }), config(store))).toBeUndefined();
  });

  /** The request that matters: a link followed inside a preview carries no query param, only the cookie. */
  it('falls back to the session cookie', async () => {
    const store = createMemoryDraftStore();
    await store.put('tok', draft, { ttlMs: 60_000, spaceId: 42, reusable: true });

    const resolved = await takeDraftOverride(request({}, `${PREVIEW_COOKIE}=tok`), config(store));

    expect(resolved?.data).toBe(draft);
  });

  /** Starting a new preview while an older cookie is still around has to show the NEW draft. */
  it('prefers the query param over the cookie', async () => {
    const store = createMemoryDraftStore();
    const newer = { ...draft };
    await store.put('old', draft, { ttlMs: 60_000, spaceId: 42, reusable: true });
    await store.put('new', newer, { ttlMs: 60_000, spaceId: 42, reusable: true });

    const resolved = await takeDraftOverride(request({ __pt: 'new' }, `${PREVIEW_COOKIE}=old`), config(store));

    expect(resolved?.token).toBe('new');
  });

  it('renders persisted state when the token is gone', async () => {
    const store = createMemoryDraftStore();

    expect(await takeDraftOverride(request({ __pt: 'expired' }), config(store))).toBeUndefined();
  });
});

describe('rendering a draft', () => {
  it('remembers a session for the rest of the visit, and says the page must not travel', async () => {
    const store = createMemoryDraftStore();
    await store.put('session', draft, { ttlMs: 900_000, spaceId: 42, reusable: true });
    const { res, headers } = response();

    await render(request({ __pt: 'session' }), res, configWith(store));

    expect(headers['Set-Cookie']).toContain(`${PREVIEW_COOKIE}=session`);
    expect(headers['Set-Cookie']).toContain('HttpOnly');
    expect(headers['Set-Cookie']).toContain('Secure');
    expect(headers['Cache-Control']).toBe('no-store, no-cache, must-revalidate, no-transform');
    expect(headers['X-Robots-Tag']).toBe('noindex, nofollow');
  });

  /** A test runner's session: its page gets the state bridge — told to the render, never guessed from the request. */
  it('marks a session minted for tests, and only that one, as one whose page carries the state bridge', async () => {
    const store = createMemoryDraftStore();
    await store.put('tests', draft, { ttlMs: 900_000, spaceId: 42, reusable: true, inspected: true });
    await store.put('person', draft, { ttlMs: 900_000, spaceId: 42, reusable: true });
    const [tested, looked] = [request({ __pt: 'tests' }), request({ __pt: 'person' })];

    await render(tested, response().res, configWith(store));
    await render(looked, response().res, configWith(store));

    expect(tested.ctx.inspectedDraft).toBe(true);
    expect(looked.ctx.inspectedDraft).toBeUndefined();
  });

  /** Drawn for a guest, a page for signed-in visitors came empty, and a journey that signs in on it played on nothing. */
  it('draws a test session as the account it names, and no other session, nor for an account the space has none of', async () => {
    const store = createMemoryDraftStore();
    const settings = { customCss: '', visitorRoles: { editor: ['postEdit'] } };
    const tests = { unit: [], e2e: [], accounts: [{ id: 'ed', roles: ['editor'] }] };
    const played = { ...draft, schema: { ...draft.schema, settings, tests } };
    await store.put('tests', played, { ttlMs: 900_000, spaceId: 42, reusable: true, inspected: true });
    await store.put('person', played, { ttlMs: 900_000, spaceId: 42, reusable: true });
    const requests = [
      request({ __pt: 'tests', __as: 'ed' }),
      request({ __pt: 'tests', __as: 'nobody' }),
      request({ __pt: 'person', __as: 'ed' })
    ];
    for (const each of requests) {
      await render(each, response().res, configWith(store));
    }

    expect(requests.map(each => each.ctx.testAccount)).toEqual([
      { id: 'ed', roles: ['editor'], permissions: ['postEdit'] },
      undefined,
      undefined
    ]);
    expect(requests.map(each => each.ctx.user)).toEqual([undefined, undefined, undefined]);
  });

  /** The space's 404 page could not be photographed: it answers 404, which is right, and the browser read a failure. */
  it('answers 200 for a page looked at by name, the 404 page too — and 404 to somebody visiting a preview', async () => {
    const store = createMemoryDraftStore();
    await store.put('look', draft, { ttlMs: 60_000, spaceId: 42 });
    await store.put('visit', draft, { ttlMs: 60_000, spaceId: 42, reusable: true });
    drawn.status = 404;
    const statuses: number[] = [];
    for (const token of ['look', 'visit']) {
      const { res } = response();
      await render(
        request({ __pt: token }),
        { ...res, setStatus: (status: number) => void statuses.push(status) },
        configWith(store)
      );
    }

    expect(statuses).toEqual([200, 404]);
  });

  /** A one-shot token is spent by this very render, so a cookie holding it would send every later request looking
   *  for something that is already gone. */
  it('does not remember a one-shot token', async () => {
    const store = createMemoryDraftStore();
    await store.put('once', draft, { ttlMs: 60_000, spaceId: 42 });
    const { res, headers } = response();

    await render(request({ __pt: 'once' }), res, configWith(store));

    expect(headers['Set-Cookie']).toBeUndefined();
    expect(headers['Cache-Control']).toBe('no-store, no-cache, must-revalidate, no-transform');
  });

  /**
   * A page hydrates over the HTML it was sent, node for node: a proxy that rewrites it on the way (an email address
   * obfuscated, a script injected) makes React throw the server's page away and draw it again — every animation twice.
   */
  it('tells every proxy on the way to leave a page’s HTML as it was sent', async () => {
    const { res, headers } = response();

    await render(request({}), res, configWith(createMemoryDraftStore()));

    expect(headers['Cache-Control']).toBe('no-transform');
  });

  /** Nobody is billed for looking at their own unsaved edits — including on the reloads a session makes possible. */
  it('is never metered', async () => {
    const store = createMemoryDraftStore();
    await store.put('session', draft, { ttlMs: 900_000, spaceId: 42, reusable: true });

    await render(request({ __pt: 'session' }), response().res, configWith(store));
    await render(request({}, `${PREVIEW_COOKIE}=session`), response().res, configWith(store));

    expect(meter).not.toHaveBeenCalled();
  });
});
