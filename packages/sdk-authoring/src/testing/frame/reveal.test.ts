// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { reveal } from './reveal';

/** A node with the measures jsdom does not give, and its scrolls recorded. */
const measured = (
  node: Element,
  { top, height, scrollHeight = height }: { top: number; height: number; scrollHeight?: number }
) => {
  node.getBoundingClientRect = () => new DOMRect(0, top, 100, height);
  Object.defineProperty(node, 'clientHeight', { value: height, configurable: true });
  Object.defineProperty(node, 'scrollHeight', { value: scrollHeight, configurable: true });
  const scrollBy = vi.fn();
  Object.assign(node, { scrollBy });

  return scrollBy;
};

const at = (selector: string): Element => {
  const node = document.querySelector(selector);
  if (!node) {
    throw new Error(`No ${selector}`);
  }

  return node;
};

describe('reveal', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    Reflect.deleteProperty(document, 'scrollingElement');
  });

  // The canvas' own box scrolls a few pixels: it took the whole order, and an element added at the foot stayed unseen.
  it('scrolls the page when what is inside it cannot go far enough', () => {
    document.body.innerHTML = '<main style="overflow-y: auto"><p></p></main>';
    Object.defineProperty(document, 'scrollingElement', { value: document.documentElement, configurable: true });
    const inner = measured(at('main'), { top: 0, height: 1725, scrollHeight: 1731 });
    const page = measured(document.documentElement, { top: 0, height: window.innerHeight, scrollHeight: 1725 });
    measured(at('p'), { top: 1695, height: 24 });

    reveal(at('p'));

    expect(inner).toHaveBeenCalledWith({ top: 6, behavior: 'smooth' });
    expect(page).toHaveBeenCalledWith({ top: 1725 - window.innerHeight, behavior: 'smooth' });
  });

  it('moves nothing for one already in view', () => {
    document.body.innerHTML = '<main style="overflow-y: auto"><p></p></main>';
    Object.defineProperty(document, 'scrollingElement', { value: document.documentElement, configurable: true });
    const page = measured(document.documentElement, { top: 0, height: window.innerHeight, scrollHeight: 1725 });
    const inner = measured(at('main'), { top: 0, height: 1725 });
    measured(at('p'), { top: 100, height: 24 });

    reveal(at('p'));

    expect(inner).not.toHaveBeenCalled();
    expect(page).not.toHaveBeenCalled();
  });
});
