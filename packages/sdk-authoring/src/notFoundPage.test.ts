import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, container, heading } from './index';
import { IDENTITY } from './schema/tests/space';

import type { PageSpec, SpaceSpec } from './index';

const space = (pages: PageSpec[]): SpaceSpec => ({
  name: 'Not found',
  settings: IDENTITY,
  permanentUrl: 'not-found',
  layouts: [
    { id: 'site', body: [heading('Site', { id: 'site-title' }), container({ id: 'site-main', subType: 'main' })] }
  ],
  pages
});

const home: PageSpec = { id: 'home', name: 'Home', slug: '', layout: { id: 'site', slot: 'site-main' }, body: [] };

describe('the page for an address no page answers', () => {
  it('is a plain one in the home page’s layout when the space declares none, and said', () => {
    const { schema, suggestions } = authorSpace(space([home]));

    expect(schema.flat['plitzi-not-found'].attributes).toMatchObject({ pageType: 'notFound' });
    expect(schema.flat['plitzi-not-found'].attributes).toMatchObject({ layout: 'site', layoutContainer: 'site-main' });
    expect(suggestions).toMatchObject([{ code: 'not-found-page', elementIds: ['plitzi-not-found'] }]);
    expect(suggestions[0].message).toContain('in the layout "site"');
  });

  // Its content is its `main` when no layout says what it is drawn in: the space gets no landmark suggestion for a page
  // it did not write.
  it('draws its own main when the home page has no layout', () => {
    const { schema, suggestions } = authorSpace({
      name: 'Bare',
      settings: IDENTITY,
      permanentUrl: 'bare',
      pages: [{ id: 'home', name: 'Home', slug: '', body: [container({ subType: 'main' })] }]
    });

    expect(schema.flat['plitzi-not-found-body'].attributes).toMatchObject({ subType: 'main' });
    expect(suggestions.map(suggestion => suggestion.code)).toEqual(['not-found-page']);
  });

  // No page answers at home: a link there would lead to this page again, and was warned as a path no page answers.
  it('leads home only when a page answers there', () => {
    const withHome = authorSpace(space([home]));
    const withoutHome = authorSpace({
      name: 'Rooms',
      settings: IDENTITY,
      permanentUrl: 'rooms',
      pages: [{ id: 'room', name: 'Room', slug: 'rooms/:id', body: [container({ subType: 'main' })] }]
    });

    expect(withHome.schema.flat).toHaveProperty('plitzi-not-found-home');
    expect(withoutHome.schema.flat).not.toHaveProperty('plitzi-not-found-home');
    expect(withoutHome.warnings).toEqual([]);
  });

  it('is the space’s own when it declares one', () => {
    const notFound: PageSpec = {
      id: 'lost',
      name: 'Lost',
      type: 'notFound',
      layout: { id: 'site', slot: 'site-main' },
      body: [heading('Lost', { id: 'lost-title' })]
    };
    const { schema, suggestions } = authorSpace(space([home, notFound]));

    expect(schema.flat['plitzi-not-found']).toBeUndefined();
    expect(schema.flat.lost.attributes).toMatchObject({ pageType: 'notFound' });
    expect(suggestions).toEqual([]);
  });
});

describe('one page for the addresses nothing answers, per place', () => {
  const lost = (id: string, folder?: string): PageSpec => ({
    id,
    name: id,
    type: 'notFound',
    ...(folder ? { folder } : {}),
    body: [heading(id, { id: `${id}-title` })]
  });

  it('is refused twice in the space, naming both and the fix', () => {
    expect(() => authorSpace(space([home, lost('lost'), lost('gone')]))).toThrow(
      /Pages "lost" and "gone" each answer every address nothing else does in the space \(`type: 'notFound'`\)/
    );
  });

  it('is refused twice in one folder, and kept once in each folder and in the space', () => {
    const withDocs = (pages: PageSpec[]): SpaceSpec => ({
      ...space(pages),
      pageFolders: [{ id: 'docs' }, { id: 'blog' }]
    });

    expect(() => authorSpace(withDocs([home, lost('a', 'docs'), lost('b', 'docs')]))).toThrow(/in the folder "docs"/);
    const { schema } = authorSpace(
      withDocs([home, lost('lost'), lost('docs-lost', 'docs'), lost('blog-lost', 'blog')])
    );
    expect(['lost', 'docs-lost', 'blog-lost'].map(id => schema.flat[id].attributes.pageType)).toEqual([
      'notFound',
      'notFound',
      'notFound'
    ]);
  });
});

/** A server provider says when its answer means the address shows nothing: the page goes out with status 404. */
describe('a provider whose answer is "not found"', () => {
  const post = (fields: Record<string, unknown>) =>
    space([
      home,
      { id: 'lost', name: 'Lost', type: 'notFound', body: [] },
      {
        id: 'post',
        name: 'Post',
        slug: 'p/:slug',
        body: [apiContainer({ id: 'post-data', query: '/data/posts.json', ...fields })]
      }
    ]);

  it('is written on a server provider, as one expression against its answer', () => {
    const { schema, warnings } = authorSpace(post({ runtime: 'server', notFound: '{{ source.data.found == false }}' }));
    const byAddress = authorSpace(
      post({
        runtime: 'server',
        notFound: '{{ source.data|filter(p => p.slug == navigation.routeParams.slug)|length == 0 }}'
      })
    );

    expect(schema.flat['post-data'].attributes.notFound).toBe('{{ source.data.found == false }}');
    // Evaluated in full by the server: not held to what a rendered attribute resolves.
    expect([...warnings, ...byAddress.warnings]).toEqual([]);
  });

  // A file's record is under `data`: read at the root, every address of the page was a 404, or none was.
  it('is told where a file’s record is when it reads the answer at its root', () => {
    const { warnings } = authorSpace(post({ runtime: 'server', notFound: '{{ source.title is empty }}' }));

    expect(warnings).toEqual([
      expect.objectContaining({
        code: 'query-answer-path',
        elementId: 'post-data',
        message: expect.stringContaining('Read `source.data.title`') as string
      })
    ]);
  });

  it('is refused on a browser provider, whose answer arrives after the status was sent', () => {
    expect(() => authorSpace(post({ notFound: '{{ source.found == false }}' }))).toThrow(/not-found-in-browser/);
  });

  it('is refused when it is not one expression, since it would never be true', () => {
    expect(() => authorSpace(post({ runtime: 'server', notFound: 'true' }))).toThrow(/not-found-not-a-template/);
  });
});
