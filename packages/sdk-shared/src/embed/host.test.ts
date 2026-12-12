import { afterEach, describe, expect, it, vi } from 'vitest';

import { connectEmbedHost, embedCommandOf, embedTargetOf, listenToEmbedHost, tellEmbedHost } from './host';

/** A page in a frame of `parent`: what the browser says framed it, and what it was told. */
const framedBy = (parent: string | undefined, referrer = '') => {
  const posted: { message: unknown; origin: string }[] = [];
  const view = {
    location: { ancestorOrigins: parent ? [parent] : [] },
    document: { referrer },
    parent: { postMessage: (message: unknown, origin: string) => posted.push({ message, origin }) }
  } as unknown as Window; // What `connectEmbedHost` reads of a window, and nothing else of one.

  return { view, posted };
};

afterEach(() => {
  connectEmbedHost(undefined);
});

describe('the site a page is embedded in', () => {
  it('is told only when it is a site the page may be framed by', () => {
    expect(embedTargetOf(['https://lolanails.example'], framedBy('https://lolanails.example').view)).toBe(
      'https://lolanails.example'
    );
    expect(embedTargetOf(['https://lolanails.example'], framedBy('https://evil.example').view)).toBeUndefined();
    expect(embedTargetOf(['https://*.lolanails.example'], framedBy('https://www.lolanails.example').view)).toBe(
      'https://www.lolanails.example'
    );
    expect(embedTargetOf(['https://*.lolanails.example'], framedBy('https://lolanails.example').view)).toBeUndefined();
  });

  it('reads the framing site off the referrer where the browser lists no ancestors, and any where every site may', () => {
    expect(
      embedTargetOf(['https://lolanails.example'], framedBy(undefined, 'https://lolanails.example/book').view)
    ).toBe('https://lolanails.example');
    expect(embedTargetOf(['*'], framedBy('https://anyone.example').view)).toBe('https://anyone.example');
    expect(embedTargetOf(['https://lolanails.example'], framedBy(undefined).view)).toBeUndefined();
  });

  it('is posted what happened once connected, and nothing before or after', () => {
    const { view, posted } = framedBy('https://lolanails.example');

    expect(tellEmbedHost({ type: 'action', action: 'booked', value: { at: '19:30' } })).toBe(false);
    connectEmbedHost(['https://lolanails.example'], view);
    expect(tellEmbedHost({ type: 'action', action: 'booked', value: { at: '19:30' } })).toBe(true);
    connectEmbedHost(undefined);
    expect(tellEmbedHost({ type: 'resize', height: 900 })).toBe(false);

    expect(posted).toEqual([
      {
        message: { source: 'plitzi', type: 'action', action: 'booked', value: { at: '19:30' } },
        origin: 'https://lolanails.example'
      }
    ]);
  });

  it('is not connected in a frame of a site it may not tell', () => {
    const { view } = framedBy('https://evil.example');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(connectEmbedHost(['https://lolanails.example'], view)).toBe(false);
    expect(tellEmbedHost({ type: 'resize', height: 900 })).toBe(false);
    warn.mockRestore();
  });

  it('hears a scroll asked by the site framing it alone — not another site, nor a frame inside the page', () => {
    const listeners: ((event: MessageEvent) => void)[] = [];
    const parent = { postMessage: () => undefined };
    const view = {
      location: { ancestorOrigins: ['https://builder.example'] },
      document: { referrer: '' },
      parent,
      addEventListener: (_: string, listener: (event: MessageEvent) => void) => listeners.push(listener),
      removeEventListener: (_: string, listener: (event: MessageEvent) => void) =>
        listeners.splice(listeners.indexOf(listener), 1)
    } as unknown as Window;
    connectEmbedHost(['https://builder.example'], view);
    const heard = vi.fn();
    const stop = listenToEmbedHost(heard);
    const post = (origin: string, source: unknown, data: unknown) =>
      listeners.forEach(listener => listener({ origin, source, data } as MessageEvent));

    post('https://builder.example', parent, { source: 'plitzi', type: 'scroll-to', top: 640 });
    post('https://evil.example', parent, { source: 'plitzi', type: 'scroll-to', top: 1 });
    post('https://builder.example', {}, { source: 'plitzi', type: 'scroll-to', top: 2 });
    post('https://builder.example', parent, { source: 'plitzi', type: 'navigate', top: 3 });

    expect(heard.mock.calls).toEqual([[{ type: 'scroll-to', top: 640 }]]);
    stop();
    expect(listeners).toHaveLength(0);
  });

  it('takes a scrollbar, the elements to mark and one to bring into view — names alone, never CSS', () => {
    expect(embedCommandOf({ source: 'plitzi', type: 'scrollbar', hidden: true })).toEqual({
      type: 'scrollbar',
      hidden: true
    });
    expect(embedCommandOf({ source: 'plitzi', type: 'scrollbar', hidden: 'yes' })).toBeUndefined();
    expect(embedCommandOf({ source: 'plitzi', type: 'highlight', ids: ['site-announce', 'hero_1'] })).toEqual({
      type: 'highlight',
      ids: ['site-announce', 'hero_1']
    });
    expect(embedCommandOf({ source: 'plitzi', type: 'highlight', ids: ['a"] *{display:none} ['] })).toBeUndefined();
    expect(
      embedCommandOf({ source: 'plitzi', type: 'highlight', ids: Array.from({ length: 201 }, () => 'a') })
    ).toBeUndefined();
    expect(embedCommandOf({ source: 'plitzi', type: 'reveal', id: 'offer-eyebrow' })).toEqual({
      type: 'reveal',
      id: 'offer-eyebrow'
    });
    expect(embedCommandOf({ source: 'plitzi', type: 'still', on: true })).toEqual({ type: 'still', on: true });
    expect(embedCommandOf({ source: 'plitzi', type: 'still', on: 1 })).toBeUndefined();
    expect(embedCommandOf({ source: 'plitzi', type: 'navigate', id: 'x' })).toBeUndefined();
  });

  it('takes a scroll as a page’s, and nothing else as one', () => {
    expect(embedCommandOf({ source: 'plitzi', type: 'scroll-to', top: -20 })).toEqual({ type: 'scroll-to', top: 0 });
    expect(embedCommandOf({ source: 'plitzi', type: 'scroll-to', top: Number.NaN })).toBeUndefined();
    expect(embedCommandOf({ source: 'other', type: 'scroll-to', top: 5 })).toBeUndefined();
    expect(embedCommandOf('scroll-to')).toBeUndefined();
  });

  it('hears nothing while not connected', () => {
    const heard = vi.fn();
    listenToEmbedHost(heard)();

    expect(heard).not.toHaveBeenCalled();
  });
});
