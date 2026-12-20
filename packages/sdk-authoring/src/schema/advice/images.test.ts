import { describe, expect, it } from 'vitest';

import { authorSpace, component, container, heading, image, list, styles } from '../../index';

import type { ElementSpec, SpaceSpec } from '../../index';

const thumb = styles('thumb', { css: { desktop: { width: '96px', height: '96px' } } });
const framed = styles('framed', { css: { desktop: { 'aspect-ratio': '16 / 9' } } });
const filling = styles('filling', { css: { desktop: { position: 'absolute', width: '100%', height: '100%' } } });
const autoHeight = styles('autoHeight', { css: { desktop: { width: '100%', height: 'auto' } } });

/** A picture with room kept, as a page draws a plain one. */
const photo = (id: string, more: Parameters<typeof image>[0] = {}): ElementSpec =>
  image({ id, src: `/${id}.jpg`, alt: id, width: 1600, height: 1000, ...more });

const space = (pages: Record<string, ElementSpec[]>, extra: Partial<SpaceSpec> = {}): SpaceSpec => ({
  name: 'Gallery',
  permanentUrl: 'gallery',
  classes: { thumb, framed, filling, autoHeight },
  pages: Object.entries(pages).map(([id, body], index) => ({
    id,
    name: id,
    slug: index === 0 ? '' : id,
    ...(index === 0 ? { isDefault: true } : {}),
    body: [container({ id: `${id}-main`, subType: 'main', children: body })]
  })),
  ...extra
});

const offered = (spec: SpaceSpec, code: string) =>
  authorSpace(spec).suggestions.filter(suggestion => suggestion.code === code);

describe('first-image-not-prioritized, a suggestion', () => {
  it('offers the first picture a page draws when nothing on it is asked for first', () => {
    const found = offered(
      space({ home: [photo('hero'), photo('second', { loadMode: 'lazy' })] }),
      'first-image-not-prioritized'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['hero']]);
    expect(found[0].message).toContain("fetchPriority: 'high'");
  });

  it('says a lazy one waits for the layout, and to load it eagerly', () => {
    const [found] = offered(space({ home: [photo('hero', { loadMode: 'lazy' })] }), 'first-image-not-prioritized');

    expect(found.message).toContain("loadMode: 'eager'");
  });

  it('leaves a page that asks for a picture first, whichever it is', () => {
    expect(
      offered(
        space({ home: [photo('logo-strip'), photo('hero', { fetchPriority: 'high' })] }),
        'first-image-not-prioritized'
      )
    ).toEqual([]);
  });

  it('skips avatars, icons, vectors and what starts hidden, and takes the first sizeable picture after them', () => {
    const found = offered(
      space({
        home: [
          container({
            id: 'opening',
            children: [
              image({ id: 'avatar', src: '/me.jpg', alt: 'Me', width: 44, height: 44 }),
              image({ id: 'thumbnail', src: '/t.jpg', alt: 'T', class: thumb }),
              image({ id: 'logo', src: '/logo.svg', alt: 'Logo' }),
              container({ id: 'dialog', visible: false, children: [photo('in-dialog')] }),
              photo('hero')
            ]
          })
        ]
      }),
      'first-image-not-prioritized'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['hero']]);
  });

  // A hero of words alone: the first picture was a team's photo seven sections down, and it was told to load first.
  it('looks for it only in the block the page opens with, past the wrappers around the page', () => {
    const page = (lead: ElementSpec[]) =>
      space({
        home: [
          container({
            id: 'main',
            children: [
              container({ id: 'hero', children: [heading('Words alone'), ...lead] }),
              container({ id: 'team', children: [photo('team-photo')] })
            ]
          })
        ]
      });

    expect(offered(page([]), 'first-image-not-prioritized')).toEqual([]);
    expect(offered(page([]), 'images-not-lazy').map(suggestion => suggestion.elementIds)).toEqual([['team-photo']]);
    expect(offered(page([photo('hero-photo')]), 'first-image-not-prioritized').map(s => s.elementIds)).toEqual([
      ['hero-photo']
    ]);
  });

  it('leaves a first picture drawn in a list’s rows: only the first row is above the fold', () => {
    expect(
      offered(
        space({ home: [list({ id: 'grid', items: [{ src: '/a.jpg' }], children: [photo('cover')] })] }),
        'first-image-not-prioritized'
      )
    ).toEqual([]);
  });

  it('says a component’s picture once, however many pages place it first', () => {
    const spec = space(
      { home: [component('banner', { id: 'banner-home' })], about: [component('banner', { id: 'banner-about' })] },
      { components: [{ id: 'banner', root: container({ id: 'banner-root', children: [photo('banner-photo')] }) }] }
    );

    expect(offered(spec, 'first-image-not-prioritized').map(suggestion => suggestion.elementIds)).toEqual([
      ['banner-photo']
    ]);
  });
});

