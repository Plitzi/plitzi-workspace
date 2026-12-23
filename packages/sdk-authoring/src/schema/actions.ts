import { FAILURE_HANDLER_TASK } from '@plitzi/sdk-shared/actions';
import { hasTemplateSyntax, inspectTemplate } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { answerTemplate } from './answer';
import { AuthoringError } from './codes';
import { authorFlow } from './flows';

import type { AnswerSpec } from './answer';
import type { StepSpec } from './types';
import type {
  ActionAccess,
  ActionEntry,
  ActionField,
  ActionInputOf,
  ActionLimits,
  ActionTriggerParams,
  ElementInteraction,
  TypedActionEntry
} from '@plitzi/sdk-shared';

/**
 * Authoring a server action.
 *
 * An action is the SAME document an element's flows are — a map of steps chained through
 * `beforeNode`/`afterNode`/`flowId` — which is why it is assembled here rather than beside the runtime that
 * executes it. What the vocabulary MEANS (who may start a run, what a field is, how a trigger's params are read
 * back) belongs to `@plitzi/sdk-shared`, and this writes documents in it.
 *
 * Three things stop being written twice:
 *
 * - **The chain.** `beforeNode`, `afterNode`, `flowId` and `elementId` are derived, as they are everywhere else.
 *   Hand-written they are the classic half-running flow: a chain pointing at a node that moved runs the steps it
 *   still reaches and silently drops the rest.
 * - **The input contract.** A step that names no params takes the trigger's declared fields, one for one — so
 *   adding a field to the contract cannot leave the step that consumes it behind. That gap is invisible from both
 *   ends: the caller's value passes validation, is dropped before the task, and the task sees `undefined`.
 * - **The stringly params.** `access` is the typed {@link ActionAccess}, `input` is a field map, and the flat
 *   string shape the flow editor stores is produced here.
 */

/** How a webhook proves who is calling it. Naming the credential is what turns verification on. */
export interface WebhookVerifySpec {
  credential: string;
  header?: string;
  algorithm?: 'sha256' | 'sha1';
  secretField?: string;
  timestampHeader?: string;
  toleranceSeconds?: number;
}

interface TriggerCommon {
  /** This way in's node id. Defaults to `start` for a lone trigger, and to the kind itself when there are several. */
  id?: string;
  /** What the builder and the run history call this way in. Defaults to the action's name. */
  title?: string;
  /** What a caller may send THIS way. Anything undeclared is dropped before a single step runs. */
  input?: Record<string, ActionField>;
  /** An action is on when a way into it is: there is no second switch beside the flow. */
  enabled?: boolean;
}

/**
 * Who may start a run this way. `'public'` and `'session'` are the two that carry nothing else.
 *
 * Required on every kind but `schedule` and `later`, and by the TYPE rather than by a check at run time: a trigger
 * with no rule is refused by the runner, so the alternative is a way in that authors fine and answers `forbidden` to
 * everybody. A clock has no caller and states none, and a run set for later was let in by the run that set it.
 */
export type AccessSpec = ActionAccess | 'public' | 'session';

export type ActionTriggerSpec =
  | (TriggerCommon & { type: 'call'; access: AccessSpec })
  | (TriggerCommon & { type: 'render'; access: AccessSpec; cacheSeconds?: number })
  | (TriggerCommon & { type: 'webhook'; access: AccessSpec; verify?: WebhookVerifySpec })
  /** `name` is what the deployment mounts this trigger under, and there is nothing to mount without it. */
  | (TriggerCommon & { type: 'custom'; access: AccessSpec; name: string })
  | (TriggerCommon & { type: 'schedule'; cron: string; timezone?: string })
  /**
   * Started by another run in so many seconds — `flow.later`, a function's `ctx.later` — on the server, whether or
   * not a page is still open: a turn that runs out, a bot's move, a hold that lapses. Its `input` is what that run hands
   * it.
   */
  | (TriggerCommon & { type: 'later' });

