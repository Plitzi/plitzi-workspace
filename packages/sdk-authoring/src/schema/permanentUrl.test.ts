import { describe, expect, it } from 'vitest';

import { authorSpace } from './index';

import type { SpaceSpec } from './index';

const space = (permanentUrl: unknown): SpaceSpec =>
  ({
    name: 'Shop',
    permanentUrl,
    pages: [{ id: 'home', name: 'Home', slug: '', body: [] }]
  }) as SpaceSpec; // A module's spec as it may come, wrong where the types would have said so.

/**
 * A space's `permanentUrl` is its sub-domain: one missing, empty or not a host's label was authored without a word,
 * and the space then answered at no address.
 */
describe('authorSpace / permanentUrl', () => {
  it('takes a host’s label', () => {
    for (const permanentUrl of ['shop', 'cafe-lumen', 'a', `a${'b'.repeat(61)}c`]) {
      expect(authorSpace(space(permanentUrl)).schema.definition.permanentUrl).toBe(permanentUrl);
    }
  });

  it('refuses one missing, empty or no host’s label, saying what it must be', () => {
    for (const permanentUrl of [
      undefined,
      '',
      '  ',
      'Bad Url!',
      'Shop',
      '-shop',
      'shop-',
      'shop.app',
      `a${'b'.repeat(63)}`
    ]) {
      expect(() => authorSpace(space(permanentUrl)), String(permanentUrl)).toThrow(
        /permanentUrl.*1 to 63 lowercase letters, digits or hyphens/
      );
    }
  });
});
