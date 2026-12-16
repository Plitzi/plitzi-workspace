import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { OFFLINE_WORKER } from './offline';

type Listener = (event: Record<string, unknown>) => void;

/**
 * The worker run as a browser runs it — its own realm, `self`, `caches` and `fetch` given — against a server that
 * answers as the test says: up, a real maintenance, a proxy's error, or nothing at all.
 */
const workerWith = (server: (url: string) => Promise<Response>) => {
  const listeners = new Map<string, Listener>();
  const kept = new Map<string, Response>();
  const cache = {
    put: (key: string, response: Response) => {
      kept.set(new URL(key, 'https://bakery.example').href, response);

      return Promise.resolve();
    },
    delete: (key: string) => Promise.resolve(kept.delete(new URL(key, 'https://bakery.example').href))
  };
  const caches = {
    open: () => Promise.resolve(cache),
    match: (key: string) => Promise.resolve(kept.get(new URL(key, 'https://bakery.example').href)?.clone())
  };
  const self = {
    location: { origin: 'https://bakery.example' },
    addEventListener: (name: string, listener: Listener) => listeners.set(name, listener),
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() }
  };
  const allCaches = { ...caches, keys: () => Promise.resolve([]), delete: () => Promise.resolve(true) };
  runInNewContext(OFFLINE_WORKER, {
    self,
    caches: allCaches,
    fetch: (url: string | { url: string }) => server(typeof url === 'string' ? url : url.url),
    Response,
    Headers,
    URL,
    Date
  });

  const install = async () => {
    let done: Promise<unknown> = Promise.resolve();
    listeners.get('install')?.({ waitUntil: (work: Promise<unknown>) => (done = work) });
    await done;
  };
  const navigate = async (url: string): Promise<Response> => {
    let answered: Promise<Response> | undefined;
    listeners.get('fetch')?.({
      request: { method: 'GET', mode: 'navigate', destination: 'document', url },
      respondWith: (response: Promise<Response>) => (answered = response),
      waitUntil: () => undefined
    });
    if (!answered) {
      throw new Error('the worker answered nothing');
    }

    return answered;
  };
  const style = async (url: string): Promise<Response> => {
    let answered: Promise<Response> | undefined;
    listeners.get('fetch')?.({
      request: { method: 'GET', mode: 'no-cors', destination: 'style', url },
      respondWith: (response: Promise<Response>) => (answered = response),
      waitUntil: () => undefined
    });
    if (!answered) {
      throw new Error('the worker answered nothing');
    }

    return answered;
  };

  return { install, navigate, style, kept };
};

const COPY = new Response(
  '<html><link rel="stylesheet" href="/_plitzi/style/abc.css"><p>Back with fresh bread soon</p></html>',
  {
    status: 503,
    headers: { 'X-Plitzi-Maintenance': 'space' }
  }
);

