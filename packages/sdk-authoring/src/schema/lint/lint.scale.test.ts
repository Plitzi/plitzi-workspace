import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, lintSpace } from '../../index';
import { IDENTITY } from '../tests/space';

/**
 * How the linter grows with a space: the builder's Space Issues, the MCP and the publish gate lint the whole document on
 * every change. A walk of every element made for each element linted — the server elements, asked of each in turn — took
 * the platform's website, thousands of elements, from 155 ms to five seconds.
 */
describe('lintSpace / a large space', () => {
  it('lints a page of three thousand server providers in well under a second', () => {
    const { schema, style } = authorSpace({
      name: 'Many',
      settings: IDENTITY,
      permanentUrl: 'many',
      pages: [
        {
          id: 'home',
          name: 'Home',
          slug: '',
          isDefault: true,
          body: Array.from({ length: 3000 }, (_, index) =>
            apiContainer({ id: `feed-${String(index)}`, runtime: 'server', action: 'feed' })
          )
        }
      ]
    });

    const started = performance.now();
    lintSpace({ schema, style });

    expect(performance.now() - started).toBeLessThan(1000);
  });
});
