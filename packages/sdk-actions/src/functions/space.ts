import { createHash } from 'node:crypto';

import { serverLog } from '@plitzi/sdk-kernel/log';
import { ActionRefusal, FunctionFailure, invocationContextOf } from '@plitzi/sdk-shared/functions';

import { buildFunctions, FunctionsBuildError } from './build';
import { answerCall, readCall } from './capabilities';
import { invocationLimitsFor } from './config';
import { functionContextFor } from './context';
import { readManifest } from './manifest';
import { ActionRunError, RunLimitReached } from '../engine/runtime/errors';
import { taskName } from '../engine/tasks/names';

import type { FunctionsSource } from './build';
import type { FunctionsConfig } from './config';
import type { FunctionScope } from './scope';
import type { ActionTask, ActionTaskRegistry, RegisteredTask } from '../engine/types';
import type { FunctionsManifest, FunctionsProblem, FunctionAskedLimits } from '@plitzi/sdk-shared';
import type {
  FunctionFailureReason,
  FunctionsBundle,
  FunctionLimits,
  FunctionRunner,
  FunctionUsage,
  SpaceFunctions
} from '@plitzi/sdk-shared/functions';

/**
 * A space's tasks as the registry holds them — each run by the runner, answering the code's calls with the run's own
 * {@link FunctionContext}: the same one native functions get, built by the same function. Each is given what
 * `limitsFor` answers for what it asked: its own limits, over its functions' — or refused, before it runs, a size its
 * plan does not include.
 */
const spaceTasks = (
  functions: SpaceFunctions,
  runner: FunctionRunner,
  limitsFor: (asked: FunctionAskedLimits) => { limits: FunctionLimits; sizeRefusal?: string },
  { admit, onUsage }: Pick<FunctionsConfig, 'admit' | 'onUsage'> = {},
  scope?: FunctionScope
): ActionTask<Record<string, unknown>>[] =>
  functions.manifest.tasks.map(task => {
    const name = taskName(task);
    const { limits, sizeRefusal } = limitsFor({ ...functions.manifest.limits, ...task.limits });

    return {
      namespace: task.namespace,
      action: task.action,
      title: task.title,
      ...(task.description ? { description: task.description } : {}),
      params: task.params,
      run: async (params, ctx) => {
        // The account's CPU over the minute, or its plan's compute for the period, spent: a limit its plan sets.
        const refusal = await admit?.(ctx.spaceId);
        if (refusal) {
          throw new RunLimitReached(refusal.limit, refusal.message);
        }

        if (sizeRefusal) {
          throw new FunctionFailure('memory', sizeRefusal);
        }

        const fnCtx = await functionContextFor(
          ctx,
          functions.manifest.hosts,
          scope,
          functions.manifest.oauth,
          functions.manifest.jobs
        );
        let ok = false;
        let spent: FunctionUsage | undefined;
        try {
          const value = await runner.invoke({
            bundle: functions.bundle,
            invocation: { kind: 'task', name, params, context: invocationContextOf(fnCtx) },
            limits,
            answer: call => answerCall(fnCtx, readCall(call)),
            signal: ctx.signal,
            onUsage: usage => {
              spent = usage;
            },
            // A runner's queue, a turn at its CPU: the run's time limit moves by it, never the code's to have spent.
            ...(ctx.waited ? { onWaited: ctx.waited } : {})
          });
          ok = true;

          return value;
        } catch (error) {
          // What the code refused with was written for whoever asked: it reaches them, as a platform step's refusal does.
          if (error instanceof FunctionFailure && error.reason === 'refused') {
            throw new ActionRefusal(error.message);
          }

          // A runner short of memory, or none to reach, took nothing: the run is over capacity, said with a retry —
          // never the code's error, which it never got to run.
          if (error instanceof FunctionFailure && (error.reason === 'busy' || error.reason === 'unreachable')) {
            throw new ActionRunError('over_capacity', error.message);
          }

          throw error;
        } finally {
          if (spent) {
            onUsage?.({
              spaceId: ctx.spaceId,
              environment: ctx.environment,
              task: name,
              ok,
              usage: spent,
              memoryMb: limits.memoryMb
            });
          }
        }
      }
    };
  });

