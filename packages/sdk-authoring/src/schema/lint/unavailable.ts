import {
  isUnavailableScenario,
  pageTypeOf,
  UNAVAILABLE_SCENARIOS,
  UNAVAILABLE_WHEN_ATTRIBUTE,
  unavailablePageFor
} from '@plitzi/sdk-shared/navigation';
import { ESSENTIAL_ATTRIBUTE } from '@plitzi/sdk-shared/schema';

import { didYouMean } from '../suggest';

import type { LintContext } from './context';

/**
 * The space's unavailable page (`pageType: 'unavailable'`) and the providers it stands in for (`essential`): when it
 * is drawn, said in words it is drawn in; and a provider the page cannot go without, one the page server waits for, in
 * a space that draws something when it fails.
 */

/** When the unavailable page is drawn (`unavailableWhen`): the cases there are, and on that page alone. */
const checkWhen = (ctx: LintContext, pageId: string): void => {
  const attributes = ctx.element(pageId)?.attributes ?? {};
  const said: unknown = attributes[UNAVAILABLE_WHEN_ATTRIBUTE];
  if (said === undefined) {
    return;
  }

  const where = ctx.describe(pageId);
  if (pageTypeOf(attributes) !== 'unavailable') {
    ctx.error(
      'unavailable-when',
      `${where} says when it is drawn (\`unavailableWhen\`), which only the unavailable page does (\`pageType: 'unavailable'\`): leave it out, or make this page that one.`,
      pageId
    );

    return;
  }

  const unknown = Array.isArray(said) ? said.filter(each => !isUnavailableScenario(each)) : [said];
  if (unknown.length > 0) {
    ctx.error(
      'unavailable-when',
      `${where} is drawn when ${unknown.map(each => JSON.stringify(each)).join(', ')}, which is no case it is drawn in${(typeof unknown[0] === 'string' && didYouMean(unknown[0], UNAVAILABLE_SCENARIOS)) || '.'} \`unavailableWhen\` lists any of ${UNAVAILABLE_SCENARIOS.map(each => `'${each}'`).join(', ')} — left out, every one.`,
      pageId
    );
  }
};

/** A server element on the unavailable page: drawn when the space cannot be served, it has no data then. */
const checkServerElements = (ctx: LintContext, pageId: string): void => {
  for (const element of Object.values(ctx.flat)) {
    if (element.definition.rootId === pageId && element.id !== pageId && element.definition.runtime === 'server') {
      ctx.warn(
        'unavailable-page-server',
        `${ctx.describe(element.id)} is a server element on the unavailable page: it is drawn when the space cannot be served — its server or stores gone, or a provider failing — so it has no data then. Say it in the page's own words; \`{{ unavailable.reason }}\` says why it is drawn.`,
        element.id
      );
    }
  }
};

/** `essential` on what the page server waits for — and in a space that draws something when one fails. */
const checkEssential = (ctx: LintContext): void => {
  const space = { flat: ctx.flat, pages: [...ctx.pageIds] };
  const shown =
    unavailablePageFor(space, 'providerFailed') !== undefined ||
    unavailablePageFor(space, 'providerSlow') !== undefined;
  for (const element of Object.values(ctx.flat)) {
    if (element.attributes[ESSENTIAL_ATTRIBUTE] !== true) {
      continue;
    }

    const where = ctx.describe(element.id);
    if (element.definition.runtime !== 'server') {
      ctx.warn(
        'essential-not-server',
        `${where} is marked \`essential\`, and is not a server provider (\`runtime: 'server'\`): only the page server waits for one, so failing in the browser it is its own section's, never the page's. Make it \`runtime: 'server'\`, or leave \`essential\` out.`,
        element.id
      );
    } else if (!shown) {
      ctx.warn(
        'essential-unshown',
        `${where} is marked \`essential\`, and the space has no unavailable page drawn when one fails: failing, its section arrives empty as any other's. Add a page of \`type: 'unavailable'\` drawn for \`'providerFailed'\` (every case, left out), or leave \`essential\` out.`,
        element.id
      );
    }
  }
};

export const lintUnavailable = (ctx: LintContext): void => {
  for (const pageId of ctx.pageIds) {
    checkWhen(ctx, pageId);
    if (pageTypeOf(ctx.element(pageId)?.attributes) === 'unavailable') {
      checkServerElements(ctx, pageId);
    }
  }

  checkEssential(ctx);
};
