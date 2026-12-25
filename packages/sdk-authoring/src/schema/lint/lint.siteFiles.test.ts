import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, image, video } from '../../index';
import { IDENTITY } from '../tests/space';

import type { ElementSpec, SpaceSpec } from '../../index';

const FILES = new Set(['/assets/logo.png', '/plans.json']);
const siteFile = (address: string): boolean | undefined =>
  address.startsWith('/') ? FILES.has(address.split('?')[0]) : undefined;

const missing = (
  body: ElementSpec[],
  { settings, page, options }: { settings?: SpaceSpec['settings']; page?: object; options?: object } = {}
): string[] =>
  authorSpace(
    {
      name: 'Files',
      permanentUrl: 'files',
      settings: { ...IDENTITY, favicon: undefined, shareImage: '/assets/logo.png', ...settings },
      pages: [{ id: 'home', name: 'Home', slug: '', body, ...page }]
    },
    { siteFile, ...options }
  )
    .warnings.filter(({ code }) => code === 'site-file-missing')
    .map(({ message }) => message);

describe('lint — the files a space names', () => {
  it('finds nothing where the site has each of them, or nobody can tell', () => {
    expect(
      missing([
        image({ src: '/assets/logo.png?v=2', alt: 'Logo' }),
        image({ src: 'https://example.com/a.png', alt: 'Elsewhere' }),
        apiContainer({ id: 'plans', query: '/plans.json', children: [] })
      ])
    ).toEqual([]);
    expect(missing([image({ src: '/gone.png', alt: 'Gone' })], { options: { siteFile: undefined } })).toEqual([]);
  });

  it('site-file-missing — the icon and the shared picture, which no page shows broken', () => {
    const said = missing([], { settings: { favicon: '/Favicon.svg', shareImage: '/og.png' } });

    expect(said).toHaveLength(2);
    expect(said[0]).toContain('`settings.favicon` names `/Favicon.svg`');
    expect(said[1]).toContain('Add it as `public/og.png`');
  });

  it('site-file-missing — a page’s own picture, an image, a video and the file a provider reads', () => {
    const said = missing(
      [
        image({ id: 'hero', src: '/hero.jpg', alt: 'Hero' }),
        video({ id: 'tour', src: '/tour.mp4', poster: '/assets/logo.png' }),
        apiContainer({ id: 'feed', query: '/feed.json', children: [] })
      ],
      { page: { seoImage: '/home.png' } }
    );

    expect(said.map(message => /names `([^`]+)`/.exec(message)?.[1])).toEqual([
      '/home.png',
      '/hero.jpg',
      '/tour.mp4',
      '/feed.json'
    ]);
  });

  it('leaves the project’s own data to `data-file-missing`, and a bound picture to its data', () => {
    expect(
      missing(
        [
          apiContainer({
            id: 'feed',
            runtime: 'server',
            query: '/data/feed.json',
            children: [image({ id: 'photo', src: '/sample.jpg', alt: '', bind: { src: 'feed.data.photo' } })]
          })
        ],
        { options: { serverData: () => ({ photo: '/assets/logo.png' }) } }
      )
    ).toEqual([]);
  });
});
