import { closest } from '@plitzi/sdk-authoring';
import { treeOf, isValidElementId } from '@plitzi/sdk-schema';
import { meantStyleVariableName, STYLE_VARIABLE_NAME } from '@plitzi/sdk-shared/style';

import {
  batchDeclaredElements,
  batchDeclaredFolders,
  batchSluggedPages,
  batchDeclaredPages,
  batchDeclaredStyleVars,
  batchDeclaredVariants,
  batchDeclaredVars,
  batchWrittenStateKeys
} from './batch';
import { checkBindingTarget } from './bindings';
import { batchDeclaredConnectors, checkConnectorOp, checkProviderElement } from './connectors';
import { checkObservedName, warnOnce } from './context';
import { checkSlotCss } from './css';
import { checkElementInput, checkRawMarkup, checkTypeProps, checkVariantApplication } from './elements';
import { checkInteractionNode } from './interactions';
import { checkRef } from './refs';
import { observedDataSources, observedInteractionActions, stateKeyOf, writtenStateKeys } from '../../../catalogs';
import { buildTypeRegistry } from '../../../catalogs';
import {
  componentView,
  findComponentByRef,
  findElementByRef,
  findFolderByRef,
  findPageByRef,
  findRootByRef,
  getLayoutElements,
  folderAncestorIds,
  getPageElements,
  pageFoldersOf,
  resolveRef,
  routeParamNames
} from '../../../helpers';
import { MAX_OPS } from '../../operations';
import { authorSpec, declaredClassesOf } from '../../operations/schema/elements/addSpec';

import type { TypeMeta, ValidationCtx, ValidationMode } from './context';
import type { Space } from '../../../helpers';
import type { ValidationResult } from '../../../types';
import type { Operation } from '../../operations';
import type { ElementInput, InteractionNodeInput } from '../../operations/schema/shared';
import type { ComponentCatalog } from '@plitzi/sdk-kernel/types';

// The batch validator: builds the shared context from the space, then runs the per-op checks (split across the
// sibling modules: refs, css, elements, batch, context) and the pageRef existence guard. The only export a
// consumer needs is validateOperations — importers reference the folder (./shared/validator), which resolves here.

const STYLE_CATEGORIES = ['color', 'spacing', 'shadow', 'custom'];

/** The element type that reads through a connector. Only this one carries the connector attributes, so only it is
 *  worth cross-checking against the connector store. */
const PROVIDER_TYPE = 'apiContainer';

const buildTypeMeta = (catalog: ComponentCatalog | undefined): Map<string, TypeMeta> => {
  const meta = new Map<string, TypeMeta>();
  for (const [type, entry] of Object.entries(catalog ?? {})) {
    const bindingsAllowed = entry.bindingsAllowed;

    meta.set(type, {
      attributes: new Set(entry.attributes ?? []),
      styleSelectors: new Set(entry.styleSelectors ?? []),
      custom: entry.custom ?? false,
      ...(bindingsAllowed
        ? {
            bindingTargets: {
              attributes: new Set(bindingsAllowed.attributes ?? []),
              initialState: new Set(bindingsAllowed.initialState ?? [])
            }
          }
        : {})
    });
  }

  return meta;
};

/**
 * A source a binding reads, held to what the space has been seen to read — but never one an element of the space or
 * the batch publishes (`<type>_<element>`), nor a key of the state a flow of either writes: whether that element publishes it is the structural validator's, which
 * refuses a wrong one with its reason, and "not seen" said of every new binding, right or wrong, only taught an agent to
 * skip the warning.
 */
const checkObservedSource = (
  source: string | undefined,
  observed: Set<string>,
  kind: string,
  resource: string,
  path: string,
  ctx: ValidationCtx
): void => {
  // A patch that leaves its source as it was names none.
  if (source === undefined) {
    return;
  }

  const [head, ...rest] = source.split('.');
  const separator = head.indexOf('_');
  if (separator > 0 && ctx.elementExists(head.slice(separator + 1))) {
    return;
  }

  // A key of the global state some flow writes is one the space keeps, whatever binding read it first.
  const key = head === 'state' ? stateKeyOf(rest.join('.')) : undefined;
  if (key !== undefined && ctx.stateKeys.has(key)) {
    return;
  }

  checkObservedName(source, observed, kind, resource, path, ctx);
};

