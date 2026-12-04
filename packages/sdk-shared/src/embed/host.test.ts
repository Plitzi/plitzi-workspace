import { afterEach, describe, expect, it, vi } from 'vitest';

import { connectEmbedHost, embedTargetOf, tellEmbedHost } from './host';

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
});
