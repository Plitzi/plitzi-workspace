import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, lintSpace, text } from '../../index';
import { IDENTITY } from '../tests/space';

const said = (from: string, source: { query?: string; action?: string }) => {
  const { schema, style } = authorSpace({
    name: 'Insights',
    settings: IDENTITY,
    permanentUrl: 'insights',
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '',
        body: [apiContainer({ id: 'article', runtime: 'server', ...source, children: [text({ id: 'title', from })] })]
      }
    ]
  });

  return lintSpace({ schema, style }).warnings.filter(({ code }) => code === 'query-answer-path');
};

const FILE = { query: '/data/article.json' };

describe('lintSpace / what a query answers', () => {
  it('query-answer-path — a field of the answer read at the provider’s root', () => {
    expect(said('article.title', FILE)).toEqual([
      expect.objectContaining({
        elementId: 'title',
        message: expect.stringContaining('`apiContainer_article.data.title`') as string
      })
    ]);
  });

  it('is not said of the answer itself, of its state, or of an action, which answers at the root', () => {
    expect(said('article.data.title', FILE)).toEqual([]);
    expect(said('article.errorMessage', FILE)).toEqual([]);
    expect(said('article.status', FILE)).toEqual([]);
    expect(said('article.title', { action: 'read-article' })).toEqual([]);
  });
});
