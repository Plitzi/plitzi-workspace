import { describe, expect, it, vi } from 'vitest';

import { createFrameNetwork } from './network';

import type { PageWindow } from '../e2e';

/** A page's window, as much of it as asks the server. */
const pageAsking = (server: typeof fetch) =>
  Object.assign(new EventTarget(), {
    location: { href: 'https://shop.test/' },
    fetch: server,
    Request,
    Response,
    XMLHttpRequest: { prototype: {} }
  }) as unknown as PageWindow;

const told = (network: ReturnType<typeof createFrameNetwork>): string[] => {
  const said: string[] = [];
  (['request', 'requestfinished', 'requestfailed'] as const).forEach(event =>
    network.on(event, request => said.push(`${event} ${request.url()}`))
  );

  return said;
};

describe('what the pages of a journey ask', () => {
  it('is told as it starts and once its answer is in, the page itself too', async () => {
    const network = createFrameNetwork();
    const said = told(network);
    const view = pageAsking(() => Promise.resolve(new Response('ok')));
    network.watch(view);
    view.dispatchEvent(new Event('load'));
    await view.fetch('https://shop.test/api');
    await vi.waitFor(() => expect(said).toHaveLength(4));

    expect(said).toEqual([
      'request https://shop.test/',
      'requestfinished https://shop.test/',
      'request https://shop.test/api',
      'requestfinished https://shop.test/api'
    ]);
  });

  it('is told as failed, and fails for the page as it would', async () => {
    const network = createFrameNetwork();
    const said = told(network);
    const view = pageAsking(() => Promise.reject(new TypeError('offline')));
    network.watch(view);

    await expect(view.fetch('https://shop.test/api')).rejects.toThrow('offline');
    expect(said.at(-1)).toBe('requestfailed https://shop.test/api');
  });

  it('is answered by the journey where it says so, the last said first, and by the server otherwise', async () => {
    const server = vi.fn(() => Promise.resolve(new Response('the server')));
    const network = createFrameNetwork();
    await network.route('**/_action', route => route.fulfill({ body: 'first' }));
    await network.route('**/_action', async route =>
      route.request().postData()?.includes('quote') ? route.fulfill({ status: 201, body: 'quoted' }) : route.fallback()
    );
    const view = pageAsking(server);
    network.watch(view);
    const ask = async (url: string, body: string) => {
      const response = await view.fetch(`https://shop.test${url}`, { method: 'POST', body });

      return [response.status, await response.text()];
    };

    expect(await ask('/_action', 'quote')).toEqual([201, 'quoted']);
    expect(await ask('/_action', 'other')).toEqual([200, 'first']);
    expect(server).not.toHaveBeenCalled();
    expect(await ask('/_action/more', 'quote')).toEqual([200, 'the server']);
  });
});