export interface ActionStepSpec {
  /**
   * What later steps and the output call this one by — `{{ rate.total }}` resolves only when the step that
   * produced it is named `rate`. Required, unlike an element flow's: an action's whole answer is read by name.
   */
  id: string;
  /** The task this step runs, e.g. `http.request`, `kv.increment`, or one this deployment registered. */
  task: string;
  /** What the builder calls this step: `Count the booking`. Defaults to the task. */
  title?: string;
  /**
   * Left out, the trigger's declared input is passed straight through — `{ slug: '{{input.slug}}' }` for every
   * field it declares. Write it when the step takes anything else: a constant, an earlier step's result, a value
   * interpolated into a larger string.
   */
  params?: Record<string, unknown>;
  /** Runs only when this evaluates true against the flow scope. */
  when?: StepSpec['when'];
  /** The credential whose values exist only while this step's params render. */
  credential?: string;
  enabled?: boolean;
}

export interface ActionSpec {
  id: string;
  name: string;
  description?: string;
  /** One way in, or several — a flow reachable both from a page and from a webhook answers each on its own terms. */
  trigger: ActionTriggerSpec | ActionTriggerSpec[];
  steps: ActionStepSpec[];
  /**
   * What a failed run gives back: steps that run only when one of `steps` fails, written after the answer behind a
   * `flow.onFailure` step. A run that succeeds never reaches them.
   *
   * Give each a `when` naming the step whose work it undoes — the failure may have come before that step ever ran.
   * What failed is in their scope as `{{ failure.step }}` and `{{ failure.message }}`, and the run still ends failed.
   */
  onFailure?: ActionStepSpec[];
  /**
   * What leaves the server: the object it is — `{ total: '{{ rate.total }}', note: 'For {{ input.name }}' }`, where a
   * value that is one token keeps its type — or the output step's own template. Defaults to the last step's whole result.
   *
   * This is the contract, and it is the only one: a field the caller must never see is a field no token here
   * names. In a template, an unquoted token keeps its type (`{{ rate.total }}` is a number), a quoted one is text.
   */
  output?: string | AnswerSpec;
  /** Ceilings for one run, tighter than the deployment's own: a per-action value can only lower them. */
  limits?: ActionLimits;
}

const accessParams = (access: AccessSpec | undefined): Partial<ActionTriggerParams> => {
  if (!access) {
    return {};
  }

  const resolved: ActionAccess = typeof access === 'string' ? { mode: access } : access;

  return resolved.mode === 'role'
    ? { access: 'role', permissions: resolved.permissions.join(',') }
    : { access: resolved.mode };
};

const verifyParams = (verify: WebhookVerifySpec | undefined): Partial<ActionTriggerParams> =>
  verify
    ? {
        signatureCredential: verify.credential,
        ...(verify.header ? { signatureHeader: verify.header } : {}),
        ...(verify.algorithm ? { signatureAlgorithm: verify.algorithm } : {}),
        ...(verify.secretField ? { signatureSecretField: verify.secretField } : {}),
        ...(verify.timestampHeader ? { signatureTimestampHeader: verify.timestampHeader } : {}),
        ...(verify.toleranceSeconds === undefined ? {} : { signatureToleranceSeconds: String(verify.toleranceSeconds) })
      }
    : {};

/**
 * A way in, as the step the flow starts on. Titled with the action's name unless it says another: the trigger's title IS what the builder,
 * the run history and the queue call the action (`actionName`), and left to the default it would read as its kind —
 * a workspace of actions all called "render".
 */
const triggerStep = (spec: ActionTriggerSpec, id: string, name: string): StepSpec => ({
  id,
  type: 'trigger',
  action: spec.type,
  title: spec.title ?? name,
  params: {
    ...('access' in spec ? accessParams(spec.access) : {}),
    ...(spec.input ? { input: JSON.stringify(spec.input) } : {}),
    ...(spec.type === 'render' && spec.cacheSeconds !== undefined ? { cacheSeconds: String(spec.cacheSeconds) } : {}),
    ...(spec.type === 'schedule' ? { cron: spec.cron, ...(spec.timezone ? { timezone: spec.timezone } : {}) } : {}),
    ...(spec.type === 'custom' ? { name: spec.name } : {}),
    ...(spec.type === 'webhook' ? verifyParams(spec.verify) : {})
  },
  ...(spec.enabled === undefined ? {} : { enabled: spec.enabled })
});

