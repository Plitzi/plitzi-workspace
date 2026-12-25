import { z } from 'zod';

import { SUGGESTIONS_NOTE } from '@plitzi/sdk-authoring';
import { placeKey } from '@plitzi/sdk-shared/branches';
import { deepEqual } from '@plitzi/sdk-shared/helpers';
import { storageNeedsPlan } from '@plitzi/sdk-shared/network';
import { generateCache } from '@plitzi/sdk-style';

import { changedResources, conflictMessage, detectConflicts, resolvedElements } from './writeResult';
import { CodeGrantError, dataFileUri, dataUri, functionFileUri, functionsUri } from '../../helpers';
import { waitingOn } from '../comments';
import { isCodeOp, operations } from '../operations';
import { draftBatch } from '../shared/draftBatch';
import { effectsOf } from '../shared/effects';
import { branch, environment } from '../shared/environment';
import { fullPage, lookAt, pageRef, routeParams, viewport } from '../shared/look';
import { pageOfBatch } from '../shared/pageOfBatch';
import { reason, threadId } from '../shared/reason';
import { AGAIN, REPEATED, batchKey, forgetRefused, isItsOwn, noteRefused, timesRefused } from '../shared/repeats';
import { defineTool, imageResult } from '../shared/tool';

import type { Space } from '../../helpers';
import type { ApplyInput, Env, Persisters, ValidationError, WriteResponse } from '../../types';
import type { DataRefusal, DataSaveResult, FunctionsRefusal, FunctionsSaveResult } from '@plitzi/sdk-shared';

export const applyShape = {
  environment,
  branch,
  dryRun: z
    .boolean()
    .optional()
    .describe(
      'Validate and apply in memory only, WITHOUT persisting. Returns the same result (changed versions + full ' +
        'element detail) so you can inspect the outcome and decide on more changes before committing for real.'
    ),
  expectedResourceVersions: z
    .record(z.string(), z.string())
    .optional()
    .describe('Resource URI → the stateVersion you read; guards against concurrent edits'),
  operations,
  reason,
  threadId,
  look: z
    .enum(['html', 'image', 'accessibility', 'both'])
    .optional()
    .describe(
      'Also render the page: with dryRun, as the batch would leave it (nothing saved); without, as it was saved. ' +
        '"html" the markup, "image" a PNG, "accessibility" the outline a screen reader reads (text, far cheaper than ' +
        'an image), "both" image and outline. Check, look and then save with the same operations — written once.'
    ),
  pageRef: pageRef.describe('The page to look at, by name; defaults to the one the batch changes, else the home'),
  routeParams,
  viewport,
  fullPage
};

export const NOTHING_CHANGED = 'Nothing changed: every operation left the space as it was.';

const noWarnings = (warnings: string[]): string[] | undefined => (warnings.length > 0 ? warnings : undefined);

/** The suggestions a batch opened up, with what to do with them — nothing when there are none. */
const offered = (suggestions: string[]): { suggestions?: string[]; suggestionsNote?: string } =>
  suggestions.length > 0 ? { suggestions, suggestionsNote: SUGGESTIONS_NOTE } : {};

/**
 * Whether the batch left a store as the space holds it. A write sent again — a client that timed out and retried, an
 * agent that lost the answer — reads the space as the first left it, and its operations change nothing: written again,
 * it would be a second entry in the space's history for an edit nobody made. Strict the other way: any difference, an
 * `undefined` beside a missing key included, is written.
 */
const unchanged = (before: unknown, after: unknown, skip?: string[]): boolean =>
  deepEqual(before, after, 'soft', { skip });

/** Why the platform did not save the functions, as the batch's errors: each problem where it is, or the refusal. */
const functionsErrors = (saved: Exclude<FunctionsSaveResult, { ok: true }>, env: Env): ValidationError[] =>
  'problems' in saved
    ? saved.problems.map(problem => ({
        code: 'bad-value',
        path: problem.file ? `functions/${problem.file}${problem.line ? `:${String(problem.line)}` : ''}` : 'functions',
        message: problem.message,
        hint: `Fix it with upsertFunctionFile; read ${functionFileUri(env, problem.file ?? 'index.ts')} for the file`
      }))
    : [functionsRefusalError(saved.refusal, env)];

