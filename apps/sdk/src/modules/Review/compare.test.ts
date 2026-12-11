import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountCompare } from './compare';

const parent = { postMessage: vi.fn() };

describe('a page compared in the builder’s frame', () => {
  afterEach(() => {
    document.getElementById('plitzi-compare-style')?.remove();
    parent.postMessage.mockReset();
  });

  it('says it is ready, outlines what its parent names, and ignores anyone else', () => {
    vi.spyOn(window, 'parent', 'get').mockReturnValue(parent as unknown as Window);
    mountCompare();

    expect(parent.postMessage).toHaveBeenCalledWith({ type: 'plitzi-compare:ready' }, '*');
    window.dispatchEvent(
      new MessageEvent('message', { data: { type: 'plitzi-compare:highlight', elementIds: ['hero'] }, source: window })
    );
    expect(document.getElementById('plitzi-compare-style')?.textContent).toBe('');

    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'plitzi-compare:highlight', elementIds: ['hero', 'cta"x'] },
        // The builder's window, as the frame sees it.
        source: parent as unknown as Window
      })
    );
    const css = document.getElementById('plitzi-compare-style')?.textContent ?? '';
    expect(css).toContain('[data-plitzi-el="hero"]');
    expect(css).toContain('[data-plitzi-el="cta\\"x"]');
  });
});