/**
 * The declared input, passed through one field at a time.
 *
 * Only when every way in declares the SAME contract — with two that differ there is no single right answer, and
 * picking one would wire a step to fields the other trigger never accepts.
 */
const passthroughParams = (triggers: ActionTriggerSpec[], actionId: string, stepId: string): Record<string, string> => {
  const contracts = triggers.map(trigger =>
    Object.keys(trigger.input ?? {})
      .sort()
      .join(',')
  );
  if (new Set(contracts).size > 1) {
    throw new AuthoringError(
      'action-step-params',
      `Step "${stepId}" of action "${actionId}" names no params, but this action's ways in declare different inputs, so there is nothing to pass through. Write the step's params.`
    );
  }

  return Object.fromEntries(Object.keys(triggers[0]?.input ?? {}).map(field => [field, `{{input.${field}}}`]));
};

const assertUniqueIds = (ids: string[], actionId: string): void => {
  const seen = new Set<string>();
  for (const id of ids) {
    // The node map is keyed by id, so a repeat does not duplicate a step — it REPLACES one, and the flow that
    // results is shorter than the one that was written with nothing saying so.
    if (seen.has(id)) {
      throw new AuthoringError(
        'step-duplicate',
        `Action "${actionId}" names the step "${id}" twice. A flow's steps are keyed by id.`
      );
    }

    seen.add(id);
  }
};

/**
 * Build an action document from a declaration.
 *
 * ```ts
 * defineAction({
 *   id: 'update-post',
 *   name: 'Update a post',
 *   trigger: { type: 'call', access: { mode: 'role', permissions: ['postPublish'] }, input: {
 *     slug: { type: 'text', required: true, label: 'Slug' },
 *     title: { type: 'text', label: 'Title' }
 *   } },
 *   steps: [{ id: 'updated', task: 'blog.updatePost' }]
 * });
 * ```
 */
/**
 * Every way in after the first, heading the same chain.
 *
 * The runner walks `afterNode` from the trigger that fired and runs whatever it reaches, so a second trigger chained
 * AFTER the first would be run as a step of every render — the chain is authored from the first way in, and each
 * other one is written beside it pointing at the same first step: one action, several doors.
 */
const withDoors = (
  chain: Record<string, ElementInteraction>,
  doors: StepSpec[]
): Record<string, ElementInteraction> => {
  const [head, ...rest] = Object.values(chain);
  const extra = doors.map(door => ({
    ...authorFlow([door])[door.id ?? ''],
    beforeNode: '',
    afterNode: head.afterNode,
    flowId: head.flowId
  }));

  return Object.fromEntries([head, ...extra, ...rest].map(node => [node.id, node]));
};

/** The fields an action's `call` way in declares — the one a page runs — or none, for an action with no such way. */
type CallFieldsOf<Spec extends ActionSpec> =
  Extract<Spec['trigger'] extends readonly (infer Trigger)[] ? Trigger : Spec['trigger'], { type: 'call' }> extends {
    input?: infer Fields;
  }
    ? Fields
    : undefined;

/** What a page hands an action: its `call` way in's fields, typed. */
export type ActionCallInput<Spec extends ActionSpec> =
  CallFieldsOf<Spec> extends Readonly<Record<string, ActionField>>
    ? ActionInputOf<CallFieldsOf<Spec>>
    : Record<string, unknown>;

/**
 * Every template a step's params or the answer carry, read as the runtime reads them: what the interpreter cannot read
 * — a construct it has not (`matches`), a typo — is refused here, naming the step. At run time it renders a value
 * nobody wrote, with nothing said: a check that read `matches` was false on every run.
 */
const assertReadableTemplates = (actionId: string, steps: readonly StepSpec[]): void => {
  for (const step of steps) {
    for (const [key, value] of Object.entries(step.params ?? {})) {
      if (typeof value !== 'string' || !hasTemplateSyntax(value)) {
        continue;
      }

      const { issues } = inspectTemplate(value);
      if (issues.length > 0) {
        throw new AuthoringError(
          'template-unreadable',
          `Action "${actionId}", step "${step.id}", ${key}: the template cannot be read as written — ${issues.join('; ')}.`
        );
      }
    }
  }
};

