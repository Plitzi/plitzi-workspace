import { componentView, fail, findComponentByRef, pageUri, settingsUri } from '../../helpers';
import { isStyleOp } from '../operations';
import * as actions from '../operations/actions';
import * as connectors from '../operations/connectors';
import * as data from '../operations/data';
import * as functions from '../operations/functions';
import * as schema from '../operations/schema';
import * as style from '../operations/style';

import type { OpResult } from '../../helpers';
import type { Space } from '../../helpers';
import type { Env, MutationOutcome } from '../../types';
import type { Operation } from '../operations';

/** An op that names the root it works in. */
type RootedOperation = Extract<Operation, { pageRef: string }>;

const isRooted = (op: Operation): op is RootedOperation => 'pageRef' in op;

/**
 * An element op names its root with `pageRef`, and a component is one: the op runs on the component's tree as if it
 * were the space's only one — rooted at the component's root — so every element op works inside a component with no
 * code of its own. What it made stale is the component, read as `pages/<component>`.
 */
const executeRooted = (space: Space, env: Env, op: Operation): OpResult => {
  const component = isRooted(op) ? findComponentByRef(space.schema, op.pageRef) : undefined;
  if (!component || !isRooted(op)) {
    return executeOp(space, env, op);
  }

  const retargeted: RootedOperation = { ...op, pageRef: component.rootId };
  const result = executeOp(componentView(space, component), env, retargeted);

  return {
    ...result,
    staleResources: result.staleResources.map(uri =>
      uri === pageUri(env, component.rootId) ? pageUri(env, component.id) : uri
    )
  };
};

/** What a branch does not carry — each environment's flags, the redirects, the code, the data — refused there, never written to the draft. */
const NOT_ON_A_BRANCH: ReadonlySet<Operation['type']> = new Set([
  'upsertFlag',
  'deleteFlag',
  'upsertRedirect',
  'deleteRedirect',
  'upsertConnector',
  'patchConnector',
  'deleteConnector',
  'upsertAction',
  'patchAction',
  'deleteAction',
  'upsertFunctionFile',
  'deleteFunctionFile',
  'upsertDataFile',
  'patchDataFile',
  'deleteDataFile'
]);

const executeOp = (space: Space, env: Env, op: Operation): OpResult => {
  if (env.branch !== undefined && NOT_ON_A_BRANCH.has(op.type)) {
    return fail(
      'not-on-a-branch',
      op.type,
      `${op.type} is the draft's: the branch ${env.branch} carries the design alone — structure, styles, pages, components.`,
      'Make it on the draft (leave branch out), then merge the branch once it is approved; on the branch, keep to the design.'
    );
  }

  switch (op.type) {
    case 'upsertElement':
      return schema.upsertElement(space, env, op);
    case 'patchElement':
      return schema.patchElement(space, env, op);
    case 'deleteElement':
      return schema.deleteElement(space, env, op);
    case 'moveElement':
      return schema.moveElement(space, env, op);
    case 'addSpec':
      return schema.addSpec(space, env, op);
    case 'upsertPage':
      return schema.upsertPage(space, env, op);
    case 'deletePage':
      return schema.deletePage(space, env, op);
    case 'upsertLayout':
      return schema.upsertLayout(space, env, op);
    case 'deleteLayout':
      return schema.deleteLayout(space, env, op);
    case 'upsertFolder':
      return schema.upsertFolder(space, env, op);
    case 'deleteFolder':
      return schema.deleteFolder(space, env, op);
    case 'upsertVariable':
      return schema.upsertVariable(space, env, op);
    case 'deleteVariable':
      return schema.deleteVariable(space, env, op);
    case 'upsertFlag':
      return schema.upsertFlag(space, env, op);
    case 'deleteFlag':
      return schema.deleteFlag(space, env, op);
    case 'upsertRedirect':
      return schema.upsertRedirect(space, env, op);
    case 'deleteRedirect':
      return schema.deleteRedirect(space, env, op);
    case 'upsertBinding':
      return schema.upsertBinding(space, env, op);
    case 'patchBinding':
      return schema.patchBinding(space, env, op);
    case 'deleteBinding':
      return schema.deleteBinding(space, env, op);
    case 'upsertInteractionFlow':
      return schema.upsertInteractionFlow(space, env, op);
    case 'patchInteractionNode':
      return schema.patchInteractionNode(space, env, op);
    case 'deleteInteraction':
      return schema.deleteInteraction(space, env, op);
    case 'patchSettings':
      return schema.patchSettings(space, env, op);
    case 'upsertComponent':
      return schema.upsertComponent(space, env, op);
    case 'deleteComponent':
      return schema.deleteComponent(space, env, op);
    case 'upsertDefinition':
      return style.upsertDefinition(space, env, op);
    case 'upsertDefinitions':
      return style.upsertDefinitions(space, env, op);
    case 'patchDefinition':
      return style.patchDefinition(space, env, op);
    case 'deleteDefinition':
      return style.deleteDefinition(space, env, op);
    case 'upsertGlobalStyle':
      return style.upsertGlobalStyle(space, env, op);
    case 'patchGlobalStyle':
      return style.patchGlobalStyle(space, env, op);
    case 'deleteGlobalStyle':
      return style.deleteGlobalStyle(space, env, op);
    case 'upsertIdStyle':
      return style.upsertIdStyle(space, env, op);
    case 'patchIdStyle':
      return style.patchIdStyle(space, env, op);
    case 'deleteIdStyle':
      return style.deleteIdStyle(space, env, op);
    case 'upsertStyleVariable':
      return style.upsertStyleVariable(space, env, op);
    case 'deleteStyleVariable':
      return style.deleteStyleVariable(space, env, op);
    case 'upsertFont':
      return style.upsertFont(space, env, op);
    case 'deleteFont':
      return style.deleteFont(space, env, op);
    case 'upsertKeyframes':
      return style.upsertKeyframes(space, env, op);
    case 'deleteKeyframes':
      return style.deleteKeyframes(space, env, op);
    case 'upsertConnector':
      return connectors.upsertConnector(space, env, op);
    case 'patchConnector':
      return connectors.patchConnector(space, env, op);
    case 'deleteConnector':
      return connectors.deleteConnector(space, env, op);
    case 'upsertAction':
      return actions.upsertAction(space, env, op);
    case 'patchAction':
      return actions.patchAction(space, env, op);
    case 'deleteAction':
      return actions.deleteAction(space, env, op);
    case 'upsertFunctionFile':
      return functions.upsertFunctionFile(space, env, op);
    case 'deleteFunctionFile':
      return functions.deleteFunctionFile(space, env, op);
    case 'upsertDataFile':
      return data.upsertDataFile(space, env, op);
    case 'patchDataFile':
      return data.patchDataFile(space, env, op);
    case 'deleteDataFile':
      return data.deleteDataFile(space, env, op);
    default:
      return fail(
        'missing',
        'type',
        `Unknown operation "${(op as { type: string }).type}"`,
        'plitzi_describe_operation lists every operation type'
      );
  }
};

