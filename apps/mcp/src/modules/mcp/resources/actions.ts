import { actionTriggers, isActionEnabled, triggerAccess, triggerInput } from '@plitzi/sdk-shared/actions';

import { actionTasksUri, actionUri, actionsUri, afterPrefix, findActionEntry } from '../helpers';
import { envelope } from './envelope';

import type { Space } from '../helpers';
import type { Env, ResourceEnvelope } from '../types';
import type { ActionEntry, ActionTriggerParams } from '@plitzi/sdk-shared';

/**
 * What a `runServerAction` step needs to know without opening the flow: what the action is called, whether it can
 * run at all, and — per way in — who may use it and what it takes. The steps themselves are one read away: they
 * are the longest part and the part a caller never has to know.
 *
 * Derived from the trigger STEPS rather than read off the document, because that is where they live now: an action
 * open to a signed webhook and to a session-only page call says so once per entry point.
 */
const summarize = (entry: ActionEntry) => {
  const { document } = entry;
  const triggers = actionTriggers(document).map(node => {
    const params = node.params as ActionTriggerParams;

    return {
      kind: node.action,
      enabled: node.enabled,
      ...(params.access === undefined ? {} : { access: triggerAccess(params) }),
      input: triggerInput(params)
    };
  });

  return {
    ref: entry.id,
    name: document.name,
    ...(document.description === undefined ? {} : { description: document.description }),
    enabled: isActionEnabled(document),
    triggers,
    output: document.output
  };
};

export const actionSummaries = (space: Space) => ({ actions: space.actions.map(summarize) });

/** What the plan leaves out by the namespace of its tasks: a step of one is refused, so an agent is not offered it. */
const CAPABILITY_OF: Readonly<Record<string, string>> = { tenant: 'tenants' };

/**
 * Every task by name, with what it is for: which there are is what choosing one takes, and its params are one read
 * away. Whole, the list was 30 KB, read before the first action of every space.
 */
const taskIndex = (space: Space, env: Env) => {
  const tasks: Record<string, Record<string, string>> = {};
  const notInPlan: Record<string, string> = {};
  for (const { name, namespace, title } of space.actionTasks ?? []) {
    const capability = space.entitlements?.capabilities[CAPABILITY_OF[namespace] ?? ''];
    if (capability && !capability.included) {
      notInPlan[namespace] = capability.requires ?? 'another plan';
      continue;
    }

    (tasks[namespace] ??= {})[name] = title;
  }

  return {
    tasks,
    one: `${actionTasksUri(env)}/{name or namespace} — its params, before a step runs it`,
    ...(Object.keys(notInPlan).length > 0 ? { notInPlan } : {})
  };
};

/** The tasks of one namespace (`kv`), or the one of that name (`kv.set`) — or, for neither, the namespaces there are. */
const tasksOf = (space: Space, wanted: string) => {
  const all = space.actionTasks ?? [];
  const tasks = all.filter(({ name, namespace }) => name === wanted || namespace === wanted);

  return tasks.length > 0 ? { tasks } : { tasks, namespaces: [...new Set(all.map(({ namespace }) => namespace))] };
};

/**
 * Action reads: the space's action listing and one document in full.
 *
 * The item read returns the document verbatim, steps included. That is server-side state a browser never sees, and
 * an agent authoring one has to read back what it wrote — the document holds no secret either way: a step NAMES a
 * credential, it does not carry one.
 */
export const readActionResource = (
  space: Space,
  env: Env,
  uri: string
): ResourceEnvelope<unknown> | null | undefined => {
  if (uri === actionsUri(env)) {
    return envelope(actionSummaries(space));
  }

  // Before the ref branch, so the vocabulary is never mistaken for an action called "tasks".
  if (uri === actionTasksUri(env)) {
    return envelope(taskIndex(space, env));
  }

  const wanted = afterPrefix(uri, `${actionTasksUri(env)}/`);
  if (wanted !== undefined) {
    return envelope(tasksOf(space, wanted));
  }

  const ref = afterPrefix(uri, actionUri(env, ''));
  if (ref === undefined) {
    return undefined;
  }

  const entry = findActionEntry(space, ref);

  return entry ? envelope({ ref: entry.id, document: entry.document }) : null;
};
