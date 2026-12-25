import type { ConnectorManifest, ConnectorRecord } from './types';

/**
 * A record as whoever is outside the server may have it: its `id`, and of its values those the manifest's `fields`
 * names. A manifest without `fields` sends every one; `{}` sends none.
 *
 * The one thing that decides what of a record leaves the server. What a page binds never does (`projection.ts`): a list
 * read whole, a field chosen at run time and a plugin's own read name no field, so none could be told apart there.
 */
export const publicRecord = (manifest: Pick<ConnectorManifest, 'fields'>, record: ConnectorRecord): ConnectorRecord => {
  const { fields } = manifest;
  if (!fields) {
    return record;
  }

  return {
    ...record,
    values: Object.fromEntries(Object.entries(record.values).filter(([name]) => Object.hasOwn(fields, name)))
  };
};
