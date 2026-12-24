import { afterEach, describe, expect, it, vi } from 'vitest';

const keysOn = async (platform: string) => {
  vi.resetModules();
  vi.stubGlobal('navigator', { platform });

  return import('./platform');
};

describe('the keys as each machine names them', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says Option and ⌘ on a Mac', async () => {
    const { altKeyName, withModifier } = await keysOn('MacIntel');

    expect(altKeyName).toBe('Option');
    expect(withModifier('C')).toBe('⌘C');
  });

  it('says Alt and Ctrl elsewhere', async () => {
    const { altKeyName, withModifier } = await keysOn('Win32');

    expect(altKeyName).toBe('Alt');
    expect(withModifier('C')).toBe('Ctrl+C');
  });
});