/** Apply operations in order to the space (mutating it). Records which schema(s) changed so the caller can
 *  persist each independently. Stops collecting counts for a failed op but records its errors. */
export const applyOperations = (space: Space, env: Env, ops: Operation[]): MutationOutcome => {
  const outcome: MutationOutcome = {
    created: 0,
    updated: 0,
    deleted: 0,
    staleResources: [],
    elementRefs: [],
    errors: [],
    changedSchema: false,
    changedStyle: false,
    changedConnectors: [],
    deletedConnectors: [],
    changedActions: [],
    deletedActions: [],
    changedFunctions: false,
    changedData: false
  };
  const stale = new Set<string>();
  const elements = new Set<string>();
  const savedConnectors = new Set<string>();
  const droppedConnectors = new Set<string>();
  const savedActions = new Set<string>();
  const droppedActions = new Set<string>();

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const result = executeRooted(space, env, op);
    if (result.errors) {
      outcome.errors.push(...result.errors.map(e => ({ ...e, path: `operations[${i}].${e.path}` })));
      continue;
    }

    // Which store this op dirtied, so the caller persists only what changed. Connectors are tracked by id rather
    // than a flag: they are one row each, so a batch that touched two of them must save exactly those two — and a
    // connector created and then deleted in the same batch has to leave both sets consistent.
    switch (op.type) {
      case 'upsertConnector':
      case 'patchConnector':
        droppedConnectors.delete(op.ref);
        savedConnectors.add(op.ref);
        break;
      case 'deleteConnector':
        savedConnectors.delete(op.ref);
        droppedConnectors.add(op.ref);
        break;
      case 'upsertAction':
      case 'patchAction':
        droppedActions.delete(op.ref);
        savedActions.add(op.ref);
        break;
      case 'deleteAction':
        savedActions.delete(op.ref);
        droppedActions.add(op.ref);
        break;
      case 'upsertFunctionFile':
      case 'deleteFunctionFile':
        outcome.changedFunctions = true;
        break;
      case 'upsertDataFile':
      case 'patchDataFile':
      case 'deleteDataFile':
        outcome.changedData = true;
        break;
      // The style's keyframes, and the settings too when one written by hand in `customCss` left it.
      case 'upsertKeyframes':
      case 'deleteKeyframes':
        outcome.changedStyle = true;
        if (result.staleResources.includes(settingsUri(env))) {
          outcome.changedSchema = true;
        }

        break;
      // Elements, the classes they declare and the rules of their own: both stores.
      case 'addSpec':
        outcome.changedSchema = true;
        outcome.changedStyle = true;

        break;
      default:
        if (isStyleOp(op.type)) {
          outcome.changedStyle = true;
        } else {
          outcome.changedSchema = true;
        }
    }

    // NOTE: the per-request index/memo is NOT dropped here. It only goes stale when an op changes what the index
    // keys on — element/page membership, or a rename. Those handlers invalidate at the
    // exact mutation point (see createElement/ensureIdRef, delete*, upsertPage). A pure prop/style/interaction
    // patch leaves the index valid, so a large patch-only batch resolves every ref in O(1) with no rebuild.

    outcome.created += result.created;
    outcome.updated += result.updated;
    outcome.deleted += result.deleted;
    for (const uri of result.staleResources) {
      stale.add(uri);
    }

    for (const ref of result.elementRefs ?? []) {
      elements.add(ref);
    }
  }

  outcome.staleResources = Array.from(stale);
  outcome.elementRefs = Array.from(elements);
  outcome.changedConnectors = Array.from(savedConnectors);
  outcome.deletedConnectors = Array.from(droppedConnectors);
  outcome.changedActions = Array.from(savedActions);
  outcome.deletedActions = Array.from(droppedActions);

  return outcome;
};
