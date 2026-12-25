import type { Migration, MigrationPlace } from '../types';

/** A connector's manifest, in TypeScript or in the JSON a project made from a space keeps: an API and its endpoints. */
const isManifest = (text: string): boolean =>
  /\bbaseUrl["']?\s*:/.test(text) && /\bendpoints["']?\s*:/.test(text) && /\bread["']?\s*:/.test(text);

/**
 * A connector's `fields` is what its pages receive: a field it leaves out no longer reaches the browser, where before
 * the list only gave each its type. Which fields a visitor may read is the author's, so each place is said and none
 * written.
 */
export const connectorFields: Migration = {
  id: 'connectorFields',
  since: '0.40.22',
  scope: 'until-upgraded',
  start:
    () =>
    ({ text }) => {
      const places: MigrationPlace[] = isManifest(text)
        ? [...text.matchAll(/["']?\bfields["']?\s*:\s*\{/g)].map(match => ({
            line: text.slice(0, match.index).split('\n').length,
            what: 'a connector sends its pages only the fields `fields` names: add the ones a page reads and it leaves out, or remove `fields` to send every field of each record'
          }))
        : [];

      return Promise.resolve(places);
    }
};
