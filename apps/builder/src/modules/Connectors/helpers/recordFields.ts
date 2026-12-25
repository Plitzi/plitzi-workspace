import type { ConnectorManifestDraft, ConnectorSampleField } from '@plitzi/sdk-shared';

/** What one read of an address can be tried without: a value of the page's address, which only a visit has. */
const ASKS_THE_PAGE = /\{\{[^}]*\b(?:routeParams|queryParams)\b/;
const ASKS_A_COLLECTION = /\{\{\s*resource\b/;

/** The read endpoints whose records can be looked at from here, by name. */
export const readableEndpoints = (manifest: ConnectorManifestDraft): string[] =>
  Object.entries(manifest.endpoints.read)
    .filter(([, endpoint]) => !ASKS_THE_PAGE.test(JSON.stringify(endpoint)))
    .map(([name]) => name);

/** Whether an endpoint reads the collection each element names, so one has to be named to try it. */
export const asksCollection = (manifest: ConnectorManifestDraft, endpoint: string): boolean =>
  ASKS_A_COLLECTION.test(JSON.stringify(manifest.endpoints.read[endpoint] ?? {}));

/** The fields to choose among: the ones already chosen, then the ones seen that are not. */
export const fieldsToChoose = (
  fields: ConnectorManifestDraft['fields'],
  seen: readonly ConnectorSampleField[]
): ConnectorSampleField[] => {
  const chosen = Object.entries(fields ?? {}).map(([name, type]): ConnectorSampleField => ({
    name,
    type,
    sample: seen.find(field => field.name === name)?.sample ?? ''
  }));

  return [...chosen, ...seen.filter(field => !Object.hasOwn(fields ?? {}, field.name))];
};

/** What is read of another collection joins what was seen, and what is read again takes its place. */
export const joinSeen = (
  seen: readonly ConnectorSampleField[],
  read: readonly ConnectorSampleField[]
): ConnectorSampleField[] => {
  const names = new Set(read.map(field => field.name));

  return [...seen.filter(field => !names.has(field.name)), ...read];
};
