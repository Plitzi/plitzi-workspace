import { describe, expect, it } from 'vitest';

import { container, heading, image, text } from '../../elements';
import { pageFamily } from '../pageFamily';
import { authorSpace } from '../space';
import { codesOf, page, space } from './tests/advice';

import type { ElementSpec, PageSpec } from '../types';

/** A post as an agent writes one by hand, page after page: the same structure, its own words and picture. */
const post = (slug: string, folder = 'posts'): PageSpec => ({
  id: slug,
  name: slug,
  slug: `${folder}/${slug}`,
  body: postBody(slug)
});

const postBody = (slug: string): ElementSpec[] => [
  container({
    class: 'card',
    children: [
      heading({ content: `About ${slug}` }),
      image({ src: `/images/${slug}.webp`, alt: slug, width: 1200, height: 630 }),
      text({ content: `What ${slug} is about, in a paragraph of its own.` })
    ]
  })
];

describe('suggestions — pages of one shape', () => {
  // Ten posts written as ten pages: a page of one record, copied by hand for every new one.
  it('pages-of-one-shape', () => {
    const suggestions = authorSpace(
      space([page('home', []), ...['first', 'second', 'third'].map(slug => post(slug))])
    ).suggestions;
    const said = suggestions.find(suggestion => suggestion.code === 'pages-of-one-shape');

    expect(said?.elementIds).toEqual(['first', 'second', 'third']);
    expect(said?.message).toContain('3 pages under /posts/');
    expect(said?.message).toContain('`/posts/:slug`');
    expect(said?.message).toContain('`/data/posts.json`');
    expect(said?.message).toContain('`detail-page` recipe');
    // Said once, of the pages whole: not again as a component for the card each of them holds.
    expect(suggestions.map(suggestion => suggestion.code)).not.toContain('repeated-shape');
  });

  // Home, about and pricing alike are a site's pages, not records: they answer at the top level, in no folder.
  it('leaves pages of the top level alone, alike or not', () => {
    const codes = codesOf(
      space(
        ['home', 'about', 'pricing'].map(id => ({ id, name: id, slug: id === 'home' ? '' : id, body: postBody(id) }))
      )
    );

    expect(codes).not.toContain('pages-of-one-shape');
  });

  it('leaves alone pages that say the same, two pages, and pages that already take the record from the address', () => {
    const same = ['a', 'b', 'c'].map(slug => ({ ...post(slug), body: postBody('same') }));
    expect(codesOf(space([page('home', []), ...same]))).not.toContain('pages-of-one-shape');

    expect(codesOf(space([page('home', []), post('first'), post('second')]))).not.toContain('pages-of-one-shape');

    const detail: PageSpec = { id: 'post', name: 'Post', slug: 'posts/:slug', body: postBody('any') };
    expect(codesOf(space([page('home', []), detail]))).not.toContain('pages-of-one-shape');
  });

  // A family is the way the docs give for pages an author writes: what they share is written once already.
  it('leaves a page family alone', () => {
    const family = pageFamily({ folder: 'docs', body: entry => postBody(entry.id) }, [
      { id: 'one', title: 'One', slug: 'one' },
      { id: 'two', title: 'Two', slug: 'two' },
      { id: 'three', title: 'Three', slug: 'three' }
    ]);
    const codes = codesOf(space([page('home', []), ...family], { pageFolders: [{ id: 'docs', name: 'Docs' }] }));

    expect(codes).not.toContain('pages-of-one-shape');
  });
});

describe('suggestions — the same sections on many pages', () => {
  // Twelve service pages at the top level, each written with the same sections in its own words: said as one kind of
  // page, not once a section — 68 suggestions on one space, each a part of the same thing to do.
  const service = (id: string): PageSpec => ({
    id,
    name: id,
    slug: id,
    body: [
      container({
        id: `${id}-do`,
        children: [heading({ content: `What ${id} does` }), text({ content: `${id}, in a line.` }), text(`More ${id}.`)]
      }),
      container({
        id: `${id}-faq`,
        children: [
          heading({ content: `${id} questions` }),
          container({ children: [text(`Is ${id} for me?`), text('Yes.')] }),
          container({ children: [text(`How long does ${id} take?`), text('Weeks.')] })
        ]
      })
    ]
  });

  it('says the sections of one kind of page once, naming the pages', () => {
    const suggestions = authorSpace(
      space([page('home', []), ...['audit', 'build', 'train', 'run'].map(service)])
    ).suggestions.filter(suggestion => suggestion.code === 'repeated-shape');

    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].message).toContain(
      '4 pages ("audit", "build", "train" and 1 more) carry the same 2 sections'
    );
    expect(suggestions[0].message).toContain('`detail-page`');
    expect(suggestions[0].elementIds).toEqual(expect.arrayContaining(['audit-do', 'run-do', 'audit-faq', 'run-faq']));
  });
});
