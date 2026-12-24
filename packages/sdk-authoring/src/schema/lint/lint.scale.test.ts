import { describe, expect, it } from 'vitest';

import { apiContainer, authorSpace, lintSpace } from '../../index';
import { IDENTITY } from '../tests/space';

/**
 * The CPU the cheapest of a few lints of a page of so many server providers takes. This thread's own, not the clock's:
 * beside every other package's tests the clock counts the waiting too, and it is not the linter's.
 */
const lintTime = (providers: number): number => {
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
        body: Array.from({ length: providers }, (_, index) =>
          apiContainer({ id: `feed-${String(index)}`, runtime: 'server', action: 'feed' })
        )
      }
    ]
  });

  return Math.min(
    ...Array.from({ length: 4 }, () => {
      const started = process.threadCpuUsage();
      lintSpace({ schema, style });

      return process.threadCpuUsage(started).user;
    })
  );
};

/**
 * How the linter grows with a space: the builder's Space Issues, the MCP and the publish gate lint the whole document on
 * every change. A walk of every element made for each element linted — the server elements, asked of each in turn — took
 * the platform's website, thousands of elements, from 155 ms to five seconds.
 */
describe('lintSpace / a large space', () => {
  // The growth, not the seconds: those are the machine's, and beside the other packages' tests they were six of them.
  it('takes about four times as long for four times the providers, never sixteen', () => {
    lintTime(100);

    expect(lintTime(3000) / lintTime(750)).toBeLessThan(9);
  }, 60_000);
});
