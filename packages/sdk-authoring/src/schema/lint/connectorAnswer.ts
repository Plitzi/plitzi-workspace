import { templatePaths } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { textOf } from './context';
import { didYouMean } from '../suggest';

import type { LintContext } from './context';
import type { ConnectorManifest, Element } from '@plitzi/sdk-shared';

/**
 * The fields each connector of a space sends of its records, as the linter takes it (`connectorFields`). One without
 * `fields` sends them all, so it is left out: nothing is known of what its records hold.
 */
export const connectorFieldsOf = (
  connectors: readonly { id: string; manifest: Pick<ConnectorManifest, 'fields'> }[]
): Record<string, string[]> =>
  Object.fromEntries(
    connectors.flatMap(({ id, manifest }) => (manifest.fields ? [[id, Object.keys(manifest.fields)]] : []))
  );

const PROVIDER = 'apiContainer_';
const LIST = 'list_';

/** What any provider says of itself beside its answer. */
export const PUBLISHED_STATE = ['isLoading', 'isEmpty', 'hasError', 'errorMessage', 'isStale'];
/** What a provider fed by a connector publishes beside its records: its state, and the page they are of. */
const PUBLISHED = ['pageInfo', ...PUBLISHED_STATE];
/** What a record holds: its fields are under `values`. */
const RECORD = ['id', 'values'];

const boundTo = (element: Element, to: string): string | undefined =>
  (element.definition.bindings?.attributes ?? []).find(binding => binding.enabled !== false && binding.to === to)
    ?.source;

/**
 * The provider a path starts at, when a connector feeds it: which one, and whether it publishes a `record` (`one`)
 * rather than `records`.
 */
const connectorProvider = (ctx: LintContext, root: string): { one: boolean; connector: string } | undefined => {
  if (!root.startsWith(PROVIDER)) {
    return undefined;
  }

  const id = root.slice(PROVIDER.length);
  const provider = ctx.element(id);
  const fed = provider?.definition.type === 'apiContainer' && textOf(provider.attributes.connector) !== '';
  if (!fed || textOf(provider.attributes.action) !== '' || boundTo(provider, 'singleRecord')) {
    return undefined;
  }

  return { one: provider.attributes.singleRecord === true, connector: textOf(provider.attributes.connector) };
};

/** The connector whose records a list draws — its row is then one of them — or nothing when it draws anything else. */
const connectorOfRows = (ctx: LintContext, listId: string): string | undefined => {
  const list = ctx.element(listId);
  const source = list && boundTo(list, 'items');
  const suffix = '.records';

  return source?.endsWith(suffix) ? connectorProvider(ctx, source.slice(0, -suffix.length))?.connector : undefined;
};

/** Where the field a path asks a record for is: under `values`, unless it asks for what a record itself has. */
const inValues = (record: string, field: readonly string[]): string | undefined =>
  field.length > 0 && !RECORD.includes(field[0]) ? [record, 'values', ...field].join('.') : undefined;

/** What a path that reads nothing should say, or nothing when it reads something. */
const meantPath = (ctx: LintContext, path: string): string | undefined => {
  const [root, ...keys] = path.split('.');
  if (keys.length === 0) {
    return undefined;
  }

  const [key, ...field] = keys;
  if (root.startsWith(LIST)) {
    return key === 'item' && connectorOfRows(ctx, root.slice(LIST.length)) !== undefined
      ? inValues(`${root}.item`, field)
      : undefined;
  }

  const provider = connectorProvider(ctx, root);
  if (!provider || PUBLISHED.includes(key)) {
    return undefined;
  }

  if (provider.one) {
    return key === 'record' ? inValues(`${root}.record`, field) : `${root}.record`;
  }

  return key === 'records' ? undefined : `${root}.records`;
};

/**
 * The value of a record a path reads, and the connector it is of: `list_rows.item.values.price`,
 * `apiContainer_shop.records.0.values.price`.
 */
const valueRead = (ctx: LintContext, path: string): { connector: string; field: string } | undefined => {
  const [root, key, ...rest] = path.split('.');
  const [part, field] = key === 'records' ? rest.slice(1) : rest;
  if (part !== 'values' || !field) {
    return undefined;
  }

  const connector =
    key === 'item' && root.startsWith(LIST)
      ? connectorOfRows(ctx, root.slice(LIST.length))
      : key === 'record' || key === 'records'
        ? connectorProvider(ctx, root)?.connector
        : undefined;

  return connector === undefined ? undefined : { connector, field };
};

/** A value the connector keeps on the server: it is empty on every record, and the page draws nothing in its place. */
const checkField = (ctx: LintContext, path: string, where: string, id?: string): void => {
  const read = valueRead(ctx, path);
  const declared = ctx.catalogs.connectorFields;
  const fields = read && declared && Object.hasOwn(declared, read.connector) ? declared[read.connector] : undefined;
  if (!read || !fields || fields.includes(read.field)) {
    return;
  }

  ctx.warn(
    'connector-field-unknown',
    `${where} reads \`${path}\`, which is empty: the connector "${read.connector}" sends only the fields its \`fields\` name, and "${read.field}" is not one${didYouMean(read.field, fields) || '.'} It names ${fields.join(', ') || 'none'}.`,
    id,
    { source: path }
  );
};

/**
 * A provider fed by a connector publishes its answer in one shape whatever the service sends: `records`, each an `id`
 * and its `values` — `record` for a single one. A read of the service's own shape (`.data`, `item.title`) is a page
 * served empty with nothing said.
 */
const checkRead = (ctx: LintContext, path: string, where: string, id?: string): void => {
  const meant = meantPath(ctx, path);
  if (meant !== undefined) {
    ctx.warn(
      'connector-answer-path',
      `${where} reads \`${path}\`, which is empty: a provider fed by a connector publishes its answer as \`records\` (\`record\` with \`singleRecord\`), each an \`id\` and its \`values\`, whatever the service calls them. Read \`${meant}\`.`,
      id,
      { source: path }
    );

    return;
  }

  checkField(ctx, path, where, id);
};

/** Every template's reads of a connector's answer — see {@link checkRead}. */
export const checkConnectorAnswerReads = (ctx: LintContext, template: string, where: string, id?: string): void => {
  for (const path of new Set(templatePaths(template))) {
    checkRead(ctx, path, where, id);
  }
};

/** Every binding's source that reads a connector's answer — see {@link checkRead}. */
export const lintConnectorAnswerBindings = (ctx: LintContext): void => {
  for (const element of Object.values(ctx.flat)) {
    for (const binding of Object.values(element.definition.bindings ?? {}).flat()) {
      if (binding.enabled !== false) {
        checkRead(ctx, binding.source, ctx.describe(element.id), element.id);
      }
    }
  }
};
