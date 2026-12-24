import { afterEach, describe, expect, it, vi } from 'vitest';

const saidOn = async (platform: string) => {
  vi.resetModules();
  vi.stubGlobal('navigator', { platform });

  return import('./keys');
};

describe('the sketch’s keys as each machine writes them', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says no key a Windows keyboard lacks', async () => {
    const { FIT_KEYS, SKETCH_ACTION_SAID, UNDO_KEYS } = await saidOn('Win32');
    const said = [...Object.values(SKETCH_ACTION_SAID).map(({ keys }) => keys), FIT_KEYS, UNDO_KEYS];

    expect(said.filter(keys => /[⌘⇧⌥⌃⌫]/.test(keys))).toEqual([]);
    expect(SKETCH_ACTION_SAID.redo.keys).toBe('Ctrl+Shift+Z');
    expect(SKETCH_ACTION_SAID.delete.keys).toBe('Del');
  });

  it('keeps the symbols on a Mac', async () => {
    const { FIT_KEYS, SKETCH_ACTION_SAID, UNDO_KEYS } = await saidOn('MacIntel');

    expect(UNDO_KEYS).toBe('⌘Z');
    expect(FIT_KEYS).toBe('⇧1');
    expect(SKETCH_ACTION_SAID['copy-style'].keys).toBe('⌥⌘C');
  });
});