describe('the offline worker', () => {
  it('keeps the space’s maintenance page and its stylesheet as it installs', async () => {
    const worker = workerWith(url =>
      Promise.resolve(url.endsWith('/_plitzi/maintenance') ? COPY.clone() : new Response('p{}', { status: 200 }))
    );
    await worker.install();

    expect([...worker.kept.keys()].sort()).toEqual([
      'https://bakery.example/_plitzi/maintenance',
      'https://bakery.example/_plitzi/style/abc.css'
    ]);
  });

  it('draws it when the server answers nothing, or a proxy answers in its place — and leaves every real answer', async () => {
    let answer: () => Promise<Response> = () => Promise.resolve(COPY.clone());
    const worker = workerWith(url => (url.endsWith('/_plitzi/maintenance') ? Promise.resolve(COPY.clone()) : answer()));
    await worker.install();

    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    expect(await (await worker.navigate('https://bakery.example/menu')).text()).toContain('Back with fresh bread soon');

    answer = () => Promise.resolve(new Response('Bad gateway', { status: 502 }));
    expect(await (await worker.navigate('https://bakery.example/menu')).text()).toContain('Back with fresh bread soon');

    // A 503 the server sends of a maintenance itself, and any page it answers, are left as they are.
    answer = () =>
      Promise.resolve(new Response('today', { status: 503, headers: { 'X-Plitzi-Maintenance': 'space' } }));
    expect(await (await worker.navigate('https://bakery.example/menu')).text()).toBe('today');
    answer = () => Promise.resolve(new Response('Today we bake rye', { status: 200 }));
    expect(await (await worker.navigate('https://bakery.example/menu')).text()).toBe('Today we bake rye');
  });

  // The platform's own maintenance says its message and when it ends: a copy kept from before would say neither.
  it('leaves the platform’s maintenance as the server answers it', async () => {
    let answer: () => Promise<Response> = () => Promise.resolve(new Response('the page'));
    const worker = workerWith(url => (url.endsWith('/_plitzi/maintenance') ? Promise.resolve(COPY.clone()) : answer()));
    await worker.install();

    answer = () =>
      Promise.resolve(
        new Response('Updating Plitzi', { status: 503, headers: { 'x-plitzi-maintenance': 'platform' } })
      );
    expect(await (await worker.navigate('https://bakery.example/menu')).text()).toBe('Updating Plitzi');
  });

  // Drawn for a server gone, the copy keeps its look: its stylesheet is the kept one while a proxy answers in its place.
  it('answers a kept stylesheet when the server answers nothing, or a proxy’s error in its place', async () => {
    let answer: () => Promise<Response> = () => Promise.resolve(new Response('p{}', { status: 200 }));
    const worker = workerWith(url => (url.endsWith('/_plitzi/maintenance') ? Promise.resolve(COPY.clone()) : answer()));
    await worker.install();

    answer = () => Promise.resolve(new Response('Bad gateway', { status: 502 }));
    expect(await (await worker.style('https://bakery.example/_plitzi/style/abc.css')).text()).toBe('p{}');
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    expect(await (await worker.style('https://bakery.example/_plitzi/style/abc.css')).text()).toBe('p{}');
    answer = () => Promise.resolve(new Response('body{margin:0}', { status: 200 }));
    expect(await (await worker.style('https://bakery.example/_plitzi/style/abc.css')).text()).toBe('body{margin:0}');
  });

  // While the space is open the copy is answered 200, for a CDN to keep too: drawn for a page, it is still a 503.
  it('draws the copy it kept as answered while the space was open with a 503, kept by nobody', async () => {
    const open = new Response('<p>Back with fresh bread soon</p>', {
      status: 200,
      headers: { 'X-Plitzi-Maintenance': 'copy', 'Cache-Control': 'public, s-maxage=600' }
    });
    let answer: () => Promise<Response> = () => Promise.resolve(new Response('Today we bake rye', { status: 200 }));
    const worker = workerWith(url => (url.endsWith('/_plitzi/maintenance') ? Promise.resolve(open.clone()) : answer()));
    await worker.install();

    answer = () => Promise.resolve(new Response('Gateway timeout', { status: 504 }));
    const drawn = await worker.navigate('https://bakery.example/menu');

    expect(drawn.status).toBe(503);
    expect(drawn.headers.get('Cache-Control')).toBe('no-store');
    expect(await drawn.text()).toContain('Back with fresh bread soon');
  });

  it('keeps nothing the server did not answer as its maintenance page', async () => {
    const worker = workerWith(() => Promise.resolve(new Response('Not found', { status: 404 })));
    await worker.install();

    expect(worker.kept.size).toBe(0);
  });

  // The space's own page for a server gone, where it has one — drawn before the maintenance page, which is the owner's.
  it('draws the space’s unavailable page first when the server answers nothing', async () => {
    const unavailable = new Response('<html><p>We will be right back</p></html>', {
      status: 200,
      headers: { 'X-Plitzi-Unavailable': 'copy' }
    });
    let up = true;
    const worker = workerWith(url => {
      if (url.endsWith('/_plitzi/unavailable')) {
        return Promise.resolve(unavailable.clone());
      }

      if (url.endsWith('/_plitzi/maintenance')) {
        return Promise.resolve(COPY.clone());
      }

      return up ? Promise.resolve(new Response('the page')) : Promise.reject(new TypeError('Failed to fetch'));
    });
    await worker.install();
    up = false;
    const drawn = await worker.navigate('https://bakery.example/menu');

    expect(drawn.status).toBe(503);
    expect(await drawn.text()).toContain('We will be right back');
  });
});
