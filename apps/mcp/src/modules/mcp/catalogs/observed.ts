import {
  BUILTIN_ELEMENT_CALLBACKS,
  BUILTIN_GLOBAL_CALLBACKS,
  BUILTIN_UTILITIES,
  GLOBAL_SOURCES,
  transformerCatalog
} from '@plitzi/sdk-authoring';

import type { BuiltinParam, TransformerInfo } from '@plitzi/sdk-authoring';
import type { Schema } from '@plitzi/sdk-shared';

// Interaction actions and data-source paths are observed from what already exists in the space — the SSR runtime
// has no plugin manifest of the available callbacks/sources (same constraint as observed element types). These
// catalogs are ground truth for discovery, and feed lenient validator warnings (an unseen name may still be
// valid, so it is a warning, never a hard error).

export interface BuiltinParamInfo {
  name: string;
  type: string;
  description: string;
  default?: string | number | boolean | string[];
  options?: string[];
  // For an `elementIds` param: the element type whose ids it takes (e.g. `apiContainer`).
  elementType?: string;
  // True when the param is only shown/relevant under a condition (mirrors the source param's `when`).
  conditional?: boolean;
}

export interface BuiltinGlobalCallbackInfo {
  action: string;
  // The module id this global callback is registered on — the value a node's `elementId` MUST carry (never the host
  // element). The MCP sets it for you when you omit it.
  source: string;
  title: string;
  // When true, ONLY the listed params are valid — any other key is rejected. When false the callback also accepts
  // arbitrary per-collection field keys on top of the listed params.
  strictParams: boolean;
  // The full set of valid params for this callback: name, type, meaning, default and (for selects) allowed options.
  // Use exactly these keys — do not invent params like `title`/`message`/`type`.
  params: BuiltinParamInfo[];
}

export interface BuiltinActionInfo {
  action: string;
  title: string;
  strictParams: boolean;
  params: BuiltinParamInfo[];
}

export interface InteractionCatalog {
  note: string;
  actions: Record<string, string[]>;
  globalCallbacksNote: string;
  globalCallbacks: BuiltinGlobalCallbackInfo[];
  elementCallbacksNote: string;
  elementCallbacks: BuiltinActionInfo[];
  utilitiesNote: string;
  utilities: BuiltinActionInfo[];
  flowCount: number;
}

export interface DataSourceCatalog {
  note: string;
  scopeNote: string;
  sources: string[];
  targets: Record<string, string[]>;
  transformersNote: string;
  transformers: TransformerInfo[];
}

const INTERACTION_NOTE =
  'Interaction actions observed on this space, grouped by node type. A flow is a trigger followed by ordered ' +
  'callbacks/utilities; write one with upsertInteractionFlow. Names not listed may still be valid plugin actions.';

const GLOBAL_CALLBACKS_NOTE =
  'Built-in global callbacks always available in every space. A globalCallback is registered on its SOURCE MODULE, ' +
  'so its node `elementId` is the listed `source` (e.g. "space" for addNotification) — NOT the element that hosts ' +
  'the flow. Omit `elementId` and the MCP sets the right source and fills the param defaults for you. Use ONLY the ' +
  'params listed under each callback (with the exact spelling shown) — for addNotification the visible text goes in ' +
  '`content`; there is no title/message/type param. When strictParams is true, any other key is rejected.';

const ELEMENT_CALLBACKS_NOTE =
  'Built-in `callback`-type actions every element registers on ITSELF. Unlike a globalCallback, an element callback ' +
  'runs against a real element, so its node `elementId` is that element (the flow host by default, or another ' +
  'element to act on) and its nodeType is "callback". `setState` here changes the element\'s own attribute/state ' +
  '(params category/key/value/revertOnFinish) — NOT the global state setState (which is a globalCallback on source ' +
  '"state" with params key/type/value). Set revertOnFinish:true for a TEMPORARY change (e.g. a "loading…" label): it ' +
  'is undone automatically when the flow finishes, so you do NOT add manual restore steps. A specific element type ' +
  'may register more callbacks beyond these defaults.';