/**
 * A server action: what the server runs when a page asks (`call`), before the HTML of a page (`render`, fed to an
 * `apiContainer({ runtime: 'server', action })`), on a schedule, or from a connector — its steps run in turn, each one's
 * output there for the next. Its id is how a page names it (`runServerAction({ actionId })`), its triggers the ways in,
 * typed: a `call`'s `input` fields are what a page hands it.
 *
 * ```ts
 * export const save = defineAction({
 *   id: 'save-habit',
 *   name: 'Save a habit',
 *   trigger: [
 *     { type: 'call', access: 'session', input: { id: { type: 'text', required: true } } },
 *     { type: 'schedule', cron: '0 * * * *' }
 *   ],
 *   steps: [{ id: 'saved', task: 'habits.save', params: { id: '{{ input.id }}' } }]
 * });
 * ```
 *
 * An action that only runs one of the space's tasks (a function of `src/functions/`) is a `taskAction`.
 *
 * How long it may take: 10 s a run (`limits.timeoutMs`, which may only tighten) — and, as a `render` that feeds a page,
 * the page's own 5 s a section (the deployment's `rsc.elementTimeoutMs`), which wins: past it the section arrives empty.
 * A render that waits on a slow source answers from what it kept, and refreshes it after.
 */
export const defineAction = <const Spec extends ActionSpec>(spec: Spec): TypedActionEntry<ActionCallInput<Spec>> => {
  const triggers = Array.isArray(spec.trigger) ? spec.trigger : [spec.trigger];
  if (triggers.length === 0) {
    throw new AuthoringError(
      'action-without-entry',
      `Action "${spec.id}" declares no way in, so nothing can ever start it.`
    );
  }

  if (spec.steps.length === 0) {
    throw new AuthoringError('action-without-steps', `Action "${spec.id}" declares no steps.`);
  }

  const triggerIds = triggers.map(trigger => trigger.id ?? (triggers.length === 1 ? 'start' : trigger.type));
  const last = spec.steps[spec.steps.length - 1];
  const undo = spec.onFailure ?? [];
  assertUniqueIds(
    [
      ...triggerIds,
      ...spec.steps.map(step => step.id),
      'answer',
      ...(undo.length > 0 ? ['onFailure', ...undo.map(step => step.id)] : [])
    ],
    spec.id
  );

  const taskStep = (step: ActionStepSpec): StepSpec => ({
    id: step.id,
    type: 'task',
    action: step.task,
    ...(step.title ? { title: step.title } : {}),
    params: {
      ...(step.params ?? passthroughParams(triggers, spec.id, step.id)),
      ...(step.credential ? { credential: step.credential } : {})
    },
    ...(step.when ? { when: step.when } : {}),
    ...(step.enabled === undefined ? {} : { enabled: step.enabled })
  });

  const [first, ...otherDoors] = triggers.map((trigger, index) => triggerStep(trigger, triggerIds[index], spec.name));
  const answer = typeof spec.output === 'object' ? answerTemplate(spec.output) : (spec.output ?? `{{ ${last.id} }}`);
  const steps: StepSpec[] = [
    first,
    ...spec.steps.map(taskStep),
    { id: 'answer', type: 'task', action: 'flow.output', params: { values: answer } },
    // After the answer, because a run that reaches the handler has succeeded and ends there.
    ...(undo.length > 0
      ? [{ id: 'onFailure', type: 'task' as const, action: FAILURE_HANDLER_TASK, params: {} }, ...undo.map(taskStep)]
      : [])
  ];

  assertReadableTemplates(spec.id, steps);

  return {
    id: spec.id,
    document: {
      name: spec.name,
      ...(spec.description ? { description: spec.description } : {}),
      nodes: withDoors(authorFlow(steps), otherDoors),
      ...(spec.limits ? { limits: spec.limits } : {})
    }
  };
};

/**
 * A task of the space's own as `taskAction` reads it — what a `FunctionTask` of `@plitzi/sdk-runtime` is, and
 * only what a way into it needs: its address, its words and its params. Structural, so any task is one.
 */
export interface ActionTask {
  namespace: string;
  action: string;
  title: string;
  description?: string;
  params: Record<
    string,
    {
      type: unknown;
      label?: string;
      defaultValue?: unknown;
      required?: boolean;
      options?: unknown;
      maxLength?: number;
      min?: number;
      max?: number;
    }
  >;
}

