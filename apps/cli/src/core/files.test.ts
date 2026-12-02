import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createExclusive } from './files';

import type { FileHandle } from 'node:fs/promises';

/** Every write this test makes slow: the window CI's load opened between a file's name and its bytes. */
const SLOW_WRITE_MS = 60;

const slow = (): Promise<void> => new Promise(resolve => setTimeout(resolve, SLOW_WRITE_MS));

vi.mock('node:fs/promises', async importOriginal => {
  const real = await importOriginal<typeof import('node:fs/promises')>();
  const open: typeof real.open = async (...args) => {
    const handle: FileHandle = await real.open(...args);
    const write = handle.writeFile.bind(handle);
    handle.writeFile = async (...writeArgs: Parameters<FileHandle['writeFile']>) => {
      await slow();

      return write(...writeArgs);
    };

    return handle;
  };
  const writeFile: typeof real.writeFile = async (...args) => {
    await slow();

    return real.writeFile(...args);
  };

  return { ...real, default: { ...real, open, writeFile }, open, writeFile };
});

const { default: fs } = await import('node:fs/promises');

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-exclusive-'));
});

afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

// Made empty and written after, a lock was read empty by its contender, which took it for a holder gone, removed it and
// took the lock too: two checks of one copy ran at once on CI.
describe('a file made exclusively', () => {
  it('is never seen empty: whoever finds its name reads all it holds', async () => {
    const bytes = JSON.stringify({ pid: process.pid, machine: os.hostname(), at: new Date().toISOString() });
    const file = path.join(dir, 'check.lock');
    // An object, not a flag: the loop reads it while another await sets it.
    const making = { done: false };
    const seen: string[] = [];
    const watch = (async () => {
      while (!making.done) {
        const read = await fs.readFile(file, 'utf-8').catch(() => undefined);
        if (read !== undefined) {
          seen.push(read);
        }

        await new Promise(resolve => setTimeout(resolve, 5));
      }
    })();
    const results = await Promise.all([createExclusive(file, bytes), createExclusive(file, bytes)]);
    making.done = true;
    await watch;

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(seen.every(read => read === bytes)).toBe(true);
    expect(await fs.readFile(file, 'utf-8')).toBe(bytes);
    // Nothing of the making is left beside it.
    expect(await fs.readdir(dir)).toEqual(['check.lock']);
  });
});