/** The plan keeps none, or its storage is full — a person's to change, so sent again it is refused again — or it did not answer. */
const storageRefusalError = ({ status, error }: { status: number; error: string }, path: string): ValidationError =>
  status === 503
    ? { code: 'unanswered', path, message: error, hint: 'Send the same batch again in a minute, unchanged' }
    : {
        code: 'not-allowed',
        path,
        message: error,
        hint: 'Sent again it is refused again: tell the person what the message says, and leave this out of the batch'
      };

/** Each refusal said as what it is: a copy moved on, no room left to keep code in, or the platform's runner away. */
const functionsRefusalError = (refusal: FunctionsRefusal, env: Env): ValidationError => {
  switch (refusal.limit) {
    case 'version':
      return {
        code: 'changed-since',
        path: 'functions',
        message: refusal.error,
        hint: `Read ${functionsUri(env)} again and redo the change on the current files`
      };
    case 'storage':
      return storageRefusalError(refusal, 'functions');
    case 'runner':
      return {
        code: 'unanswered',
        path: 'functions',
        message: refusal.error,
        hint: 'The platform’s fault, not the code’s: send the same batch again in a minute, unchanged'
      };
  }
};

const dataErrors = (saved: Exclude<DataSaveResult, { ok: true }>, env: Env): ValidationError[] =>
  'problems' in saved
    ? saved.problems.map(problem => ({
        code: 'bad-value',
        path: `data/${problem.file}`,
        message: problem.message,
        hint: `Fix it with upsertDataFile, or deleteDataFile; read ${dataFileUri(env, problem.file)} for the file`
      }))
    : [dataRefusalError(saved.refusal, env)];

/** Each refusal said as what it is: only a copy moved on is read again and redone — a plan answers the same each time. */
const dataRefusalError = (refusal: DataRefusal, env: Env): ValidationError => {
  switch (refusal.limit) {
    case 'version':
      return {
        code: 'changed-since',
        path: 'data',
        message: refusal.error,
        hint: `Read ${dataUri(env)} again and redo the change on the current files`
      };
    case 'storage':
      return storageRefusalError(refusal, 'data');
    case 'size':
      return {
        code: 'bad-value',
        path: 'data',
        message: refusal.error,
        hint: 'Keep in the data what pages read whole, and the rest behind a connector or a server action'
      };
  }
};

/**
 * What the batch would keep that the space's plan keeps none of, refused as saving it is: known from the plan alone, so a
 * dry run says it too — one answered as if it would be saved, and the agent built the page that reads the file.
 */
const planErrors = (space: Space, changed: { functions: boolean; data: boolean }): ValidationError[] => {
  const plan = storageNeedsPlan(space.entitlements);
  if (!plan) {
    return [];
  }

  const refused = (kept: string, path: string): ValidationError =>
    storageRefusalError(
      {
        status: 402,
        error: `Keeping ${kept} is included in the ${plan.requires} plan and above — this space is on ${space.entitlements?.tierLabel ?? 'a lower one'}. Upgrade: ${plan.upgradeUrl}`
      },
      path
    );

  return [
    ...(changed.functions ? [refused('the space’s own functions', 'functions')] : []),
    ...(changed.data ? [refused('data files', 'data')] : [])
  ];
};