/** The kinds of way in a task is reached by, each with its input left to the task unless written. */
export type TaskActionTrigger = ActionTriggerSpec extends infer Trigger
  ? Trigger extends ActionTriggerSpec
    ? Omit<Trigger, 'input'> & { input?: Record<string, ActionField> }
    : never
  : never;

export interface TaskActionOptions {
  trigger: TaskActionTrigger | TaskActionTrigger[];
  /** Left out, `<namespace>-<action>` with the action in kebab case: `orders.saveDraft` is `orders-save-draft`. */
  id?: string;
  /** Left out, the task's `title`. */
  name?: string;
  /** Left out, the task's `description`. */
  description?: string;
  /** Left out, the task's whole result. */
  output?: string | AnswerSpec;
  limits?: ActionLimits;
}

/** What a param of a task takes in from a caller: the same value, as the field of an action's input. */
const fieldTypeOf = (type: unknown): ActionField['type'] => {
  if (type === 'number' || type === 'boolean') {
    return type;
  }

  return type === 'codemirror-json' || type === 'elements' || type === 'list' ? 'json' : 'text';
};

/**
 * A task's params as the input of an action that runs it: each param a field, with its label, default, need and limits —
 * so a caller reads `min`/`max`/`maxLength` off the action, and a value outside them is refused before the task runs.
 */
const inputOf = (params: ActionTask['params']): Record<string, ActionField> =>
  Object.fromEntries(
    Object.entries(params).map(([key, param]) => {
      const { defaultValue } = param;
      const field: ActionField = {
        type: fieldTypeOf(param.type),
        ...(param.label ? { label: param.label } : {}),
        ...(typeof defaultValue === 'string' || typeof defaultValue === 'number' || typeof defaultValue === 'boolean'
          ? { defaultValue }
          : {}),
        ...(param.required ? { required: true } : {}),
        ...(param.maxLength !== undefined ? { maxLength: param.maxLength } : {}),
        ...(param.min !== undefined ? { min: param.min } : {}),
        ...(param.max !== undefined ? { max: param.max } : {})
      };

      return [key, field];
    })
  );

const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** What a task takes, from its `run` — any object, for a task described without one. */
type TaskInput<Task> = Task extends { run: (params: infer Params, ...rest: never[]) => unknown }
  ? Params
  : Record<string, unknown>;

/** What a task answers, from its `run` — awaited: a page receives the value, never the promise. */
type TaskOutput<Task> = Task extends { run: (...args: never[]) => infer Result } ? Awaited<Result> : unknown;

/**
 * A server action that runs one of the space's tasks and answers its result — the way in a task is reached by from a
 * page (`call`), the HTML (`render`) or anywhere else, written once: the task's params are the action's input, its
 * title and description the action's, its address the id.
 *
 * ```ts
 * export const make = taskAction(tasks.make, { trigger: { type: 'call', access: 'public' } });
 * runServerAction({ actionId: make.id, input: { title: '{{ state.title }}' } });
 * ```
 *
 * An action of more than one step, or one whose input is not the task's params, is a `defineAction`.
 */
export const taskAction = <Task extends ActionTask>(
  task: Task,
  { trigger, id, name, description, output, limits }: TaskActionOptions
): TypedActionEntry<TaskInput<Task>, TaskOutput<Task>> => {
  const input = inputOf(task.params);
  const triggers = (Array.isArray(trigger) ? trigger : [trigger]).map((each): ActionTriggerSpec => ({
    ...each,
    input: each.input ?? input
  }));
  const about = description ?? task.description;
  // The same document `defineAction` writes; only the types it is known by are the task's.
  const entry: ActionEntry = defineAction({
    id: id ?? `${task.namespace}-${kebab(task.action)}`,
    name: name ?? task.title,
    ...(about ? { description: about } : {}),
    trigger: triggers.length === 1 ? triggers[0] : triggers,
    steps: [{ id: 'result', task: `${task.namespace}.${task.action}` }],
    ...(output ? { output } : {}),
    ...(limits ? { limits } : {})
  });

  return entry;
};
