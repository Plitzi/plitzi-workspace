import { templatePaths } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { PUBLISHED_STATE } from './connectorAnswer';
import { textOf } from './context';

import type { LintContext } from './context';

const PROVIDER = 'apiContainer_';

/** What a provider with a `query` alone publishes at its root: its answer — the status and the body — and its state. */
const ANSWER = ['status', 'data', 'records', ...PUBLISHED_STATE];

/**
 * A provider with a `query` alone publishes what it read under `data`, whichever runtime it has. A field of the answer
 * read at its root (`apiContainer_article.title`) is there on no answer: the page draws nothing in its place, and
 * nothing says why.
 */
const checkRead = (ctx: LintContext, path: string, where: string, id?: string): void => {
  const [root, key, ...rest] = path.split('.');
  if (!root.startsWith(PROVIDER) || !key || ANSWER.includes(key)) {
    return;
  }

  const provider = ctx.element(root.slice(PROVIDER.length));
  const { type, bindings } = provider?.definition ?? {};
  const names = (attribute: string) =>
    textOf(provider?.attributes[attribute]) !== '' ||
    (bindings?.attributes ?? []).some(binding => binding.enabled !== false && binding.to === attribute);
  if (type !== 'apiContainer' || !names('query') || names('action') || names('connector')) {
    return;
  }

  ctx.warn(
    'query-answer-path',
    `${where} reads \`${path}\`, which is empty: a provider with a \`query\` publishes what it read under \`data\`. Read \`${[root, 'data', key, ...rest].join('.')}\`.`,
    id,
    { source: path }
  );
};

/** Every template's reads of a query's answer — see {@link checkRead}. */
export const checkQueryAnswerReads = (ctx: LintContext, template: string, where: string, id?: string): void => {
  for (const path of new Set(templatePaths(template))) {
    checkRead(ctx, path, where, id);
  }
};

/** Every binding's source that reads a query's answer — see {@link checkRead}. */
export const lintQueryAnswerBindings = (ctx: LintContext): void => {
  for (const element of Object.values(ctx.flat)) {
    for (const binding of Object.values(element.definition.bindings ?? {}).flat()) {
      // A list's rows are said by `list-items-outside-answer`, which reads its template too.
      const rows = element.definition.type === 'list' && binding.to === 'items';
      if (binding.enabled !== false && !rows) {
        checkRead(ctx, binding.source, ctx.describe(element.id), element.id);
      }
    }
  }
};
