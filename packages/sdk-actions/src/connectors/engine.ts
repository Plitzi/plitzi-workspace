import { fetchOutbound } from '@plitzi/sdk-kernel/outbound';
import { BODYLESS_METHODS, DEFAULT_READ_ENDPOINT, EMPTY_RESPONSE_METHODS } from '@plitzi/sdk-shared/connectors';
import { processTwig } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { getByPath } from './getByPath';

import type {
  ConnectorCredential,
  ConnectorFilter,
  ConnectorManifest,
  ConnectorPageInfo,
  ConnectorQuery,
  ConnectorRecord,
  ConnectorResponseMapping,
  ConnectorResult
} from './types';
import type { OutboundOptions } from '@plitzi/sdk-kernel/outbound';

/** Everything that describes the connection rather than one call: the same for every endpoint the manifest holds. */
type ConnectorConnection = Omit<ConnectorManifest, 'endpoints'>;

const DEFAULT_LIMIT = 10;

/** The provider answered a read, and not with records. */
export class ConnectorAnswerError extends Error {
  readonly status: number;
  readonly path: string;

  constructor(connectorId: string, status: number, path: string) {
    super(`Connector ${connectorId} responded ${String(status)} for ${path}`);
    this.name = new.target.name;
    this.status = status;
    this.path = path;
  }
}

export type FetchConnectorOptions = {
  manifest: ConnectorManifest;
  /** Which read endpoint to execute. Defaults to `list`, the one an element addresses when it names none. */
  endpoint?: string;
  credential?: ConnectorCredential;
  query?: ConnectorQuery;
  /** Injected so tests — and a future edge runtime — can supply their own transport. */
  fetchImpl?: typeof fetch;
  /** The deployment's own origins on its network a manifest may name (`outbound.privateOrigins`). */
  outbound?: OutboundOptions;
};

export type WriteConnectorOptions = {
  manifest: ConnectorManifest;
  credential?: ConnectorCredential;
  /** Name of the write endpoint to execute, as declared in the manifest. */
  action: string;
  resource?: string;
  recordId?: string;
  values?: Record<string, unknown>;
  fetchImpl?: typeof fetch;
  /** The deployment's own origins on its network a manifest may name (`outbound.privateOrigins`). */
  outbound?: OutboundOptions;
};

/** Only scalars can become a URL fragment, a header or a record key. Anything else is treated as absent. */
const toScalar = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return undefined;
};

const render = (template: string, variables: Record<string, unknown>): string =>
  toScalar(processTwig(template, variables)) ?? '';

const renderEntries = (entries: Record<string, string>, variables: Record<string, unknown>) =>
  Object.entries(entries).reduce<Record<string, string>>((acum, [key, template]) => {
    const value = render(template, variables);
    // An unresolved token means the caller did not supply that input; sending the raw parameter would filter on a
    // literal "{{...}}" and silently return the wrong window of data.
    if (value !== '' && !value.includes('{{')) {
      acum[key] = value;
    }

    return acum;
  }, {});

const isTemplate = (value: unknown): value is string => typeof value === 'string' && value.includes('{{');

/**
 * Resolves a filter's own field and value before the operator template ever sees them.
 *
 * A detail page filters on `{{routeParams.slug}}`; without this pass that token reaches the CMS verbatim and the
 * page matches nothing — or worse, the token is dropped and the query returns the whole collection, so an
 * arbitrary record renders at a URL that addressed a specific one.
 *
 * `unresolved` reports a template that produced nothing. The caller answers with an empty result rather than a
 * broader query: a page that cannot identify its record has no record, and that is a 404, not a different post.
 */
const resolveFilters = (filters: ConnectorFilter[], variables: Record<string, unknown>) =>
  filters.reduce<{ resolved: ConnectorFilter[]; unresolved: boolean }>(
    (acum, filter) => {
      const field = isTemplate(filter.field) ? render(filter.field, variables) : filter.field;
      const value = isTemplate(filter.value) ? render(filter.value, variables) : filter.value;
      if (!field || field.includes('{{') || value === '' || (typeof value === 'string' && value.includes('{{'))) {
        acum.unresolved = true;

        return acum;
      }

      acum.resolved.push({ ...filter, field, value });

      return acum;
    },
    { resolved: [], unresolved: false }
  );

/** Turns a filter into `key=value` query entries through the manifest's operator templates. */
const renderFilters = (
  filters: ConnectorFilter[],
  operators: Record<string, string> | undefined,
  variables: Record<string, unknown>
) =>
  filters.reduce<Record<string, string>>((acum, filter) => {
    const template = operators?.[filter.operator];
    if (!template) {
      return acum;
    }

    const rendered = render(template, { ...variables, field: filter.field, value: filter.value });
    const separator = rendered.indexOf('=');
    if (separator === -1) {
      return acum;
    }

    acum[rendered.slice(0, separator)] = rendered.slice(separator + 1);

    return acum;
  }, {});

