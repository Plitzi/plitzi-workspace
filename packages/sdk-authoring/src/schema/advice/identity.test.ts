import { describe, expect, it } from 'vitest';

import { authorSpace, suggestSpace } from '../../index';
import { IDENTITY } from '../tests/space';

import type { SpaceSpec } from '../../index';

const space = (settings: SpaceSpec['settings'], page: Record<string, unknown> = {}): SpaceSpec => ({
  name: 'Identity',
  permanentUrl: 'identity',
  settings,
  pages: [{ id: 'home', name: 'Home', slug: '', body: [], ...page }]
});

const shared = (spec: SpaceSpec) =>
  suggestSpace(authorSpace(spec)).filter(suggestion => suggestion.code === 'share-image-missing');

// Left out, the picture a link shows is the server's to choose — offered, never a warning: nothing is wrong.
describe('advice — the picture a shared link shows', () => {
  const { shareImage: _shareImage, ...noPicture } = IDENTITY;

  it('offers one for the pages anyone may open that name none, never the not-found page', () => {
    const [suggestion] = shared(space(noPicture));

    expect(suggestion.elementIds).toEqual(['home']);
    expect(suggestion.message).toMatch(/1 page anyone may open names no picture/u);
  });

  it('offers nothing when the site has one, every open page names its own, or none is open', () => {
    expect(shared(space(IDENTITY))).toEqual([]);
    expect(shared(space(noPicture, { seoTitle: 'Home', seoImage: '/og/home.png' }))).toEqual([]);
    expect(shared(space(noPicture, { access: { permissions: ['staff'] } }))).toEqual([]);
  });
});