/**
 * The deployment's tasks, a space's and its plugins', one registry: neither ever answers a name the deployment's already
 * does, and a plugin's are named after it (`<type>.<action>`), so they meet nobody else's.
 */
const composeRegistry = (
  base: ActionTaskRegistry,
  tasks: { task: ActionTask<Record<string, unknown>>; origin: 'space' | 'plugin' }[]
): ActionTaskRegistry => {
  const own = new Map<string, RegisteredTask>();
  tasks.forEach(({ task, origin }) => {
    const name = taskName(task);
    if (!base.get(name) && !own.has(name)) {
      own.set(name, { ...task, name, origin });
    }
  });

  return {
    get: name => base.get(name) ?? own.get(name),
    list: () => [...base.list(), ...own.values()]
  };
};

const REGISTRY_CACHE = 500;

export type SpaceRegistries = {
  /**
   * The tasks one run of that space can use: the deployment's, its own functions' when it has any, and those of the
   * plugins it uses that bring a server half (by plugin type).
   */
  registryFor: (
    functions: SpaceFunctions | undefined,
    plugins?: Readonly<Record<string, SpaceFunctions>>
  ) => ActionTaskRegistry;
};

/** Whose functions they are, as a refusal names them. */
const whoseFunctions = (scope?: FunctionScope): string =>
  scope ? `plugin "${scope.plugin}"'s functions` : "the space's own functions";

/** Why functions with no runner here cannot run, and what every server that runs the space's actions is given. */
const noRunnerProblem = (scope?: FunctionScope): string =>
  `this server has no runner for ${whoseFunctions(scope)}: give every server that runs the space's actions — the ` +
  'page server, and each worker — `functions: { runner: createRemoteRunner({ url, secret }) }`';

/**
 * The tasks of functions this server has no runner for, kept under their names: a run that uses one is refused saying
 * why — never "no such task", which sent a deployment that forgot a worker's runner looking for a typo.
 */
const unrunnableTasks = (functions: SpaceFunctions, scope?: FunctionScope): ActionTask<Record<string, unknown>>[] =>
  functions.manifest.tasks.map(task => ({
    namespace: task.namespace,
    action: task.action,
    title: task.title,
    ...(task.description ? { description: task.description } : {}),
    params: task.params,
    run: () =>
      Promise.reject(
        new ActionRunError(
          'failed',
          `"${taskName(task)}" is one of ${whoseFunctions(scope)}, and ${noRunnerProblem(scope)}`
        )
      )
  }));

/**
 * Registries per space bundle, built once per bundle and limits — a space's functions change when they are saved, and
 * a saved bundle is a new id.
 */
export const createSpaceRegistries = (base: ActionTaskRegistry, config: FunctionsConfig = {}): SpaceRegistries => {
  const cache = new Map<string, ActionTaskRegistry>();
  /** The bundles said once to have no runner here: a deployment that forgot one hears it, not on every run. */
  const saidUnrunnable = new Set<string>();

  return {
    registryFor: (functions, plugins = {}) => {
      // Each with the runner it names, else the deployment's: without one, its code has nowhere to run here.
      const found = [
        ...(functions ? [{ functions, scope: undefined }] : []),
        ...Object.entries(plugins).map(([plugin, own]) => ({ functions: own, scope: { plugin } }))
      ].map(({ functions: own, scope }) => ({ functions: own, scope, runner: own.runner ?? config.runner }));
      if (found.length === 0) {
        return base;
      }

      // What each task asked is in its bundle; what bounds it is the space's plan and the deployment's.
      const key = found
        .map(
          ({ functions: own, scope, runner }) =>
            `${scope?.plugin ?? ''}:${own.bundle.id}:${runner ? JSON.stringify(own.limits ?? {}) : 'no runner'}`
        )
        .join('|');
      const cached = cache.get(key);
      if (cached) {
        return cached;
      }

      const registry = composeRegistry(
        base,
        found.flatMap(({ functions: own, runner, scope }) => {
          const origin = scope ? ('plugin' as const) : ('space' as const);
          if (!runner) {
            if (!saidUnrunnable.has(own.bundle.id)) {
              saidUnrunnable.add(own.bundle.id);
              serverLog.warn('Actions', `A run asked for ${whoseFunctions(scope)}, and ${noRunnerProblem(scope)}`);
            }

            return unrunnableTasks(own, scope).map(task => ({ task, origin }));
          }

          const limitsFor = (asked: FunctionAskedLimits) => invocationLimitsFor(config.limits, own.limits, asked);

          return spaceTasks(own, runner, limitsFor, config, scope).map(task => ({ task, origin }));
        })
      );
      cache.set(key, registry);
      if (cache.size > REGISTRY_CACHE) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) {
          cache.delete(oldest);
        }
      }

      return registry;
    }
  };
};