const UTILITIES_NOTE =
  'Built-in `utility`-type actions (no element/source module). Use nodeType "utility". Use the EXACT param names — ' +
  'e.g. delayTime waits `time` milliseconds (not `delay`).';

const toParamInfo = (params: Record<string, BuiltinParam>): BuiltinParamInfo[] =>
  Object.entries(params).map(([name, spec]) => ({
    name,
    type: spec.type,
    description: spec.description,
    ...(spec.default !== undefined ? { default: spec.default } : {}),
    ...(spec.options ? { options: spec.options } : {}),
    ...(spec.elementType ? { elementType: spec.elementType } : {}),
    ...(spec.when ? { conditional: true } : {})
  }));

const builtinGlobalCallbacks = (): BuiltinGlobalCallbackInfo[] =>
  Object.entries(BUILTIN_GLOBAL_CALLBACKS).map(([action, { source, title, strictParams, params }]) => ({
    action,
    source,
    title,
    strictParams,
    params: toParamInfo(params)
  }));

const builtinElementCallbacks = (): BuiltinActionInfo[] =>
  Object.entries(BUILTIN_ELEMENT_CALLBACKS).map(([action, { title, strictParams, params }]) => ({
    action,
    title,
    strictParams,
    params: toParamInfo(params)
  }));

const builtinUtilities = (): BuiltinActionInfo[] =>
  Object.entries(BUILTIN_UTILITIES).map(([action, { title, strictParams, params }]) => ({
    action,
    title,
    strictParams,
    params: toParamInfo(params)
  }));

const DATA_SOURCE_NOTE =
  'Data-source paths and binding targets observed on this space. Bind a source to an element field with ' +
  'upsertBinding (category attributes|style|initialState). Paths not listed may still be valid. A binding may ' +
  'post-process its value through `transformers` (see below) and be gated by a `when` QueryBuilder guard.';

const DATA_SOURCE_SCOPE_NOTE =
  'SCOPE: an element source named `<type>_<id>` (e.g. `apiContainer_products`, `list_food-list`) is provided by ' +
  'that element to its DESCENDANTS ONLY — the provider wraps its subtree in the source’s scope, so only elements ' +
  'INSIDE the provider can bind to it. Binding a sibling or unrelated element to it is schema-valid but broken at ' +
  'runtime (the source is not in scope), and validate/apply REJECT it as an error. To consume `apiContainer_x.data`, ' +
  'the bound element must live under that apiContainer. The global sources (no `<type>_<id>` head — ' +
  `${GLOBAL_SOURCES.join(', ')}) are bindable anywhere.`;

const TRANSFORMERS_NOTE =
  'Built-in transformers that post-process a binding value before it reaches the field: `source → t₁ → t₂ → field`. ' +
  'Set them on a binding as `transformers: [{ action, params }]` (params are strings). The runtime resolves each by ' +
  'its `action` alone, so an UNKNOWN action is silently skipped (the value passes through unchanged) — use the exact ' +
  'action names below. Common formatting is `twigTemplate` (the value is the {{source}} token, not {{value}}).';

export const buildInteractionCatalog = (schema: Schema): InteractionCatalog => {
  const actions: Record<string, Set<string>> = {};
  const flows = new Set<string>();
  for (const el of Object.values(schema.flat)) {
    for (const node of Object.values(el.definition.interactions ?? {})) {
      (actions[node.type] ??= new Set()).add(node.action);
      flows.add(node.flowId || node.id);
    }
  }

  const grouped: Record<string, string[]> = {};
  for (const [nodeType, set] of Object.entries(actions)) {
    grouped[nodeType] = [...set].sort();
  }

  return {
    note: INTERACTION_NOTE,
    actions: grouped,
    globalCallbacksNote: GLOBAL_CALLBACKS_NOTE,
    globalCallbacks: builtinGlobalCallbacks(),
    elementCallbacksNote: ELEMENT_CALLBACKS_NOTE,
    elementCallbacks: builtinElementCallbacks(),
    utilitiesNote: UTILITIES_NOTE,
    utilities: builtinUtilities(),
    flowCount: flows.size
  };
};