export const apply = async (
  input: ApplyInput,
  space: Space,
  persisters?: Persisters,
  /** Where it is written: the draft unless the call named a branch of it. */
  env: Env = { environment: 'main' }
): Promise<WriteResponse> => {
  // First, before anything is read into a draft: a batch written against versions that have moved on is answered
  // with the conflict whatever else is wrong with it, since the agent has to read again before it can fix anything.
  const conflicts = detectConflicts(space, env, input.expectedResourceVersions);
  if (conflicts.length > 0) {
    return {
      applied: false,
      persisted: false,
      summary: { created: 0, updated: 0, deleted: 0 },
      changed: [],
      conflict: { message: conflictMessage, conflicts }
    };
  }

  // Refused before anything is saved, a dry run too: the stores are written one by one, and the code is among them.
  if (persisters?.codeRefusal !== undefined && input.operations.some(op => isCodeOp(op.type))) {
    throw new CodeGrantError(persisters.codeRefusal);
  }

  // All-or-nothing: the batch runs on a copy, and a refusal at any stage discards it — nothing persists.
  const result = draftBatch(space, env, input.operations);
  if (!result.ok) {
    return {
      applied: false,
      persisted: false,
      summary: { created: 0, updated: 0, deleted: 0 },
      changed: [],
      errors: result.errors,
      warnings: noWarnings(result.warnings)
    };
  }

  const { draft, outcome, suggestions } = result;
  // What the batch did, read off the space before and after it: what the answer reports, not what was asked.
  const effects = effectsOf(space, draft);
  const warnings = effects.length > 0 ? result.warnings : [NOTHING_CHANGED, ...result.warnings];

  const changesFunctions = outcome.changedFunctions && !unchanged(space.functions?.files, draft.functions?.files);
  const changesData = outcome.changedData && !unchanged(space.data?.files, draft.data?.files);
  const overPlan = planErrors(space, { functions: changesFunctions, data: changesData });
  if (overPlan.length > 0) {
    return {
      applied: false,
      persisted: false,
      summary: { created: 0, updated: 0, deleted: 0 },
      changed: [],
      errors: overPlan,
      warnings: noWarnings(warnings)
    };
  }

  // Dry run: everything is applied to the in-memory draft and reported (changed versions + full element detail),
  // but nothing is persisted — the agent inspects the outcome, then re-runs without dryRun to commit.
  if (input.dryRun) {
    return {
      applied: false,
      dryRun: true,
      summary: { created: outcome.created, updated: outcome.updated, deleted: outcome.deleted },
      effects,
      changed: changedResources(draft, env, outcome.staleResources),
      elements: resolvedElements(draft, env, outcome.elementRefs),
      warnings: noWarnings(warnings),
      ...offered(suggestions)
    };
  }

  // The functions first: they are built and checked as they are saved, so this is where a batch can still be refused —
  // and it has to be before anything else is written, or a refusal here would leave the rest of the batch saved.
  // Every store this batch had something for and no persister: said by name, never only as `persisted: false`.
  const unsaved: string[] = [];
  if (changesFunctions && draft.functions) {
    if (persisters?.saveFunctions) {
      const saved = await persisters.saveFunctions(draft.functions.files, space.functions?.version ?? '');
      if (!saved.ok) {
        return {
          applied: false,
          persisted: false,
          summary: { created: 0, updated: 0, deleted: 0 },
          changed: [],
          errors: functionsErrors(saved, env),
          warnings: noWarnings(warnings)
        };
      }
    } else {
      unsaved.push('the functions');
    }
  }

  // The data next, for the same reason: what it is checked for as it is saved (a path, the weight, a newer copy) can
  // still refuse the batch, before the documents are written.
  if (changesData && draft.data) {
    if (persisters?.saveData) {
      const saved = await persisters.saveData(draft.data.files, space.data?.version ?? '');
      if (!saved.ok) {
        return {
          applied: false,
          persisted: false,
          summary: { created: 0, updated: 0, deleted: 0 },
          changed: [],
          errors: dataErrors(saved, env),
          // Stores are saved one by one: the functions of this batch, saved just above, stay saved.
          warnings: noWarnings([
            ...(outcome.changedFunctions && persisters.saveFunctions
              ? ['The functions of this batch were saved; the data was not — apply the data again once fixed']
              : []),
            ...warnings
          ])
        };
      }
    } else {
      unsaved.push('the data');
    }
  }

  // `cache` is compiled from the rest below: the same rules, the same stylesheet.
  if (outcome.changedStyle && !unchanged(space.style, draft.style, ['cache'])) {
    if (persisters?.style) {
      // Compiled here, not left to the persister. The renderer serves `style.cache` and nothing else, so a document
      // stored without recompiling it is a page that keeps showing the old CSS — and the adapter contract asking
      // every deployment to remember `generateCache` made that a bug each of them could write independently, in
      // the one place where getting it wrong looks like the edit never happened. `plitzi_render` already compiled
      // it on its own path; this is the same line on the path that persists.
      draft.style.cache = generateCache(draft.style);
      await persisters.style(draft.style);
    } else {
      unsaved.push('the style');
    }
  }

  // The document after its style: a builder shown the change as it arrives draws each new element with the classes it
  // already has, never a moment without them.
  if (outcome.changedSchema && !unchanged(space.schema, draft.schema)) {
    if (persisters?.schema) {
      await persisters.schema(draft.schema);
    } else {
      unsaved.push('the schema');
    }
  }

  // Connectors are rows, not a document: only the ones this batch touched are written, and a delete is its own
  // call. A connector the batch created and then removed appears in neither list, so nothing is written for it.
  for (const id of outcome.changedConnectors) {
    const entry = draft.connectors.find(item => item.id === id);
    if (
      entry &&
      unchanged(
        space.connectors.find(item => item.id === id),
        entry
      )
    ) {
      continue;
    }

    if (entry && persisters?.saveConnector) {
      await persisters.saveConnector(entry);
    } else {
      unsaved.push(`connector ${id}`);
    }
  }

  for (const id of outcome.deletedConnectors) {
    if (persisters?.deleteConnector) {
      await persisters.deleteConnector(id);
    } else {
      unsaved.push(`the removal of connector ${id}`);
    }
  }

  // Actions are rows too, and follow the connectors' rule exactly: only what this batch touched is written, a
  // delete is its own call, and one created and then removed in the same batch is written nowhere.
  for (const id of outcome.changedActions) {
    const entry = draft.actions.find(item => item.id === id);
    if (
      entry &&
      unchanged(
        space.actions.find(item => item.id === id),
        entry
      )
    ) {
      continue;
    }

    if (entry && persisters?.saveAction) {
      await persisters.saveAction(entry);
    } else {
      unsaved.push(`action ${id}`);
    }
  }

  for (const id of outcome.deletedActions) {
    if (persisters?.deleteAction) {
      await persisters.deleteAction(id);
    } else {
      unsaved.push(`the removal of action ${id}`);
    }
  }

  return {
    applied: true,
    persisted: unsaved.length === 0,
    summary: { created: outcome.created, updated: outcome.updated, deleted: outcome.deleted },
    effects,
    changed: changedResources(draft, env, outcome.staleResources),
    elements: resolvedElements(draft, env, outcome.elementRefs),
    warnings: noWarnings([
      ...(unsaved.length > 0 ? [`NOT saved: ${unsaved.join(', ')} — this server has no store to save it in`] : []),
      ...warnings
    ]),
    ...offered(suggestions)
  };
};

