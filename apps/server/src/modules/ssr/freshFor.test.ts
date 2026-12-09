import { describe, expect, it, vi } from 'vitest';

import { freshFor } from './pageCache';

import type { CachedPage } from '../../helpers/cache';

const shell = (): CachedPage => ({ compressed: {}, html: '<shell>', nonce: '', postponed: { tail: '', state: '' } });

describe('what a kept shell is drawn as for a visit', () => {
  // A burst of visits asked the providers once each.
  it('is reused for the seconds the data is kept, and drawn again after', async () => {
    vi.useFakeTimers();
    const page = shell();
    const draw = vi.fn(() => Promise.resolve(`drawn ${String(draw.mock.calls.length)}`));

    expect(await freshFor(page, 1000, draw)).toBe('drawn 1');
    expect(await freshFor(page, 1000, draw)).toBe('drawn 1');

    vi.advanceTimersByTime(1001);

    expect(await freshFor(page, 1000, draw)).toBe('drawn 2');
    vi.useRealTimers();
  });

  // A store its providers read gone: the visit was answered no page at all.
  it('is the last page drawn when a draw fails, and drawn again on the next visit', async () => {
    const page = shell();
    await freshFor(page, 0, () => Promise.resolve('drawn while it answered'));

    expect(await freshFor(page, 0, () => Promise.reject(new Error('the store is gone')))).toBe(
      'drawn while it answered'
    );
    expect(await freshFor(page, 0, () => Promise.resolve('drawn again'))).toBe('drawn again');
  });

  it('fails as its draw does when nothing was drawn before', async () => {
    await expect(freshFor(shell(), 0, () => Promise.reject(new Error('the store is gone')))).rejects.toThrow(
      'the store is gone'
    );
  });
});