describe('images-not-lazy, a suggestion', () => {
  it('names the pictures after the first left on auto, once a page, and leaves those said lazy or eager', () => {
    const found = offered(
      space({
        home: [
          photo('hero', { fetchPriority: 'high' }),
          photo('story'),
          photo('chosen', { loadMode: 'eager' }),
          photo('waits', { loadMode: 'lazy' }),
          photo('closing')
        ]
      }),
      'images-not-lazy'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['story', 'closing']]);
    expect(found[0].message).toContain("loadMode: 'lazy'");
  });

  it('names a list’s pictures after the first, said to be once a row, and never an avatar', () => {
    const found = offered(
      space({
        home: [
          photo('hero', { fetchPriority: 'high' }),
          list({
            id: 'rows',
            items: [{ src: '/a.jpg' }],
            children: [
              container({
                id: 'row',
                children: [
                  photo('row-cover'),
                  image({ id: 'row-avatar', src: '/me.jpg', alt: '', width: 22, height: 22 })
                ]
              })
            ]
          })
        ]
      }),
      'images-not-lazy'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['row-cover']]);
    expect(found[0].message).toContain('once a row');
  });

  it('says nothing of a page with one picture', () => {
    expect(offered(space({ home: [photo('hero', { fetchPriority: 'high' })] }), 'images-not-lazy')).toEqual([]);
  });

  it('never tells a picture to wait on one page when another page draws it first', () => {
    const spec = space(
      {
        home: [photo('hero', { fetchPriority: 'high' }), component('banner', { id: 'banner-home' })],
        about: [component('banner', { id: 'banner-about' })]
      },
      { components: [{ id: 'banner', root: container({ id: 'banner-root', children: [photo('banner-photo')] }) }] }
    );

    expect(offered(spec, 'images-not-lazy')).toEqual([]);
  });
});

describe('image-without-size, a suggestion', () => {
  it('offers a picture with no width and height of its own and no class holding its box', () => {
    const found = offered(
      space({
        home: [
          image({ id: 'loose', src: '/a.jpg', alt: 'A', fetchPriority: 'high' }),
          image({ id: 'half', src: '/b.jpg', alt: 'B', width: 1200, loadMode: 'lazy' }),
          image({ id: 'ratio', src: '/c.jpg', alt: 'C', class: framed, loadMode: 'lazy' }),
          image({ id: 'boxed', src: '/d.jpg', alt: 'D', class: thumb }),
          image({ id: 'vector', src: '/e.svg', alt: 'E' }),
          image({ id: 'fills', src: '/f.jpg', alt: 'F', class: filling, loadMode: 'lazy' }),
          image({ id: 'auto', src: '/g.jpg', alt: 'G', class: autoHeight, loadMode: 'lazy' }),
          photo('sized', { loadMode: 'lazy' })
        ]
      }),
      'image-without-size'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['loose'], ['half'], ['auto']]);
    expect(found[0].message).toContain('aspect-ratio');
  });
});

describe('image-default-width, a suggestion', () => {
  const phoneWide = styles('phoneWide', { css: { mobile: { width: '100%' } } });
  const natural = styles('natural', { css: { desktop: { width: 'auto' } } });

  it('offers a picture no class gives a width at any width: it is drawn a 140px thumbnail', () => {
    const found = offered(
      space(
        {
          home: [
            photo('bare'),
            image({ id: 'attributes-only', src: '/a.jpg', alt: 'A', width: 1600, height: 1000 }),
            image({ id: 'vector', src: '/b.svg', alt: 'B' }),
            image({ id: 'thumb', src: '/c.jpg', alt: 'C', class: thumb }),
            image({ id: 'fills', src: '/d.jpg', alt: 'D', class: autoHeight }),
            image({ id: 'phone', src: '/e.jpg', alt: 'E', class: phoneWide }),
            image({ id: 'own-size', src: '/f.jpg', alt: 'F', class: natural }),
            image({ id: 'own-css', src: '/g.jpg', alt: 'G', css: { width: '100%' } })
          ]
        },
        { classes: { thumb, framed, filling, autoHeight, phoneWide, natural } }
      ),
      'image-default-width'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['bare'], ['attributes-only'], ['vector']]);
    expect(found[0].message).toContain("140px wide, a thumbnail — its `width` attribute is the picture's ratio");
    expect(found[0].message).toContain("`width: '100%'` to fill where it sits");
  });
});
