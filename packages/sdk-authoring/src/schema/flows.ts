import { isValidElementId } from '@plitzi/sdk-schema';
import { WHILE_RUNNING_MODES } from '@plitzi/sdk-shared/types';

import { AuthoringError } from './codes';

import type { StepSpec, StepVocabulary } from './types';
import type { Rule, RuleGroup } from '@plitzi/plitzi-ui/QueryBuilder';
import type { ElementInteraction, WhileRunning } from '@plitzi/sdk-shared';

/**
 * Public because a step's `when` is one: a project that exports a flow or an action — and so emits declarations for it
 * — has to be able to name the type of the condition inside, or its build fails with "cannot be named".
 */
export type { Rule, RuleGroup };

/** The operators that ask about the field alone — whether it holds anything — and so compare it with no value. */
type FieldOnlyOperator = 'empty' | 'notEmpty';

/** A rule as {@link when} takes it: `{ field, operator: 'empty' }` needs no `value`, which nothing would read. */
export type WhenRule =
  Rule | { id?: string; field: string; operator: FieldOnlyOperator; enabled?: boolean; isBinding?: false };

const ruleOf = (rule: WhenRule): Rule => ('value' in rule ? rule : { ...rule, value: '' });

/**
 * Where a step runs, when it did not say.
 *
 * A trigger fires on the element the flow is declared on, and an element callback with no target changes that same
 * element — in both cases the answer is the host, and writing it out is repetition that can be got wrong. A global
 * callback runs on the module that registered it: its builder fills it in, and one written by hand — JSON an agent
 * sends — takes it from the vocabulary. A utility names nothing, and null is the answer.
 */
const hostFor = (step: StepSpec, host?: string, vocabulary?: StepVocabulary): string | null => {
  if (step.type === 'globalCallback') {
    const known = vocabulary?.globalCallbacks ?? {};

    return Object.hasOwn(known, step.action) ? known[step.action].source : null;
  }

  return step.type === 'trigger' || step.type === 'callback' ? (host ?? null) : null;
};

/**
 * What a step may be called, and that no two are called the same.
 *
 * A flow is a MAP keyed by step id, so a repeat does not add a step — it replaces one, and the flow that runs is
 * shorter than the one that was written with nothing saying so. The charset is the id charset: a later step reads
 * an earlier one as `{{ <id>.field }}`, and a '.' would split that path into two segments.
 */
const assertStepIds = (ids: string[], where: string): void => {
  const seen = new Set<string>();
  for (const id of ids) {
    if (!isValidElementId(id)) {
      throw new AuthoringError(
        'step-name',
        `Step "${id}" in ${where} is not a valid name: start with a letter, then letters, numbers, hyphens and underscores. A later step reads this one as {{ ${id}.field }}.`
      );
    }

    if (seen.has(id)) {
      throw new AuthoringError(
        'step-duplicate',
        `${where} names the step "${id}" twice. A flow's steps are keyed by id, so the second wins.`
      );
    }

    seen.add(id);
  }
};

/** The names written by hand on the steps of these flows. */
const namedIn = (flows: StepSpec[][]): Set<string> =>
  new Set(flows.flatMap(steps => steps.flatMap(step => (step.id ? [step.id] : []))));

/**
 * The ids a flow's steps are written under. A step's output is addressed as `{{ <id>.field }}` from every later step,
 * so an unnamed one still gets a name worth reading — `navigate-2` — counted per action, which is what a person would
 * have called it anyway.
 */
const stepIds = (
  steps: StepSpec[],
  counters: Map<string, number>,
  named: ReadonlySet<string> = namedIn([steps])
): string[] =>
  steps.map(step => {
    if (step.id) {
      return step.id;
    }

    const base = step.action.replace(/[^A-Za-z0-9]/g, '') || step.type;
    let next = (counters.get(base) ?? 0) + 1;
    // Past anything the author named on the element, in any of its flows: they share one record, and a minted
    // `navigate-1` landing on a step already called `navigate-1` would not read as a duplicate — it would silently be
    // the same entry of the record.
    while (named.has(`${base}-${next}`)) {
      next += 1;
    }

    counters.set(base, next);

    return `${base}-${next}`;
  });

