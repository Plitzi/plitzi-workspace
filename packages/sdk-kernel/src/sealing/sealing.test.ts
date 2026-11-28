import { describe, expect, it } from 'vitest';

import { blindIndex, createSealingKey, isSealed, seal, unseal } from '.';

describe("sealing a person's data", () => {
  it('opens what it sealed, and only under the same key', () => {
    const key = createSealingKey();
    const sealed = seal(key, 'ana@example.com');

    expect(isSealed(sealed)).toBe(true);
    expect(sealed).not.toContain('ana');
    expect(unseal(key, sealed)).toBe('ana@example.com');
    expect(() => unseal(createSealingKey(), sealed)).toThrow();
  });

  it('never seals the same value the same way twice', () => {
    const key = createSealingKey();

    expect(seal(key, 'x')).not.toBe(seal(key, 'x'));
  });

  it('refuses a value tampered with', () => {
    const key = createSealingKey();
    const [prefix, iv, tag, data] = seal(key, 'ana@example.com').split(':');
    const flipped = `${data.slice(0, -1)}${data.endsWith('A') ? 'B' : 'A'}`;

    expect(() => unseal(key, [prefix, iv, tag, flipped].join(':'))).toThrow();
  });

  it('finds a value by an index that says nothing of it, and differs per key', () => {
    const key = createSealingKey();

    expect(blindIndex(key, 'ana@example.com')).toBe(blindIndex(key, 'ana@example.com'));
    expect(blindIndex(key, 'ana@example.com')).not.toBe(blindIndex(key, 'ana@example.org'));
    expect(blindIndex(createSealingKey(), 'ana@example.com')).not.toBe(blindIndex(key, 'ana@example.com'));
    expect(blindIndex(key, 'ana@example.com')).toMatch(/^[0-9a-f]{64}$/u);
  });

  it('refuses a key of the wrong size', () => {
    expect(() => seal(Buffer.alloc(16), 'x')).toThrow('32 bytes');
  });
});
