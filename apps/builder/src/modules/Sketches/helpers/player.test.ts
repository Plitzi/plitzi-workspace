import { describe, expect, it } from 'vitest';

import { pageBeside, playKeyOf } from './player';

describe('playing a flow by the keyboard', () => {
  it('goes to the page before or after in the sketch’s order, and nowhere past either end', () => {
    const order = ['home', 'menu', 'contact'];

    expect(pageBeside(order, 'menu', 1)).toBe('contact');
    expect(pageBeside(order, 'menu', -1)).toBe('home');
    expect(pageBeside(order, 'contact', 1)).toBeUndefined();
    expect(pageBeside(order, 'home', -1)).toBeUndefined();
    expect(pageBeside(order, 'gone', 1)).toBeUndefined();
  });

  it('reads ← → as pages and ↑ ↓ as scrolling, and nothing else', () => {
    expect(playKeyOf('ArrowLeft')).toEqual({ go: -1 });
    expect(playKeyOf('ArrowRight')).toEqual({ go: 1 });
    expect(playKeyOf('ArrowUp')).toEqual({ scroll: -1 });
    expect(playKeyOf('ArrowDown')).toEqual({ scroll: 1 });
    expect(playKeyOf('Enter')).toBeUndefined();
  });
});