/** The shared validation context, derived from a space (+ the batch's ops, for batch-declared names). */
const buildValidationCtx = (space: Space, ops: Operation[], mode: ValidationMode = 'space'): ValidationCtx => {
  const registry = buildTypeRegistry(space.schema, space.catalog);
  const batchElements = batchDeclaredElements(ops);

  return {
    mode,
    errors: [],
    warnings: [],
    warned: new Set(),
    typeProps: new Map(Object.entries(registry.types).map(([type, info]) => [type, new Set(Object.keys(info.props))])),
    typeMeta: buildTypeMeta(space.catalog),
    // Ids are one namespace across the pages and each component, so an element is found in whichever tree holds it.
    elementType: ref => treeOf(space.schema, ref)?.flat[ref]?.definition.type,
    elementExists: ref => batchElements.has(ref) || treeOf(space.schema, ref) !== undefined,
    schemaVars: new Set([
      ...space.schema.variables.map(v => v.name),
      ...routeParamNames(space.schema),
      ...batchDeclaredVars(ops)
    ]),
    styleVars: new Set([
      ...Object.values(space.style.variables).flatMap(group => Object.keys(group)),
      ...batchDeclaredStyleVars(ops)
    ]),
    style: space.style,
    batchVariants: batchDeclaredVariants(ops),
    observedActions: observedInteractionActions(space.schema),
    observedSources: observedDataSources(space.schema),
    stateKeys: new Set([...writtenStateKeys(space.schema), ...batchWrittenStateKeys(ops)])
  };
};

