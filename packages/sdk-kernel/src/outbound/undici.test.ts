import { describe, expect, it } from 'vitest';

import { loadUndici } from './undici';

/**
 * A project's `npm run build` bundled undici — CommonJS — into a chunk whose only export is `default`: the outbound
 * guard read `Agent` off it as undefined, and every `http.request` step to the outside failed with "Agent is not a
 * constructor" — Turnero's Stripe checkout among them.
 */
describe('undici, however it was packaged', () => {
  it('is the package itself where its exports are named', async () => {
    const undici = await loadUndici(() => import('undici'));

    expect(typeof undici.Agent).toBe('function');
  });

  it('is its default where a bundler left only that', async () => {
    const real = await import('undici');
    const undici = await loadUndici(() => Promise.resolve({ default: real.default }));

    expect(typeof undici.Agent).toBe('function');
    expect(typeof undici.Dispatcher1Wrapper).toBe('function');
  });
});