/** A relative media path is only ever carried by a key that names a location. */
const MEDIA_KEY = /(url|src|href)$/i;

/**
 * Rebases the relative media paths a CMS returns (`/uploads/cover.jpg`) onto the manifest's media host.
 *
 * The rule is keyed on the property name, not on the value: a body field whose text happens to start with a slash
 * must never be rewritten, and only a name ending in `url`, `src` or `href` claims to hold a location. Protocol
 * relative values are already absolute enough and are left alone.
 */
export const rebaseMedia = (value: unknown, baseUrl: string): unknown => {
  if (Array.isArray(value)) {
    return value.map(item => rebaseMedia(item, baseUrl));
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>((acum, [key, item]) => {
    if (typeof item === 'string' && MEDIA_KEY.test(key) && item.startsWith('/') && !item.startsWith('//')) {
      acum[key] = `${baseUrl.replace(/\/+$/, '')}${item}`;

      return acum;
    }

    acum[key] = rebaseMedia(item, baseUrl);

    return acum;
  }, {});
};

/** Builds the outbound headers and, for query-carried schemes, mutates `url` with the auth parameter. */
const applyAuth = (
  connection: ConnectorConnection,
  variables: Record<string, unknown>,
  url: URL
): Record<string, string> => {
  const headers = renderEntries(connection.headers ?? {}, variables);
  if (!connection.auth) {
    return headers;
  }

  const value = render(connection.auth.value, variables);
  if (connection.auth.in === 'header') {
    headers[connection.auth.name] = value;
  } else {
    url.searchParams.set(connection.auth.name, value);
  }

  return headers;
};

const buildPageInfo = (
  records: ConnectorRecord[],
  total: number | undefined,
  offset: number,
  limit: number,
  nextCursor: string
): ConnectorPageInfo => {
  const to = offset + records.length;
  const hasNextPage = total === undefined ? records.length === limit : to < total;

  return {
    hasPrevPage: offset > 0,
    hasNextPage,
    prevCursor: '',
    nextCursor: hasNextPage ? nextCursor : '',
    from: offset,
    to,
    total: total ?? to,
    page: Math.floor(offset / Math.max(limit, 1)) + 1,
    // Unknown rather than guessed: a provider that reports no total cannot say how many pages exist, and a pager
    // must be able to tell "5 pages" from "keep going until next runs out".
    pageCount: total === undefined ? 0 : Math.ceil(total / Math.max(limit, 1))
  };
};

/** The window a query addressed, when it is known before the provider is called (or instead of calling it). */
const emptyResult = (offset: number, limit: number): ConnectorResult => ({
  records: [],
  pageInfo: buildPageInfo([], 0, offset, limit, '')
});

const toRecords = (items: unknown[], mapping: ConnectorResponseMapping): ConnectorRecord[] =>
  items.reduce<ConnectorRecord[]>((acum, item, index) => {
    if (item === null || typeof item !== 'object') {
      return acum;
    }

    const id = toScalar(getByPath(item, mapping.idPath ?? 'id'));
    const values = getByPath(item, mapping.valuesPath ?? '.');

    acum.push({
      // A provider that returns no usable id still yields addressable records: position within the window is the
      // fallback, so a page can render even when the manifest points at the wrong id field.
      id: id ?? String(index),
      values: values !== null && typeof values === 'object' ? (values as Record<string, unknown>) : {}
    });

    return acum;
  }, []);

/**
 * Executes one connector read and normalizes the response into records + page info.
 *
 * Everything provider-specific — the endpoint, the auth header, where the array lives, how paging is expressed —
 * comes from the manifest, so a new CMS is configuration rather than code.
 */
export const fetchConnectorRecords = async ({
  manifest,
  endpoint = DEFAULT_READ_ENDPOINT,
  credential = {},
  query = {},
  fetchImpl = fetch,
  outbound
}: FetchConnectorOptions): Promise<ConnectorResult> => {
  const { endpoints, ...connection } = manifest;
  // Looked up by presence rather than by index: the map is open, and an element can name an endpoint that was
  // since renamed or removed. Indexing alone would type that as present and blow up further down.
  const read = Object.hasOwn(endpoints.read, endpoint) ? endpoints.read[endpoint] : undefined;
  if (!read) {
    throw new Error(`Connector ${connection.id} has no read endpoint named "${endpoint}"`);
  }

  const limit = query.limit ?? DEFAULT_LIMIT;
  const offset = query.offset ?? 0;
  const variables: Record<string, unknown> = {
    credential,
    resource: query.resource ?? '',
    limit,
    offset,
    page: query.page ?? Math.floor(offset / limit) + 1,
    cursor: query.cursor ?? '',
    routeParams: query.routeParams ?? {},
    queryParams: query.queryParams ?? {},
    params: { ...query.queryParams, ...query.routeParams }
  };

  const { resolved, unresolved } = resolveFilters(query.filters ?? [], variables);
  if (unresolved) {
    return emptyResult(offset, limit);
  }

  const url = new URL(render(read.path, variables), connection.baseUrl);
  Object.entries({
    ...renderEntries(read.query ?? {}, variables),
    ...renderFilters(resolved, connection.operators, variables)
  }).forEach(([key, value]) => url.searchParams.set(key, value));

  const method = read.method ?? 'GET';
  const headers = { ...applyAuth(connection, variables, url), ...renderEntries(read.headers ?? {}, variables) };
  // A search endpoint reads through POST; the body is templated the same way the query string is.
  const sendsBody = !BODYLESS_METHODS.includes(method);
  if (sendsBody) {
    headers['Content-Type'] = 'application/json';
  }

  // The same rule the `http.request` task follows, and for the same reason: a manifest's `baseUrl` is typed by a
  // customer, and this call goes out from inside the cluster.
  const response = await fetchOutbound(
    fetchImpl,
    url,
    { method, headers, body: sendsBody ? JSON.stringify(renderEntries(read.body ?? {}, variables)) : undefined },
    outbound
  );
  if (!response.ok) {
    throw new ConnectorAnswerError(connection.id, response.status, url.pathname);
  }

  const payload: unknown = await response.json();
  const rawItems = getByPath(payload, read.itemsPath);
  const items = Array.isArray(rawItems) ? rawItems : [];
  const rawTotal = read.totalPath ? getByPath(payload, read.totalPath) : undefined;
  const total = typeof rawTotal === 'number' ? rawTotal : undefined;
  const mediaBaseUrl = connection.media?.baseUrl;
  const records = toRecords(items, read).map(record =>
    mediaBaseUrl ? { ...record, values: rebaseMedia(record.values, mediaBaseUrl) as Record<string, unknown> } : record
  );

  return {
    records,
    pageInfo: buildPageInfo(records, total, offset, limit, String(offset + records.length))
  };
};

/** Nests the payload the way the provider expects it: `data` produces `{ data: values }`. */
const wrapBody = (values: Record<string, unknown>, bodyPath?: string): unknown => {
  if (!bodyPath || bodyPath === '.') {
    return values;
  }

  return bodyPath.split('.').reduceRight<unknown>((acum, key) => ({ [key]: acum }), values);
};

/**
 * Executes one connector write.
 *
 * An action the manifest does not declare is refused rather than inferred: a connector is read-only until its
 * owner says otherwise, so a form can never reach a provider that was never meant to be written to.
 */
export const writeConnectorRecord = async ({
  manifest,
  credential = {},
  action,
  resource,
  recordId,
  values = {},
  fetchImpl = fetch,
  outbound
}: WriteConnectorOptions): Promise<ConnectorRecord | undefined> => {
  const { endpoints, ...connection } = manifest;
  const operation = endpoints.write?.[action];
  if (!operation) {
    throw new Error(`Connector ${connection.id} does not allow "${action}"`);
  }

  const variables: Record<string, unknown> = {
    credential,
    resource: resource ?? '',
    id: recordId ?? '',
    values
  };
  const url = new URL(render(operation.path, variables), connection.baseUrl);
  Object.entries(renderEntries(operation.query ?? {}, variables)).forEach(([key, value]) =>
    url.searchParams.set(key, value)
  );

  const headers = { ...applyAuth(connection, variables, url), ...renderEntries(operation.headers ?? {}, variables) };
  headers['Content-Type'] = 'application/json';

  const response = await fetchOutbound(
    fetchImpl,
    url,
    {
      method: operation.method,
      headers,
      body: BODYLESS_METHODS.includes(operation.method)
        ? undefined
        : JSON.stringify(wrapBody(values, operation.bodyPath))
    },
    outbound
  );
  if (!response.ok) {
    throw new Error(`Connector ${connection.id} responded ${response.status} for ${action} on ${url.pathname}`);
  }

  if (EMPTY_RESPONSE_METHODS.includes(operation.method) || response.status === 204) {
    return undefined;
  }

  // A write that declares no response mapping still answers: the body is read as the record itself, which is what
  // a REST endpoint returning the created object does.
  const mapping = operation.response ?? {};
  const payload: unknown = await response.json();
  const item = getByPath(payload, mapping.itemsPath === undefined ? '.' : mapping.itemsPath);

  return toRecords(Array.isArray(item) ? item : [item], mapping)[0];
};
