import type { Migration, MigrationPlace } from '../types';

/** A space's pages are written under `src/space/`: a `slug: '*'` anywhere else is the project's own. */
const SPACE = /^src\/space\//;

const CATCH_ALL = /\bslug\s*:\s*(['"`])\*\1/g;

/**
 * What a page is, is its `type` now, never its slug: the page of every address nothing else answers is
 * `type: 'notFound'`, with no slug. A page left at `slug: '*'` answers those addresses with a 200 (authoring warns,
 * `page-slug-catch-all`). One right answer, written where the space's pages are.
 */
export const notFoundPageType: Migration = {
  id: 'notFoundPageType',
  since: '0.39.29',
  scope: 'always',
  start:
    () =>
    ({ file, text }) => {
      if (!SPACE.test(file)) {
        return Promise.resolve([]);
      }

      const places: MigrationPlace[] = [...text.matchAll(CATCH_ALL)].map(match => ({
        line: text.slice(0, match.index).split('\n').length,
        what: "the 404 page is type: 'notFound', with no slug — a page at slug: '*' answers unknown addresses with a 200",
        edit: { start: match.index, end: match.index + match[0].length, text: "type: 'notFound'" }
      }));

      return Promise.resolve(places);
    }
};
