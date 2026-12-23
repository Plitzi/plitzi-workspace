import { templatePaths } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { textOf } from './context';

import type { LintContext } from './context';
import type { Element } from '@plitzi/sdk-shared';

const PROVIDER = 'apiContainer_';
const LIST = 'list_';

/** What a provider fed by a connector publishes beside its records: its state, and the page they are of. */
const PUBLISHED = ['pageInfo', 'isLoading', 'isEmpty', 'hasError', 'errorMessage', 'isStale'];
/** What a record holds: its fields are under `values`. */
const RECORD = ['id', 'values'];

const boundTo = (element: Element, to: string): string | undefined =>
  (element.definition.bindings?.attributes ?? []).find(binding => binding.enabled !== false && binding.to === to)
    ?.source;

/** The provider a path starts at, when a connector feeds it; `one` when it publishes a `record` rather than `records`. */
const connectorProvider = (ctx: LintContext, root: string): { one: boolean } | undefined => {
  if (!root.startsWith(PROVIDER)) {
    return undefined;
  }

  const id = root.slice(PROVIDER.length);
  const provider = ctx.element(id);
  const fed = provider?.definition.type === 'apiContainer' && textOf(provider.attributes.connector) !== '';
  if (!fed || textOf(provider.attributes.action) !== '' || boundTo(provider, 'singleRecord')) {
    return undefined;
  }

  return { one: provider.attributes.singleRecord === true };
};

/** Whether a list draws the records of a provider fed by a connector: its row is then one of them. */
const drawsRecords = (ctx: LintContext, listId: string): boolean => {
  const list = ctx.element(listId);
  const source = list && boundTo(list, 'items');
  const suffix = '.records';

  return source?.endsWith(suffix) === true && connectorProvider(ctx, source.slice(0, -suffix.length)) !== undefined;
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
    return key === 'item' && drawsRecords(ctx, root.slice(LIST.length)) ? inValues(`${root}.item`, field) : undefined;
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
  }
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