export const validateOperations = (
  space: Space,
  ops: Operation[],
  mode: ValidationMode = 'space'
): ValidationResult => {
  const batchPages = batchDeclaredPages(ops);
  const batchFolders = batchDeclaredFolders(ops);
  const batchSlugged = batchSluggedPages(ops);
  const batchConnectors = batchDeclaredConnectors(ops);
  const folderRefs = (): unknown[] => pageFoldersOf(space.schema).map(f => f.id);
  const ctx = buildValidationCtx(space, ops, mode);

  // Every provider element in an input tree, checked against the connector it names. Walks the nested children
  // because upsertElement authors a subtree, and a provider is as often a child of the layout as its root.
  const checkProviders = (input: ElementInput, base: string): void => {
    if (input.type === PROVIDER_TYPE) {
      checkProviderElement(space, ctx, input.ref, input.runtime, input.props, batchConnectors, base);
    }

    (input.children ?? []).forEach((child, i) => checkProviders(child, `${base}.children[${i}]`));
  };

  // The classes an element may wear: the space's, and the ones this batch declares. A name that is neither used to
  // be saved as written — an element dressed by a class nothing defines, which renders unstyled and says nothing.
  const classes = new Set([
    ...Object.values(space.style.platform).flatMap(breakpoint =>
      Object.entries(breakpoint)
        .filter(([, item]) => item.type === 'class')
        .map(([name]) => name)
    ),
    ...ops.flatMap(op =>
      op.type === 'upsertDefinition' ? [op.ref] : op.type === 'upsertDefinitions' ? Object.keys(op.definitions) : []
    )
  ]);
  const checkClasses = (
    style: { base?: string[]; slots?: Record<string, string[]> } | undefined,
    path: string
  ): void => {
    const worn = [
      ...(style?.base ?? []).map(name => ({ name, at: `${path}.base` })),
      ...Object.entries(style?.slots ?? {}).flatMap(([slot, names]) =>
        names.map(name => ({ name, at: `${path}.slots.${slot}` }))
      )
    ];
    for (const { name, at } of worn) {
      if (!classes.has(name)) {
        const nearest = closest(name, classes);
        ctx.errors.push({
          code: 'missing',
          path: at,
          message: `"${name}" is not a class of the space${nearest ? ` — did you mean "${nearest}"?` : ''}`,
          hint: 'Name one of plitzi://definitions/{env}, or declare it earlier in the batch with upsertDefinition'
        });
      }
    }
  };
  const checkTreeClasses = (input: ElementInput, path: string): void => {
    checkClasses(input.style, `${path}.style`);
    (input.children ?? []).forEach((child, i) => checkTreeClasses(child, `${path}.children[${i}]`));
  };

  if (ops.length > MAX_OPS) {
    ctx.errors.push({
      code: 'bad-value',
      path: 'operations',
      message: `Batch has ${ops.length} operations (max ${MAX_OPS})`,
      hint: `Split into batches of at most ${MAX_OPS}`
    });
  }

  ops.forEach((op, i) => {
    const base = `operations[${i}]`;
    // The tree an element op works on: a component's when its `pageRef` names one, read through the same view apply uses.
    const component = 'pageRef' in op ? findComponentByRef(space.schema, op.pageRef) : undefined;
    const scoped = component ? componentView(space, component).schema : space.schema;

    if (
      (op.type === 'upsertElement' ||
        op.type === 'patchElement' ||
        op.type === 'deleteElement' ||
        op.type === 'moveElement' ||
        op.type === 'upsertBinding' ||
        op.type === 'patchBinding' ||
        op.type === 'deleteBinding' ||
        op.type === 'upsertInteractionFlow' ||
        op.type === 'patchInteractionNode' ||
        op.type === 'deleteInteraction') &&
      op.pageRef
    ) {
      // A layout shell is addressed here exactly as a page is — the header and the sidebar of a space live in one,
      // and editing them is the same operation on a different root.
      if (!component && !findRootByRef(space.schema, op.pageRef) && !batchPages.has(op.pageRef)) {
        const validRefs = [
          ...getPageElements(space.schema).map(page => page.id),
          ...getLayoutElements(space.schema).map(layout => layout.id),
          ...Object.keys(space.schema.components)
        ];
        ctx.errors.push({
          code: 'missing',
          path: `${base}.pageRef`,
          message: `Page, layout or component "${op.pageRef}" does not exist`,
          hint: 'Use an existing page, layout or component ref, or create it earlier in the same batch',
          validValues: validRefs
        });
      }
    }

    switch (op.type) {
      case 'upsertElement':
        checkElementInput(op.element, `${base}.element`, ctx, new Set());
        checkTreeClasses(op.element, `${base}.element`);
        checkVariantApplication(op.element.initialState, `${base}.element.initialState`, ctx);
        checkProviders(op.element, `${base}.element`);
        break;
      case 'patchElement': {
        checkRef(op.ref, `${base}.ref`, ctx);
        checkClasses(op.style, `${base}.style`);
        const page = findRootByRef(scoped, component ? component.rootId : op.pageRef);
        const target = page ? resolveRef(scoped, page, op.ref) : undefined;
        if (op.props && target && target.id !== page?.id) {
          checkRawMarkup(target.definition.type, op.props, base, ctx);
          checkTypeProps(target.definition.type, op.props, base, ctx);
        }

        checkVariantApplication(op.initialState, `${base}.initialState`, ctx);
        // Checked on the MERGED element (stored props/runtime ∪ the patch): a patch that only flips runtime, or
        // only names the connector, is exactly how a provider gets wired, and either half alone means nothing.
        if (target && target.definition.type === PROVIDER_TYPE) {
          checkProviderElement(
            space,
            ctx,
            op.ref,
            op.runtime ?? target.definition.runtime,
            { ...target.attributes, ...op.props },
            batchConnectors,
            base
          );
        }

        break;
      }
      case 'upsertDefinitions': {
        const entries = Object.entries(op.definitions);
        if (entries.length === 0) {
          ctx.errors.push({
            code: 'wrong-options',
            path: `${base}.definitions`,
            message: 'This operation declares no classes',
            hint: 'Key each class by its name: { "definitions": { "card": { "desktop": { … } } } }'
          });
        }

        for (const [ref, { slots, ...slot }] of entries) {
          const entry = `${base}.definitions.${ref}`;
          checkRef(ref, entry, ctx);
          checkSlotCss(slot, entry, ctx);
          for (const [slotName, slotDef] of Object.entries(slots ?? {})) {
            checkSlotCss(slotDef, `${entry}.slots.${slotName}`, ctx);
          }
        }

        break;
      }
      case 'upsertDefinition':
      case 'patchDefinition': {
        const { type, ref, slots, ...slot } = op;
        checkRef(ref, `${base}.ref`, ctx);
        checkSlotCss(slot, base, ctx);
        for (const [slotName, slotDef] of Object.entries(slots ?? {})) {
          checkSlotCss(slotDef, `${base}.slots.${slotName}`, ctx);
        }

        break;
      }
      case 'upsertGlobalStyle':
      case 'patchGlobalStyle': {
        const { type, componentType, slots, ...slot } = op;
        checkRef(componentType, `${base}.componentType`, ctx);
        checkSlotCss(slot, base, ctx);
        for (const [slotName, slotDef] of Object.entries(slots ?? {})) {
          checkSlotCss(slotDef, `${base}.slots.${slotName}`, ctx);
        }

        break;
      }
      case 'addSpec': {
        // Authored once here too, so what authoring warns of reaches the agent with the batch's answer.
        const authoring = authorSpec(op, declaredClassesOf({ style: ctx.style }));
        if ('authored' in authoring) {
          for (const warning of authoring.authored.warnings) {
            warnOnce(ctx, `${base}.spec: ${warning.message}`);
          }
        }

        break;
      }
      case 'deleteGlobalStyle':
        checkRef(op.componentType, `${base}.componentType`, ctx);
        break;
      case 'upsertIdStyle':
      case 'patchIdStyle': {
        const { type, targetId, slots, ...slot } = op;
        checkRef(targetId, `${base}.targetId`, ctx);
        checkSlotCss(slot, base, ctx);
        for (const [slotName, slotDef] of Object.entries(slots ?? {})) {
          checkSlotCss(slotDef, `${base}.slots.${slotName}`, ctx);
        }

        break;
      }
      case 'deleteIdStyle':
        checkRef(op.targetId, `${base}.targetId`, ctx);
        break;
      case 'upsertPage':
        checkRef(op.ref, `${base}.ref`, ctx);
        checkClasses(op.style, `${base}.style`);
        // Nudge toward giving a new page an explicit slug (good practice: a clean, stable route). Only on create,
        // and lenient — the ref is used as a fallback slug, so a missing slug never fails the batch. A 404, maintenance
        // or unavailable page has no address of its own: told to set one, an agent would write a slug never used.
        // Read off the batch, not this op alone: a page made in one op and given its layout in the next has its slug.
        if (
          op.slug === undefined &&
          !batchSlugged.has(op.ref) &&
          (op.pageType === undefined || op.pageType === 'page') &&
          !findPageByRef(space.schema, op.ref)
        ) {
          warnOnce(
            ctx,
            `Page "${op.ref}" is being created without a slug. Set a slug for a clean, stable URL (good practice); ` +
              'the page ref is used as a fallback.'
          );
        }

        // A non-empty folder ref must resolve to an existing folder (or one created earlier in the batch); '' and
        // null both mean "root" and are always valid. This is what keeps a page's folder either '' or a real id.
        if (typeof op.folder === 'string' && op.folder !== '') {
          if (!findFolderByRef(space.schema, op.folder) && !batchFolders.has(op.folder)) {
            ctx.errors.push({
              code: 'missing',
              path: `${base}.folder`,
              message: `Folder "${op.folder}" does not exist`,
              hint: 'Create it with upsertFolder earlier in the same batch, or read plitzi://folders for valid refs',
              validValues: folderRefs()
            });
          }
        }

        break;
      case 'upsertFolder': {
        checkRef(op.ref, `${base}.ref`, ctx);
        if (typeof op.parentId === 'string') {
          checkRef(op.parentId, `${base}.parentId`, ctx);
          const parent = findFolderByRef(space.schema, op.parentId);
          if (!parent && !batchFolders.has(op.parentId)) {
            ctx.errors.push({
              code: 'missing',
              path: `${base}.parentId`,
              message: `Parent folder "${op.parentId}" does not exist`,
              hint: 'Create the parent with upsertFolder first, or read plitzi://folders for valid refs',
              validValues: folderRefs()
            });
          }

          const selfId = findFolderByRef(space.schema, op.ref)?.id ?? op.ref;
          const parentId = parent?.id ?? op.parentId;
          if (
            parentId === selfId ||
            (parent && folderAncestorIds(pageFoldersOf(space.schema), parent.id).includes(selfId))
          ) {
            ctx.errors.push({
              code: 'bad-value',
              path: `${base}.parentId`,
              message: `Folder "${op.ref}" cannot be nested under itself or one of its descendants`,
              hint: 'Choose a parent that is not this folder or below it'
            });
          }
        }

        break;
      }
      case 'deleteDefinition':
      case 'deleteFolder':
      case 'deletePage':
      case 'upsertVariable':
      case 'deleteVariable':
        checkRef('ref' in op ? op.ref : op.name, `${base}.${'ref' in op ? 'ref' : 'name'}`, ctx);
        break;
      case 'upsertStyleVariable':
      case 'deleteStyleVariable':
        if (!STYLE_CATEGORIES.includes(op.category)) {
          ctx.errors.push({
            code: 'bad-value',
            path: `${base}.category`,
            message: `Unknown style-variable category "${op.category}"`,
            hint: 'Use one of the valid categories',
            validValues: STYLE_CATEGORIES
          });
        }

        // A token is written as `--<name>`: a name with a space or a dot is no custom property a rule can read. Only
        // where one is written: a token the space already keeps under such a name has to be removable by it.
        if (op.type === 'upsertStyleVariable' && !STYLE_VARIABLE_NAME.test(op.name)) {
          ctx.errors.push({
            code: 'bad-value',
            path: `${base}.name`,
            message: `"${op.name}" is not a token name: it is written as --${op.name}, which no var() can read`,
            hint: `Letters, digits, "-" and "_", without the -- prefix: "${meantStyleVariableName(op.name) ?? 'brand-ink'}"`
          });
        }

        break;
      case 'upsertBinding':
        checkRef(op.ref, `${base}.ref`, ctx);
        checkObservedSource(
          op.binding.source,
          ctx.observedSources,
          'Data source',
          'plitzi://data-sources',
          `${base}.binding.source`,
          ctx
        );
        checkBindingTarget(op.ref, op.category, op.binding.to, `${base}.binding.to`, ctx);
        break;
      case 'patchBinding':
        checkRef(op.ref, `${base}.ref`, ctx);
        checkObservedSource(
          op.source,
          ctx.observedSources,
          'Data source',
          'plitzi://data-sources',
          `${base}.source`,
          ctx
        );
        checkBindingTarget(op.ref, op.category, op.to, `${base}.to`, ctx);
        break;
      case 'deleteBinding':
        checkRef(op.ref, `${base}.ref`, ctx);
        break;
      case 'upsertInteractionFlow':
        checkRef(op.ref, `${base}.ref`, ctx);

        // A flow is stored as a MAP keyed by step id, so two steps named the same do not both land — the second
        // replaces the first, and the flow that runs is shorter than the one that was written.
        {
          const named = new Set<string>();
          op.nodes.forEach((node, n) => {
            if (!node.id) {
              return;
            }

            if (!isValidElementId(node.id)) {
              ctx.errors.push({
                code: 'bad-value',
                path: `${base}.nodes[${n}].id`,
                message: `"${node.id}" is not a valid step name`,
                hint: 'Letters, numbers, hyphens and underscores, starting with a letter. A later step reads this one as {{ <id>.field }}, so a dot would split that path'
              });
            }

            if (named.has(node.id)) {
              ctx.errors.push({
                code: 'exists',
                path: `${base}.nodes[${n}].id`,
                message: `Two steps of this flow are called "${node.id}"`,
                hint: 'A flow is keyed by step id, so the second would replace the first. Name them apart'
              });
            }

            named.add(node.id);
          });
        }

        op.nodes.forEach((node, n) => checkInteractionNode(node, `${base}.nodes[${n}]`, ctx, op.ref));
        break;
      case 'patchInteractionNode': {
        checkRef(op.ref, `${base}.ref`, ctx);
        // Validate the MERGED node (stored params ∪ the patch), not just the keys the agent touched: a patch merges
        // onto the existing params, so a half-fixed node (one param corrected, others still malformed) must be caught.
        // When the node cannot be resolved, fall back to the lightweight action check (apply reports the missing node).
        const existing = findElementByRef(scoped, op.ref)?.definition.interactions?.[op.nodeId];
        if (existing) {
          const merged: InteractionNodeInput = {
            id: existing.id,
            title: op.title ?? existing.title,
            nodeType: existing.type,
            action: op.action ?? existing.action,
            params: { ...existing.params, ...(op.params ?? {}) },
            enabled: op.enabled ?? existing.enabled,
            elementId: op.elementId ?? existing.elementId ?? undefined
          };
          checkInteractionNode(merged, base, ctx, op.ref);
        } else {
          checkObservedName(
            op.action,
            ctx.observedActions,
            'Interaction action',
            'plitzi://interactions',
            `${base}.action`,
            ctx
          );
        }

        break;
      }
      case 'upsertConnector':
      case 'deleteConnector':
        checkRef(op.ref, `${base}.ref`, ctx);
        checkConnectorOp(space, op, base, ctx);
        break;
      case 'patchConnector':
        checkRef(op.ref, `${base}.ref`, ctx);
        break;
      case 'patchSettings':
        // The runtime compares top-level keys, so a dotted or empty one would match nothing and the state it meant
        // would be kept regardless — with nothing anywhere saying so.
        (['transientState', 'paintedState', 'browserState'] as const).forEach(setting => {
          (op[setting] ?? []).forEach((key, index) => {
            if (key.trim() === '' || key.includes('.')) {
              ctx.errors.push({
                code: 'bad-value',
                path: `${base}.${setting}[${index}]`,
                message: `"${key}" is not a top-level state key: no dots, not empty`,
                hint: `Name the key setState writes — "${key.split('.')[0] || 'tourStep'}" covers everything under it`
              });
            }
          });
        });
        // Kept for the server to draw with, and never kept, at once: whichever the runtime honoured, the other is wrong.
        (op.paintedState ?? []).forEach((key, index) => {
          if (op.transientState?.includes(key)) {
            ctx.errors.push({
              code: 'wrong-options',
              path: `${base}.paintedState[${index}]`,
              message: `"${key}" is in both paintedState and transientState`,
              hint: 'A painted key is kept so the server can draw with it; a transient one never is — remove it from one'
            });
          }
        });
        (op.browserState ?? []).forEach((key, index) => {
          if (op.transientState?.includes(key)) {
            ctx.errors.push({
              code: 'wrong-options',
              path: `${base}.browserState[${index}]`,
              message: `"${key}" is in both browserState and transientState`,
              hint: 'A key of the browser’s is a kept one that no change of account takes away; a transient one is never kept — remove it from one'
            });
          }
        });
        break;
      case 'deleteInteraction':
        checkRef(op.ref, `${base}.ref`, ctx);
        if (Boolean(op.flowId) === Boolean(op.nodeId)) {
          ctx.errors.push({
            code: 'wrong-options',
            path: `${base}.nodeId`,
            message: 'Provide exactly one of flowId or nodeId',
            hint: 'flowId removes a whole flow; nodeId removes a single step'
          });
        }

        break;
      default:
        break;
    }
  });

  return { valid: ctx.errors.length === 0, errors: ctx.errors, warnings: ctx.warnings };
};
