import { describe, expect, it } from 'vitest';

import { heading } from '../../elements';
import { authorSpace } from '../space';
import { page, space } from './tests/advice';

import type { PageSpec } from '../types';

const folders = [{ id: 'insights', name: 'Insights', slug: 'insights' }];

const said = (pages: PageSpec[], pageFolders = folders) =>
  authorSpace({ ...space([page('home', []), ...pages]), pageFolders }).suggestions.filter(
    suggestion => suggestion.code === 'folder-index'
  );

const filed = (id: string, slug: string, folder?: string): PageSpec => ({
  id,
  name: id,
  slug,
  ...(folder ? { folder } : {}),
  body: [heading({ content: id })]
});

describe('suggestions — the page at a folder’s own address', () => {
  it('says a page beside the folder that answers at its address', () => {
    const [suggestion, ...more] = said([filed('all', 'insights'), filed('one', ':slug', 'insights')]);

    expect(more).toEqual([]);
    expect(suggestion.elementIds).toEqual(['all']);
    expect(suggestion.message).toContain("`folder: 'insights', slug: ''`");
  });

  it('says a page in the folder that repeats its slug, with nothing at the folder’s address', () => {
    const [suggestion] = said([filed('all', 'insights', 'insights'), filed('one', ':slug', 'insights')]);

    expect(suggestion.message).toContain('/insights/insights');
    expect(suggestion.message).toContain("`slug: ''`");
  });

  it('says a folder of records with nothing at its own address', () => {
    const [suggestion, ...more] = said([filed('one', ':slug', 'insights')]);

    expect(more).toEqual([]);
    expect(suggestion.elementIds).toEqual(['one']);
    expect(suggestion.message).toContain('/insights is a 404');
    expect(suggestion.message).toContain("`folder: 'insights', slug: ''`");
  });

  it('says nothing of a folder with its index, of one of plain pages, or of one that only groups', () => {
    expect(said([filed('all', '', 'insights'), filed('one', ':slug', 'insights')])).toEqual([]);
    expect(said([filed('all', '', 'insights'), filed('again', 'insights', 'insights')])).toEqual([]);
    expect(said([filed('terms', 'terms', 'insights')])).toEqual([]);
    expect(said([filed('one', 'one', 'insights')], [{ id: 'insights', name: 'Insights', slug: '' }])).toEqual([]);
  });
});
