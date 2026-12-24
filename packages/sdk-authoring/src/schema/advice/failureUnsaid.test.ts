import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, suggestSpace, text } from '../../index';
import { IDENTITY } from '../tests/space';

import type { ElementSpec } from '../types';

const said = (provider: Parameters<typeof apiContainer>[0], ...words: ElementSpec[]) => {
  const { schema, style } = authorSpace({
    name: 'Insights',
    permanentUrl: 'insights',
    settings: IDENTITY,
    pages: [
      {
        id: 'insight',
        name: 'Insight',
        slug: 'insights/:slug',
        body: [apiContainer({ id: 'article', runtime: 'server', action: 'read-article', ...provider, children: words })]
      }
    ]
  });

  return suggestSpace({ schema, style }).filter(({ code }) => code === 'failure-unsaid');
};

const NOT_FOUND = { notFound: '{{ source.found == false }}' };

describe('a page that says "not found" of data that never arrived', () => {
  it('is said of a provider whose emptiness has words and whose failure has none', () => {
    expect(said(NOT_FOUND)).toMatchObject([{ elementIds: ['article'] }]);
    expect(said({}, text('Nothing yet.', { visible: 'article.isEmpty' }))).toHaveLength(1);
  });

  it('is not said once the failure has words, or the page is not drawn without it', () => {
    expect(said(NOT_FOUND, text('We could not load it.', { visible: 'article.hasError' }))).toEqual([]);
    expect(said({ ...NOT_FOUND, essential: true })).toEqual([]);
  });

  it('is not said of a provider whose emptiness the page does not mention', () => {
    expect(said({}, text({ from: 'article.title' }))).toEqual([]);
  });
});
