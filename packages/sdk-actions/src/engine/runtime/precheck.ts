import { accessRefusal, triggerAccess, triggerInput } from '@plitzi/sdk-shared/actions';

import { ActionRunError } from './errors';
import { applyFields } from './scope';
import { findTriggerNode, triggerParams } from './triggers';

import type { ActionAccess, ActionEntry, ActionTriggerType, ElementInteraction, RunUser } from '@plitzi/sdk-shared';

export type PrecheckParams = {
  trigger: ActionTriggerType;
  input: Record<string, unknown>;
  /** Who asks, as the session named them — or, for a call kept in the queue, as it named them then. */
  user?: RunUser;
  /** Chain of run ids that caused this one. A run naming its own action is a loop. */
  lineage?: string[];
};

/** The entry point that was cleared, and the input that survived its contract. */
export type PrecheckResult = { trigger: ElementInteraction; values: Record<string, unknown> };

const authorize = (access: ActionAccess | undefined, kind: ActionTriggerType, user?: RunUser) => {
  // A schedule has no caller: nothing about a clock is a session, and demanding a rule here would only invite one
  // that means nothing. Nor has a run set for later — the run that set it was the one let in. Every other way in
  // states its own — the validator refuses a document that does not.
  if (kind === 'schedule' || kind === 'later') {
    return;
  }

  const refusal = accessRefusal(access, user);
  // An address the deployment asks to confirm, not yet confirmed, is nobody an action for signed-in people takes.
  if (!refusal && user?.confirming && access && access.mode !== 'public') {
    throw new ActionRunError(
      'unverified',
      'Confirm your email address first: open the link we sent you, then try again.'
    );
  }

  if (refusal === 'unauthenticated') {
    throw new ActionRunError('unauthenticated', 'This action requires a signed-in visitor');
  }

  if (refusal) {
    throw new ActionRunError(
      'forbidden',
      access ? 'This action requires permissions the caller does not hold' : 'This trigger declares no access rule'
    );
  }
};

/**
 * Everything that decides whether a run may happen at all, before it costs anything.
 *
 * One implementation, two callers, on purpose. The RUNNER calls it because a deployment mounting its own trigger
 * goes straight there, and a check that lived only in the endpoint would be a check a custom trigger silently
 * skips. The ENDPOINT calls it first because these are pure and cheap, and a refusal that has already taken a
 * concurrency slot and a metering event teaches callers to retry harder for something that was never going to run.
 *
 * Everything it reads about the caller — may they, and with what — is on the TRIGGER STEP, so an action reachable
 * both by a signed webhook and by a page call answers each on its own terms instead of on the loosest of the two.
 *
 * Returns the entry point and the coerced input, so neither caller has to find or validate either twice.
 */
export const precheckRun = (entry: ActionEntry, params: PrecheckParams): PrecheckResult => {
  const { document } = entry;
  const trigger = findTriggerNode(document.nodes, params.trigger);
  if (!trigger) {
    throw new ActionRunError('forbidden', `This action cannot be started by a "${params.trigger}" trigger`);
  }

  // Switched off rather than absent, and the caller hears which: an action is on when a way into it is, so there
  // is no second, action-wide switch that could disagree with this one.
  if (!trigger.enabled) {
    throw new ActionRunError('disabled', `This action's "${params.trigger}" trigger is switched off`);
  }

  // Catches the loop through the outside world: an action whose HTTP step reaches its own webhook.
  if (params.lineage?.includes(entry.id)) {
    throw new ActionRunError('recursion', 'This action already appears in the run lineage');
  }

  const stepParams = triggerParams(trigger);
  authorize(triggerAccess(stepParams), params.trigger, params.user);

  const { values, missing, invalid } = applyFields(triggerInput(stepParams), params.input);
  if (missing.length > 0 || invalid.length > 0) {
    throw new ActionRunError('invalid_input', `Invalid input: ${[...missing, ...invalid].join(', ')}`);
  }

  return { trigger, values };
};
