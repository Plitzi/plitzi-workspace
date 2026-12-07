import { describe, expect, it } from 'vitest';

import { authorSpace, component, container, image, list, styles, text } from '../../index';

import type { ElementSpec, SpaceSpec } from '../../index';

const thumb = styles('thumb', { css: { desktop: { width: '96px', height: '96px' } } });
const card = styles('card', { css: { desktop: { width: '320px' }, mobile: { width: '100%' } } });
const framed = styles('framed', { css: { desktop: { 'aspect-ratio': '16 / 9' } } });
const small = styles('small', { css: { desktop: { width: '320px' }, mobile: { width: '160px' } } });
const filling = styles('filling', { css: { desktop: { position: 'absolute', width: '100%', height: '100%' } } });
const autoHeight = styles('autoHeight', { css: { desktop: { width: '100%', height: 'auto' } } });

/** A picture with room kept, as a page draws a plain one. */
const photo = (id: string, more: Parameters<typeof image>[0] = {}): ElementSpec =>
  image({ id, src: `/${id}.jpg`, alt: id, width: 1600, height: 1000, ...more });

const space = (pages: Record<string, ElementSpec[]>, extra: Partial<SpaceSpec> = {}): SpaceSpec => ({
  name: 'Gallery',
  permanentUrl: 'gallery',
  classes: { thumb, card, framed, small, filling, autoHeight },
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
          image({ id: 'avatar', src: '/me.jpg', alt: 'Me', width: 44, height: 44 }),
          image({ id: 'thumbnail', src: '/t.jpg', alt: 'T', class: thumb }),
          image({ id: 'logo', src: '/logo.svg', alt: 'Logo' }),
          container({ id: 'dialog', visible: false, children: [photo('in-dialog')] }),
          photo('hero')
        ]
      }),
      'first-image-not-prioritized'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['hero']]);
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

describe('image-sizes-default, a suggestion', () => {
  it('offers the width its class draws it at, and the phone’s when a mobile rule sets another', () => {
    const found = offered(
      space({
        home: [
          photo('hero', { fetchPriority: 'high' }),
          photo('fixed', { class: thumb, loadMode: 'lazy' }),
          photo('narrower', { class: small, loadMode: 'lazy' }),
          photo('fluid-on-phone', { class: card, loadMode: 'lazy' })
        ]
      }),
      'image-sizes-default'
    );

    expect(found.map(suggestion => suggestion.elementIds[0])).toEqual(['fixed', 'narrower', 'fluid-on-phone']);
    expect(found[0].message).toContain("sizes: '96px'");
    expect(found[1].message).toContain("sizes: '(max-width: 48rem) 160px, 320px'");
    expect(found[2].message).toContain("sizes: '(max-width: 48rem) 100vw, 320px'");
  });

  it('says the pictures that should say the same sizes once, whatever pages draw them', () => {
    const avatar = (id: string) => image({ id, src: `/${id}.jpg`, alt: id, class: thumb, width: 96, height: 96 });
    const found = offered(
      space({ home: [photo('hero', { fetchPriority: 'high' }), avatar('a')], about: [avatar('b'), avatar('c')] }),
      'image-sizes-default'
    );

    expect(found.map(suggestion => suggestion.elementIds)).toEqual([['a', 'b', 'c']]);
    expect(found[0].message).toContain("Give each `sizes: '96px'`");
  });

  it('leaves one that says its sizes, one kept as it is, and one with no fixed width', () => {
    expect(
      offered(
        space({
          home: [
            photo('hero', { fetchPriority: 'high', class: framed }),
            photo('said', { class: thumb, sizes: '96px', loadMode: 'lazy' }),
            photo('kept', { class: thumb, resize: false, loadMode: 'lazy' }),
            text('Done', { id: 'done' })
          ]
        }),
        'image-sizes-default'
      )
    ).toEqual([]);
  });
});