export const buildDataSourceCatalog = (schema: Schema): DataSourceCatalog => {
  const sources = new Set<string>();
  const targets: Record<string, Set<string>> = {};
  for (const el of Object.values(schema.flat)) {
    for (const [category, list] of Object.entries(el.definition.bindings ?? {})) {
      for (const binding of list) {
        sources.add(binding.source);
        (targets[category] ??= new Set()).add(binding.to);
      }
    }
  }

  const groupedTargets: Record<string, string[]> = {};
  for (const [category, set] of Object.entries(targets)) {
    groupedTargets[category] = [...set].sort();
  }

  return {
    note: DATA_SOURCE_NOTE,
    scopeNote: DATA_SOURCE_SCOPE_NOTE,
    sources: [...sources].sort(),
    targets: groupedTargets,
    transformersNote: TRANSFORMERS_NOTE,
    transformers: transformerCatalog()
  };
};

export const observedInteractionActions = (schema: Schema): Set<string> => {
  const actions = new Set<string>();
  for (const el of Object.values(schema.flat)) {
    for (const node of Object.values(el.definition.interactions ?? {})) {
      actions.add(node.action);
    }
  }

  return actions;
};

export const observedDataSources = (schema: Schema): Set<string> => {
  const sources = new Set<string>();
  for (const el of Object.values(schema.flat)) {
    for (const list of Object.values(el.definition.bindings ?? {})) {
      for (const binding of list) {
        sources.add(binding.source);
      }
    }
  }

  return sources;
};

/** The global state's own steps: each writes the top-level key its `key` names (`moveState` the one its `to` does). */
export const STATE_WRITERS: Readonly<Record<string, 'key' | 'to'>> = {
  setState: 'key',
  toggleState: 'key',
  appendState: 'key',
  removeState: 'key',
  toggleInState: 'key',
  clearState: 'key',
  moveState: 'to'
};

/** The top-level key a state path names: `bag` of `bag.items`. */
export const stateKeyOf = (path: unknown): string | undefined =>
  typeof path === 'string' && path !== '' ? path.split('.')[0] : undefined;

/** The keys of the global state some flow of the space writes — what a binding of `state.<key>` reads. */
export const writtenStateKeys = (schema: Schema): Set<string> => {
  const keys = new Set<string>();
  for (const el of Object.values(schema.flat)) {
    for (const node of Object.values(el.definition.interactions ?? {})) {
      const field =
        node.type === 'globalCallback' && node.elementId === 'state' ? STATE_WRITERS[node.action] : undefined;
      const key = field ? stateKeyOf(node.params[field]) : undefined;
      if (key) {
        keys.add(key);
      }
    }
  }

  return keys;
};

/** A step or a transformer as it is called: its name and the params it takes — `addNotification(content, placement)`. */
const calledAs = ({ action, params }: { action: string; params: { name: string }[] }): string =>
  `${action}(${params.map(({ name }) => name).join(', ')})`;

/**
 * The interaction catalogue as an index: what this space's flows use, and every built-in step by the kind of node it is
 * — a `globalCallback` under the source it is registered on. What each param means is one read away, step by step.
 */
export const interactionIndexOf = ({
  actions,
  flowCount,
  globalCallbacks,
  elementCallbacks,
  utilities
}: InteractionCatalog) => {
  const bySource: Record<string, string[]> = {};
  for (const callback of globalCallbacks) {
    (bySource[callback.source] ??= []).push(calledAs(callback));
  }

  return {
    actions,
    flowCount,
    steps: { globalCallback: bySource, callback: elementCallbacks.map(calledAs), utility: utilities.map(calledAs) }
  };
};

/** The data-source catalogue as an index: the paths and targets this space binds, and the transformers there are. */
export const dataSourceIndexOf = ({ sources, targets, transformers }: DataSourceCatalog) => ({
  sources,
  targets,
  transformers: transformers.map(calledAs)
});