/** Functions whose code is already in hand — prepared a moment ago, or a deployment's own — as a run reaches them. */
export const functionsInHand = ({
  bundle,
  manifest
}: {
  bundle: FunctionsBundle;
  manifest: FunctionsManifest;
}): SpaceFunctions => ({ bundle: { id: bundle.id, load: () => Promise.resolve(bundle.code) }, manifest });

/** A source made ready to store: the bundle whole — storing is the one place its code travels — and what it declared. */
/**
 * `unavailable`: no runner answered to read the code (unreachable, gone mid-read, or full) — the platform's failure,
 * said apart from the code's problems so nobody is sent to fix code that is not at fault. Its detail (an address, a
 * socket error) is the platform's to log, never the writer's to read.
 */
export type PreparedFunctions =
  | { ok: true; functions: { bundle: FunctionsBundle; manifest: FunctionsManifest } }
  | { ok: false; problems: FunctionsProblem[] }
  | { ok: false; unavailable: { reason: FunctionFailureReason; detail: string } };

/** Why a source was not made ready, in one text: each problem of the code, or what kept the runner from reading it. */
export const whyNotPrepared = (prepared: Exclude<PreparedFunctions, { ok: true }>): string =>
  'problems' in prepared ? prepared.problems.map(problem => problem.message).join('\n') : prepared.unavailable.detail;

/** The runner's own failures: the code was never read, so nothing about it is known. */
const PLATFORM_FAILURES: ReadonlySet<FunctionFailureReason> = new Set(['unreachable', 'lost', 'busy']);

/**
 * A space's source made ready to save: built, read by the runner, and checked — the only way a space's functions are
 * stored, so what is stored always passed every rule. `reserved` is every namespace the deployment's own tasks use;
 * `ceilings`, the most it gives one invocation — what a task may ask for; `scope`, a plugin's server half rather than a
 * space's (its tasks named after it, its routes its own).
 */
export const prepareFunctions = async (
  source: FunctionsSource,
  runner: FunctionRunner,
  reserved: ReadonlySet<string>,
  ceilings: FunctionLimits,
  scope?: FunctionScope
): Promise<PreparedFunctions> => {
  let code: string;
  try {
    ({ code } = await buildFunctions(source));
  } catch (error) {
    if (error instanceof FunctionsBuildError) {
      return { ok: false, problems: error.problems };
    }

    throw error;
  }

  const bundle = { id: createHash('sha256').update(code).digest('hex'), code };
  let declared: unknown;
  try {
    declared = await runner.describe(bundle);
  } catch (error) {
    if (error instanceof FunctionFailure && PLATFORM_FAILURES.has(error.reason)) {
      return { ok: false, unavailable: { reason: error.reason, detail: error.message } };
    }

    return {
      ok: false,
      problems: [{ message: error instanceof Error ? error.message : String(error) }]
    };
  }

  const { manifest, problems } = readManifest(declared, reserved, ceilings, scope);

  return problems.length
    ? { ok: false, problems: problems.map(message => ({ message })) }
    : { ok: true, functions: { bundle, manifest } };
};
