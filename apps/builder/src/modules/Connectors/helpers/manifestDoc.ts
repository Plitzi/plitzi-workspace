import type { ConnectorPagination } from '@plitzi/sdk-shared';

export type PaginationDoc = {
  value: ConnectorPagination;
  label: string;
  description: string;
};

/**
 * What each paging style means in the provider's own terms.
 *
 * The names come from the CMS vendors, not from Plitzi, and "offset" versus "page" is the single choice most likely
 * to be picked wrong — both look like paging, and getting it backwards returns the first window forever. The
 * descriptions name the token each style makes available so the choice and the query template stay connected.
 */
export const paginationDocs: PaginationDoc[] = [
  {
    value: 'offset',
    label: 'Offset',
    description:
      'The provider skips N records. Use {{offset}} and {{limit}} in the query — Strapi, Directus, Contentful.'
  },
  {
    value: 'page',
    label: 'Page number',
    description: 'The provider counts pages from 1. Use {{page}} and {{limit}} in the query — WordPress, Ghost.'
  },
  {
    value: 'cursor',
    label: 'Cursor',
    description:
      'The provider returns a token for the next page. Use {{cursor}}. Visitors can only move page by page, not jump to one.'
  }
];

/**
 * One line per manifest field, in the terms of the thing being described rather than the JSON key.
 *
 * These are the questions an author actually has — "where do the records live in the response?" — and answering them
 * in the panel is the difference between the basic editor being usable and being a prettier JSON editor.
 */
export const fieldDocs = {
  baseUrl: 'The address of the CMS, e.g. https://cms.example.com. Every path below is added to it.',
  credential:
    'The secret this connector signs in with. It is stored encrypted and only read on the server. The manifest only contains its name.',
  authIn: 'Whether the credential is sent as a header or as a query parameter.',
  authName: 'The header or parameter name, e.g. Authorization.',
  authValue: 'The value to send. Write the secret as {{credential.token}}, and never paste the token itself.',
  headers: 'Extra headers sent with every request. Values accept the same tokens.',
  method: 'HTTP method this endpoint expects. Reading is usually GET; a search endpoint often takes POST.',
  path: 'The path added to the base URL, with {{resource}} where the collection name goes, e.g. /api/{{resource}}.',
  listQuery: 'Query parameters sent with every read. This is where paging tokens go, e.g. limit = {{limit}}.',
  writeQuery: 'Query parameters sent with this write.',
  endpointHeaders: 'Headers for this endpoint only, added to the connection headers.',
  itemsPath: 'Where the list of records is in the response, e.g. data. Leave empty if the response is the list itself.',
  totalPath:
    'Where the total number of records is, e.g. meta.pagination.total. Without it, a pager can only offer Next and Previous.',
  idPath: 'Where the id of each record is, relative to the record. Defaults to id.',
  valuesPath: 'Where the fields of each record are, relative to the record. Use . if they are in the record itself.',
  operators:
    'How this provider writes each comparison. The element chooses an operator by name, and this template turns it into a query parameter.',
  fields:
    'Which fields of each record leave the server. It holds for every collection this connector reads, whatever a page does with them.',
  mediaBaseUrl:
    'Host to add to the relative image and file URLs that the CMS returns. Only keys ending in url, src or href are changed.',
  writeBodyPath: 'Key to wrap the submitted values in, e.g. data. Leave empty to send them at the root.'
} as const;
