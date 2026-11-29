import { describe, expect, it } from 'vitest';

import { authorSpace, lintSpace } from '../../index';
import { IDENTITY } from '../tests/space';

import type { SpaceSpec } from '../../index';

const space = (settings: SpaceSpec['settings'], page: Record<string, unknown> = {}): SpaceSpec => ({
  name: 'Identity',
  permanentUrl: 'identity',
  settings,
  pages: [{ id: 'home', name: 'Home', slug: '', body: [], ...page }]
});

const codes = (spec: SpaceSpec): string[] => lintSpace(authorSpace(spec)).warnings.map(warning => warning.code);

// A seed published with no name, no language, Plitzi's icon and bare link cards, and nothing said so.
describe('lint — what a visitor meets of the space before any page', () => {
  it('finds nothing in a space that says all of it', () => {
    expect(codes(space(IDENTITY))).toEqual([]);
  });

  it('site-name-missing, when nothing names the site', () => {
    const { siteName: _name, ...rest } = IDENTITY;

    expect(codes(space(rest))).toEqual(['site-name-missing']);
  });

  it('site-language-missing, when its pages would carry no lang', () => {
    const { language: _language, ...rest } = IDENTITY;

    expect(codes(space(rest))).toEqual(['site-language-missing']);
  });
});
