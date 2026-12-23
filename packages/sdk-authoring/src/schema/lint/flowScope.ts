import { hasTemplateSyntax, inspectTemplate } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { conditionRules } from './conditions';
import { stringsIn } from './context';
import { GLOBAL_SOURCES } from '../bindings';

import type { LintContext } from './context';
import type { ElementInteraction } from '@plitzi/sdk-shared';

/**
 * The keys a step puts in the flow scope, as its catalogue declares them — or nothing when it declares none: a plugin's
 * step, a callback this process does not know, or a global callback sent to a module other than the one that declares
 * it (`global-callback-module` already says so).
 */
export const publishedBy = (ctx: LintContext, step: ElementInteraction): readonly string[] | undefined => {
  const vocabulary = ctx.catalogs.vocabulary;
  if (step.type === 'globalCallback' && vocabulary && Object.hasOwn(vocabulary.globalCallbacks, step.action)) {
    const declared = vocabulary.globalCallbacks[step.action];

    return declared.source === step.elementId && declared.preview ? Object.keys(declared.preview) : undefined;
  }

  if (step.type === 'utility' && vocabulary && Object.hasOwn(vocabulary.utilities, step.action)) {
    const { preview } = vocabulary.utilities[step.action];

    return preview ? Object.keys(preview) : undefined;
  }

  return undefined;
};

/** What a step leaves for the ones after it: its answer — or, for the trigger, what it hands over (`values` of a submit). */
const handedOverBy = (ctx: LintContext, step: ElementInteraction): readonly string[] => {
  if (step.type !== 'trigger') {
    return publishedBy(ctx, step) ?? [];
  }

  const reads = ctx.catalogs.vocabulary?.triggerReads ?? {};

  return Object.hasOwn(reads, step.action) ? reads[step.action] : [];
};

/**
 * A step's template reading what an earlier step left without naming that step: `{{ values.email }}` for
 * `{{ sent.values.email }}`. What each leaves is under its own name, so the short form is empty — a form that posts
 * blanks, refused by its own action, with nothing saying why.
 */
export const checkStepsNamed = (
  ctx: LintContext,
  node: ElementInteraction,
  flow: readonly ElementInteraction[],
  where: string,
  hostId: string
): void => {
  const earlier = flow.slice(0, flow.indexOf(node));
  const named = new Set(flow.map(({ id }) => id));
  for (const template of stringsIn(node.params).filter(hasTemplateSyntax)) {
    for (const name of inspectTemplate(template).freeNames) {
      if (named.has(name) || GLOBAL_SOURCES.includes(name) || ctx.variables.has(name) || ctx.sources.has(name)) {
        continue;
      }

      const step = earlier.findLast(each => handedOverBy(ctx, each).includes(name));
      if (step) {
        ctx.error(
          'template-step-unnamed',
          `${where}: step "${node.id}" reads "${name}" in "${template}", which is empty: it is what step "${step.id}" (${step.action}) leaves, and a step's answer is read under its name — \`${step.id}.${name}\`.`,
          hostId
        );
      }
    }
  }
};

/** What tells the visitor it went well, or takes them on as if it had. */
const SAYS_DONE = new Set(['addNotification', 'navigate']);

/**
 * A flow that goes on after a server action as if it had worked: a flow does not stop at a step that failed, so one
 * nobody asks how it went says "Booked" over a refused booking.
 */
export const warnOutcomeUnread = (
  ctx: LintContext,
  flow: readonly ElementInteraction[],
  where: string,
  hostId: string
): void => {
  flow.forEach((step, index) => {
    const { mode = 'await' } = step.params;
    if (step.type !== 'globalCallback' || step.action !== 'runServerAction' || mode !== 'await') {
      return;
    }

    const later = flow.slice(index + 1);
    const asked = later.some(
      ({ when, params }) =>
        conditionRules(when).some(({ field }) => field.startsWith(`${step.id}.`)) ||
        stringsIn(params).some(text => new RegExp(`(?<![\\w.])${step.id}\\.(status|error|reason|code)\\b`).test(text))
    );
    const done = asked ? undefined : later.find(({ action, when }) => SAYS_DONE.has(action) && when === undefined);
    if (done) {
      ctx.warn(
        'action-outcome-unread',
        `${where}: step "${done.id}" (${done.action}) runs whether or not the server action of step "${step.id}" worked — a flow goes on after a step that failed — and nothing here asks. Run it only when \`${step.id}.status\` is \`completed\` (\`whenSucceeded('${step.id}', …)\`), and say what went wrong when it is not (\`whenFailed\`, \`{{ ${step.id}.error }}\`).`,
        hostId
      );
    }
  });
};