export const applyTool = defineTool({
  name: 'plitzi_apply',
  title: 'Apply',
  description:
    'Validate, apply and persist a batch of operations atomically. Returns `effects` (what it changed, read off the ' +
    'space), the changed resources’ new versions and each created or updated element’s detail. Pass dryRun to apply in memory only ' +
    '(inspect the outcome without committing), and `look` to see the page as the batch leaves it. Rejects the whole batch on any error or version conflict — INCLUDING ' +
    'a pre-existing malformation in any resource the batch touches (fix it in the same batch to unblock the save).',
  inputShape: applyShape,
  carriesOperations: true,
  access: 'write',
  run: async (input, ctx) => {
    const key = batchKey(`${String(ctx.spaceId ?? '')}:${placeKey(ctx.env)}`, input.operations);
    const result = await apply(input, ctx.space, ctx.persisters, ctx.env);
    if (result.errors?.length) {
      if (!isItsOwn(result.errors)) {
        return result;
      }

      const before = timesRefused(key);
      noteRefused(key);
      if (before >= 2) {
        return { ...REPEATED, errors: result.errors };
      }

      return before === 1 ? { ...result, again: AGAIN } : result;
    }

    forgetRefused(key);
    // What people said about the elements just written, still waiting: answered by the agent, or known to be open.
    const waiting =
      result.applied && !result.dryRun
        ? await waitingOn(
            ctx,
            (result.elements ?? []).map(element => element.ref)
          )
        : [];
    const answered = waiting.length > 0 ? { ...result, comments: waiting } : result;
    if (!input.look || (!result.applied && !result.dryRun)) {
      return answered;
    }

    const look = await lookAt(ctx, {
      pageRef: input.pageRef ?? pageOfBatch(ctx.space.schema, input.operations),
      routeParams: input.routeParams,
      operations: result.dryRun ? input.operations : undefined,
      view: input.look,
      viewport: input.viewport,
      fullPage: input.fullPage
    });
    if ('refused' in look) {
      return { ...answered, look: look.refused };
    }

    return look.images.length > 0
      ? imageResult(look.images, { ...answered, look: look.meta })
      : { ...answered, look: look.meta };
  }
});
