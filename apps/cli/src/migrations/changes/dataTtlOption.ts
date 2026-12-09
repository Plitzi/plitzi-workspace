import type { Migration, MigrationPlace } from '../types';

/** Only in a file that imports the server: a project's own `draftDataTtlMs` is not the server's option. */
const importsServer = (text: string): boolean => /from\s*['"]@plitzi\/sdk-server(\/[\w/-]+)?['"]/.test(text);

const everyWord = /\bdraftDataTtlMs\b/g;

/**
 * The server's `cache.draftDataTtlMs` is `cache.dataTtlMs`: a page drawn with its server providers' data is kept only
 * that long in every environment now, a published one too, and 15 s by default where it was 5. A rename with no alias,
 * written where the file imports `@plitzi/sdk-server`; a value set keeps its meaning, now for every environment.
 */
export const dataTtlOption: Migration = {
  id: 'dataTtlOption',
  since: '0.39.42',
  scope: 'always',
  start:
    () =>
    ({ text }) => {
      if (!importsServer(text)) {
        return Promise.resolve([]);
      }

      const places: MigrationPlace[] = [...text.matchAll(everyWord)].map(match => ({
        line: text.slice(0, match.index).split('\n').length,
        what: 'cache.draftDataTtlMs of @plitzi/sdk-server is cache.dataTtlMs, for published pages too — renamed with no alias',
        edit: { start: match.index, end: match.index + 'draftDataTtlMs'.length, text: 'dataTtlMs' }
      }));

      return Promise.resolve(places);
    }
};