/** Every step's id, flow by flow, as `authorFlows` writes them — where a step of the document was in the source. */
export const flowStepIds = (flows: StepSpec[][]): string[][] => {
  const counters = new Map<string, number>();
  const named = namedIn(flows);

  return flows.map(steps => stepIds(steps, counters, named));
};

/**
 * One interaction flow, chained.
 *
 * The nodes are a linked list — each knows the one before and the one after, and they all carry the id of the
 * first as their `flowId`. Getting one of those three wrong produces a flow that half runs, which is why this is
 * derived from the order the steps were written in rather than declared.
 */
export const authorFlow = (
  steps: StepSpec[],
  host?: string,
  // Given by `authorFlows`, which names the steps of every flow on the element together: they all land in one
  // `interactions` record.
  ids: string[] = stepIds(steps, new Map()),
  vocabulary?: StepVocabulary
): Record<string, ElementInteraction> => {
  assertStepIds(ids, host ? `the flow on "${host}"` : 'this flow');
  const flowId = ids[0] ?? '';

  return steps.reduce<Record<string, ElementInteraction>>((flow, step, index) => {
    flow[ids[index]] = {
      id: ids[index],
      title: step.title ?? step.action,
      type: step.type,
      action: step.action,
      params: step.params ?? {},
      preview: step.preview ?? {},
      elementId: step.on ?? hostFor(step, host, vocabulary),
      beforeNode: index === 0 ? '' : ids[index - 1],
      afterNode: index === steps.length - 1 ? '' : ids[index + 1],
      flowId,
      enabled: step.enabled ?? true,
      ...(step.when ? { when: step.when } : {}),
      // Kept as said, `skip` included: absent is the same order, but a channel's flow is held to SAYING what a message
      // arriving mid-run does (`message-while-running`), and a dropped `skip` left that rule nothing to read.
      ...(step.whileRunning ? { whileRunning: step.whileRunning } : {})
    };

    return flow;
  }, {});
};

/**
 * Names a step, so a later one can read what it produced.
 *
 * A running flow keeps its scope keyed by node id, which means `{{ login.values.username }}` resolves only when
 * the step that produced it is called `login`. Left unnamed, a step is still named — `<action>-<n>` — so its result
 * is reachable; naming it yourself is how it becomes readable.
 */
export const named = (id: string, step: StepSpec): StepSpec => ({ ...step, id });

/**
 * Runs a step only when a rule holds.
 *
 * The pair to {@link named}: that one lets a later step READ what an earlier one produced, this one lets it decide
 * whether to run at all. Both are about the same thing — a flow is a list, and everything conditional in it is
 * expressed on the steps rather than by branching the list.
 *
 * Written out, a condition is a query-builder group: a combinator and a list of rules, four levels of nesting for
 * "did that work?". Here it is the rule.
 */
export const when = (rules: WhenRule | WhenRule[], step: StepSpec, combinator: 'and' | 'or' = 'and'): StepSpec => {
  const group: RuleGroup = { combinator, rules: (Array.isArray(rules) ? rules : [rules]).map(ruleOf) };

  return { ...step, when: step.when ? both(step.when, group) : group };
};

/**
 * Two conditions a step must BOTH meet — the one it already had and the one put around it.
 *
 * `when(a, when(b, step))` used to replace `b` with `a`: the step ran whenever `a` held, whatever `b` said, and nothing
 * anywhere said so. A helper that returns its steps already guarded (a `when` inside) and a caller adding its own guard
 * is the ordinary way to get there. Two `and` groups are one group of all their rules; otherwise each keeps its own.
 */
