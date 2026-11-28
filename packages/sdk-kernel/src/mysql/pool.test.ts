import { describe, expect, it, vi } from 'vitest';

const fakePool = { kind: 'pool' };

// What a bundled server hands back for the CommonJS driver: the module as its default export, nothing named beside it.
vi.mock('mysql2/promise', () => ({
  createPool: undefined,
  createConnection: undefined,
  default: {
    createPool: vi.fn(() => fakePool),
    createConnection: vi.fn(() =>
      Promise.resolve({ query: vi.fn(() => Promise.resolve([])), end: vi.fn(() => Promise.resolve()) })
    )
  }
}));

const { createPool } = await import('./pool');

describe('createPool', () => {
  it('finds the driver when a bundler handed it back as its default export alone', async () => {
    expect(await createPool({ host: 'db', database: 'accounts', tablePrefix: 'plitzi_', ensureDatabase: true })).toBe(
      fakePool
    );
  });
});
