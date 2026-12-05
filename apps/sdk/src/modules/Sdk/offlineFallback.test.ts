import { afterEach, describe, expect, it, vi } from 'vitest';

import { keepOfflineFallback } from './offlineFallback';

/** The browser's service workers, as a test sets them: one registration for the site, or none. */
const withWorkers = (scriptURL?: string) => {
  const unregister = vi.fn(() => Promise.resolve(true));
  const register = vi.fn(() => Promise.resolve({}));
  const registration = scriptURL ? { active: { scriptURL }, waiting: null, installing: null, unregister } : undefined;
  vi.stubGlobal('navigator', {
    serviceWorker: { getRegistration: vi.fn(() => Promise.resolve(registration)), register }
  });

  return { register, unregister };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the space’s maintenance page kept in the browser', () => {
  it('registers Plitzi’s offline worker for the whole site where the space has a maintenance page', async () => {
    const { register } = withWorkers();

    expect(await keepOfflineFallback(true)).toBe('registered');
    expect(register).toHaveBeenCalledWith('/_plitzi/offline-sw.js', { scope: '/' });
  });

  it('never replaces a worker of the space’s own', async () => {
    const { register } = withWorkers('https://bakery.example/sw.js');

    expect(await keepOfflineFallback(true)).toBe('left');
    expect(register).not.toHaveBeenCalled();
  });

  it('takes Plitzi’s away once the space has no maintenance page, and leaves the space’s own', async () => {
    const ours = withWorkers('https://bakery.example/_plitzi/offline-sw.js');
    expect(await keepOfflineFallback(false)).toBe('removed');
    expect(ours.unregister).toHaveBeenCalled();

    const theirs = withWorkers('https://bakery.example/sw.js');
    expect(await keepOfflineFallback(false)).toBe('left');
    expect(theirs.unregister).not.toHaveBeenCalled();
  });

  it('does nothing where the browser has no service workers', async () => {
    vi.stubGlobal('navigator', {});

    expect(await keepOfflineFallback(true)).toBe('left');
  });
});