const both = (inner: RuleGroup, outer: RuleGroup): RuleGroup =>
  inner.combinator === 'and' && outer.combinator === 'and' && inner.enabled !== false && outer.enabled !== false
    ? { combinator: 'and', rules: [...outer.rules, ...inner.rules] }
    : { combinator: 'and', rules: [outer, inner] };

/**
 * What a trigger does when it fires again while the flow it started still runs.
 *
 * `skip` is what happens without this: the new firing is ignored — which is what keeps a double click from submitting
 * twice, and exactly wrong for a stream of events a flow must answer every one of. `queue` runs each firing after the
 * last, in order; `parallel` runs them all at once; `latest` stops the run in progress — the server action or request
 * it waits on included — and runs the new one: a search as you type, where only the last question matters.
 *
 * ```ts
 * [whileRunning('queue', named('arrived', on('onArrival'))), addNotification({ … }), delay(8000), …]
 * ```
 */
export const whileRunning = (mode: WhileRunning, trigger: StepSpec): StepSpec => {
  if (trigger.type !== 'trigger') {
    throw new AuthoringError(
      'while-running',
      `whileRunning('${mode}', …) wraps a flow's TRIGGER — it decides what firing the trigger again does — and was given a "${trigger.type}" step (${trigger.action}). Put it around the first step: \`[whileRunning('${mode}', onClick()), …]\`.`
    );
  }

  if (!WHILE_RUNNING_MODES.includes(mode)) {
    throw new AuthoringError(
      'while-running',
      `whileRunning takes ${WHILE_RUNNING_MODES.map(item => `'${item}'`).join(', ')}, not '${mode}'.`
    );
  }

  return { ...trigger, whileRunning: mode };
};

/**
 * Runs a step only if the named server action completed.
 *
 * `<id>.status` is the field, and it is only in the flow scope at all when that step ran with `mode: 'await'` and
 * was {@link named} — the same two conditions that make `{{<id>.output.*}}` readable. Only `runServerAction` publishes
 * a `status`: any other step is asked about what it publishes (`authLogin`'s `ok`), with {@link when}.
 */
export const whenSucceeded = (stepId: string, step: StepSpec): StepSpec =>
  when({ field: `${stepId}.status`, operator: '=', value: 'completed' }, step);

/**
 * Runs a step only if the named server action did NOT complete.
 *
 * Every outcome that is not `completed`, which is deliberate: a run can come back `failed`, `skipped` or
 * `aborted`, and to the page they are one event — it did not work, and the reason is in `{{<id>.reason}}` — and, when
 * the server or a step wrote one for the caller (`ActionRefusal`, `flow.fail` telling the caller), in
 * `{{<id>.error}}`.
 * Matching only `failed` is how the other two end up silently doing nothing.
 */
export const whenFailed = (stepId: string, step: StepSpec): StepSpec =>
  when({ field: `${stepId}.status`, operator: '!=', value: 'completed' }, step);

/** An element's flows — each a trigger and its steps — as the document's interactions, every node given its id. */
export const authorFlows = (
  flows: StepSpec[][],
  host?: string,
  vocabulary?: StepVocabulary
): Record<string, ElementInteraction> => {
  const ids = flowStepIds(flows);

  return flows.reduce<Record<string, ElementInteraction>>((all, steps, index) => {
    const flow = authorFlow(steps, host, ids[index], vocabulary);
    const taken = Object.keys(flow).find(id => Object.hasOwn(all, id));
    // One record for every flow of the element: a name two flows give their steps would keep the later step alone.
    if (taken !== undefined) {
      throw new AuthoringError(
        'step-duplicate',
        `Two flows on ${host ? `"${host}"` : 'this element'} name a step "${taken}". An element's flows share one record keyed by step id, so the later replaces the earlier — name each its own.`
      );
    }

    return { ...all, ...flow };
  }, {});
};
