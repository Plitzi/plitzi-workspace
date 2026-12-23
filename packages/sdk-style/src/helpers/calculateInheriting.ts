import { get, pick } from '@plitzi/plitzi-ui/helpers';

import { DISPLAY_MODE_MIN_WIDTH, DISPLAY_MODES, inheritableAttributesBase } from '@plitzi/sdk-shared/style';

import type {
  ComponentDefinition,
  DisplayMode,
  Element,
  Schema,
  Style,
  StyleBlock,
  StyleCategory,
  StyleItem,
  StylePseudo,
  StyleState,
  StyleTarget,
  StyleValue
} from '@plitzi/sdk-shared';

export type InheritData = {
  tree: {
    name: string;
    displayMode: DisplayMode;
    attributes: StyleItem['attributes'];
    componentType?: string;
    isDefault?: boolean;
    isParent: boolean;
    isAncestor: boolean;
    /** How far up the tree it is set: 0 on the element itself. */
    depth?: number;
  }[];
  style: Record<string, { key: string; value: StyleValue; displayMode: DisplayMode }[]>;
  parentStyle: Record<string, string>;
};

/* --------------------------------- HELPERS -------------------------------- */

const buildHierarchy = (flat: Schema['flat'], element?: Element) => {
  const result: Element[] = [];

  let current = element;
  while (current) {
    result.push(current);
    const parentId = current.definition.parentId;
    current = parentId ? flat[parentId] : undefined;
  }

  return result;
};

const resolveSources = (
  node: Element,
  componentType: string | undefined,
  platformGroup: Style['platform'][DisplayMode],
  styleSelector: string,
  addSelectors: string[]
) => {
  const sources: StyleItem[] = [];
  const seen = new Set<string>();
  const {
    definition: { styleSelectors, type },
    attributes: { subType }
  } = node;

  const selectors = (styleSelectors[styleSelector] || '').split(' ').filter(Boolean);
  for (const name of [...selectors, ...addSelectors]) {
    if (seen.has(name)) {
      continue;
    }

    const styleItem = platformGroup[name];
    if (!(styleItem as StyleItem | undefined)?.name) {
      continue;
    }

    seen.add(name);
    sources.push(styleItem);
  }

  // Element styles
  if (componentType) {
    for (const item of Object.values(platformGroup)) {
      if (item.type === 'element' && item.componentType === componentType && item.name) {
        if (seen.has(item.name)) {
          continue;
        }

        seen.add(item.name);
        sources.push(item);
      }
    }
  }

  // Direct type
  const typeStyle = platformGroup[type] as StyleItem | undefined;
  if (typeStyle && typeStyle.name && !['class', 'element'].includes(typeStyle.type)) {
    if (!seen.has(typeStyle.name)) {
      seen.add(typeStyle.name);
      sources.push(typeStyle);
    }
  }

  // Subtype
  if (subType) {
    const subStyle = platformGroup[subType] as StyleItem | undefined;
    if (subStyle && subStyle.name && !['class', 'element'].includes(subStyle.type)) {
      if (!seen.has(subStyle.name)) {
        seen.add(subStyle.name);
        sources.push(subStyle);
      }
    }
  }

  return sources;
};

const getDefaultStyle = (
  componentType: string | undefined,
  subType: string | undefined,
  styleSelector: string,
  componentDefinitions: Record<string, ComponentDefinition>
) => {
  let global = get(componentDefinitions, `${componentType}.defaultStyle`, undefined);
  if (!global) {
    return undefined;
  }

  if (global.subTypes && !subType) {
    subType = Object.keys(global.subTypes)[0];
  }

  if (subType && global.subTypes?.[subType]) {
    global = global.subTypes[subType];
  }

  return {
    name: 'defaultStyle',
    attributes: { [styleSelector]: get(global, `style.${styleSelector}`, {}) },
    componentType,
    isParent: false,
    isAncestor: false,
    isDefault: true
  };
};

/** The widths whose rules apply at one, itself first; every width where none is told. */
const modesReaching = (mode: DisplayMode | undefined, platform: Style['platform']): DisplayMode[] =>
  mode
    ? DISPLAY_MODES.filter(each => DISPLAY_MODE_MIN_WIDTH[each] >= DISPLAY_MODE_MIN_WIDTH[mode]).sort(
        (a, b) => DISPLAY_MODE_MIN_WIDTH[a] - DISPLAY_MODE_MIN_WIDTH[b]
      )
    : (Object.keys(platform) as DisplayMode[]);

/* -------------------- STYLE RESOLUTION -------------------- */

type InheritTarget = Pick<
  StyleTarget,
  'styleState' | 'styleVariant' | 'styleAncestor' | 'stylePseudo' | 'styleCondition'
>;

const resolveStyleBlock = (attributes: StyleItem['attributes'], styleSelector: string, target: InheritTarget) => {
  const { styleState, styleVariant, styleAncestor, stylePseudo, styleCondition } = target;
  const block = attributes[styleSelector];
  if (!(block as StyleBlock | undefined)) {
    return {};
  }

  const base = block.default ?? {};
  if (styleAncestor) {
    const ancestor = block.ancestors?.[styleAncestor];
    const ancestorVariant = styleVariant ? ancestor?.variants?.[styleVariant] : undefined;
    const ancestorState = styleState ? (ancestorVariant ?? ancestor)?.states?.[styleState] : undefined;

    return { ...base, ...ancestor?.default, ...ancestorVariant?.default, ...ancestorState };
  }

  // A pseudo-element is a box of its own: it starts from its own rules, not the element's — the class's, then those of
  // the variant or the condition it is under, each with the state it shows in
  if (stylePseudo) {
    const own = block.pseudos?.[stylePseudo];
    const scope = styleCondition ? block.conditions?.[styleCondition] : undefined;
    const scoped = (scope ?? (styleVariant ? block.variants?.[styleVariant] : undefined))?.pseudos?.[stylePseudo];

    return {
      ...own?.default,
      ...(styleState ? own?.states?.[styleState] : {}),
      ...scoped?.default,
      ...(styleState ? scoped?.states?.[styleState] : {})
    };
  }

  const state = styleState ? (block.states?.[styleState] ?? {}) : {};
  if (styleCondition) {
    const condition = block.conditions?.[styleCondition];

    return { ...base, ...state, ...condition?.default, ...(styleState ? condition?.states?.[styleState] : {}) };
  }

  const variantBase = styleVariant ? (block.variants?.[styleVariant]?.default ?? {}) : {};
  const variantState = styleVariant && styleState ? (block.variants?.[styleVariant]?.states?.[styleState] ?? {}) : {};

  return {
    ...base,
    ...variantBase,
    ...state,
    ...variantState
  };
};

const resolveNodeStyle = (node: InheritData['tree'][number], styleSelector: string, target: InheritTarget) =>
  resolveStyleBlock(node.attributes, styleSelector, target);

/* --------------------------- MAIN CALCULATION ----------------------------- */

/**
 * ============================================================
 * 🧠 STYLE INHERITANCE FLOW (calculateInheriting)
 * ============================================================
 *
 * 🌳 HIERARCHY (top → bottom priority)
 *
 *   Ancestors
 *      ↓
 *   Parent
 *      ↓
 *   Current Element
 *      ↓
 *   DefaultStyle (componentDefinition fallback)
 *
 *
 * 🎯 SOURCE RESOLUTION (per node)
 *
 *   styleSelectors (e.g. "btn card")
 *          ↓
 *   StyleItem.attributes
 *          ↓
 *   resolveStyleBlock()
 *
 *
 * 🔥 STYLE LAYERING (inside a single StyleBlock)
 *
 *   base.default
 *        ↓
 *   variant.default
 *        ↓
 *   state
 *        ↓
 *   variant.state
 *
 *   Final:
 *
 *   {
 *     ...base,
 *     ...variant,
 *     ...state,
 *     ...variantState
 *   }
 *
 *
 * 🧩 FINAL MERGE (global result)
 *
 *   for each node in tree:
 *
 *     style = resolveNodeStyle(node)
 *
 *     if node.isAncestor:
 *       style = pick(inheritableAttributesBase)
 *
 *     for each key in style:
 *       finalStyle[key].push({
 *         value,
 *         source: node.name,
 *         displayMode
 *       })
 *
 *
 * ⚠️ PRIORITY RULES
 *
 *   Between nodes:
 *     ancestor < parent < current
 *
 *   Inside a node:
 *     base < variant < state < variant+state
 *
 *
 * 📱 DISPLAY MODES
 *
 *   A width's rules apply down from it: a phone shows its own, then the tablet's, then the desktop's.
 *   Told the width being edited (`displayMode`), only what reaches it is counted, the nearest first; and what the
 *   selector being edited says at a wider one is inherited too, for it is what the element shows here.
 *   Not told, every width is listed.
 *
 *
 * 🚀 RESULT
 *
 *   finalStyle = {
 *     color: [
 *       { value: 'red', source: 'btn', displayMode: 'desktop' },
 *       { value: 'blue', source: 'btn', displayMode: 'tablet' }
 *     ]
 *   }
 *
 *   parentStyle = merged styles from direct parent only
 *
 * ============================================================
 */

const calculateInheriting = (
  element: Element | undefined,
  componentType: string | undefined,
  flat: Schema['flat'],
  platform: Style['platform'],
  componentDefinitions: Record<string, ComponentDefinition> = {},
  params: {
    componentSubType?: string;
    styleSelector?: string;
    styleState?: StyleState;
    styleVariant?: string;
    styleAncestor?: string;
    stylePseudo?: StylePseudo;
    styleCondition?: string;
    /** The width being edited. */
    displayMode?: DisplayMode;
    includeSelf?: boolean;
    skipSelectors?: string[];
    addSelectors?: string[];
  } = {}
): InheritData => {
  const {
    componentSubType,
    styleSelector = 'base',
    styleState,
    styleVariant,
    styleAncestor,
    stylePseudo,
    styleCondition,
    displayMode: editedMode,
    includeSelf = false,
    skipSelectors = [],
    addSelectors = []
  } = params;
  const target: InheritTarget = { styleState, styleVariant, styleAncestor, stylePseudo, styleCondition };
  const metadata: InheritData = { tree: [], style: {}, parentStyle: {} };
  const hierarchy = element ? buildHierarchy(flat, element) : [];
  const seenDefaultTypes = new Set<string>();
  for (const displayMode of modesReaching(editedMode, platform)) {
    // The selector being edited is not inherited at the width it is edited at; what it says at a wider one is.
    const isEdited = !editedMode || displayMode === editedMode;
    const group = platform[displayMode];
    if (!(group as Record<string, StyleItem> | undefined)) {
      continue;
    }

    // No element
    if (!element && !componentType) {
      for (const name of addSelectors) {
        const styleItem = group[name];
        if (!(styleItem as StyleItem | undefined)) {
          continue;
        }

        metadata.tree.push({
          name,
          displayMode,
          attributes: styleItem.attributes,
          isParent: false,
          isAncestor: false
        });
      }

      continue;
    }

    // Virtual node
    if (!element && componentType) {
      // A node of the type alone, for what its type's style gives: nothing else of an element is read by a style rule.
      const virtualNode = {
        definition: { type: componentType, styleSelectors: {}, parentId: undefined },
        attributes: {}
      } as unknown as Element;

      const sources = resolveSources(virtualNode, componentType, group, styleSelector, addSelectors);
      for (const source of sources) {
        if (isEdited && skipSelectors.includes(source.name)) {
          continue;
        }

        metadata.tree.push({
          name: source.name,
          displayMode,
          attributes: source.attributes,
          isParent: false,
          isAncestor: false
        });
      }

      const defaultStyle = getDefaultStyle(componentType, componentSubType, styleSelector, componentDefinitions);
      if (defaultStyle) {
        metadata.tree.push({ ...defaultStyle, displayMode });
      }

      continue;
    }

    // Hierarchy
    for (const [depth, node] of hierarchy.entries()) {
      const isParent = element?.definition.parentId === node.id;
      const isAncestor = node.id !== element?.id;
      let sources = resolveSources(
        node,
        // An ancestor's type dresses it as its classes do, and what can be inherited comes down from both.
        isAncestor || node.definition.type === componentType ? node.definition.type : undefined,
        group,
        styleSelector,
        addSelectors
      );
      if (isEdited && !includeSelf && !isAncestor && !styleState && !styleVariant && Object.keys(sources).length) {
        sources = sources.filter(source => source.type === 'element');
      }

      for (const source of sources) {
        if (isEdited && skipSelectors.includes(source.name) && !isAncestor) {
          continue;
        }

        metadata.tree.push({
          name: source.name,
          displayMode,
          attributes: source.attributes,
          componentType: source.componentType,
          isParent,
          isAncestor,
          isDefault: false,
          depth
        });
      }

      const defaultStyle = getDefaultStyle(
        node.definition.type,
        node.attributes.subType,
        styleSelector,
        componentDefinitions
      );

      if (defaultStyle && !seenDefaultTypes.has(node.definition.type)) {
        seenDefaultTypes.add(node.definition.type);
        metadata.tree.push({ ...defaultStyle, displayMode, isParent, isAncestor: false, depth });
      }
    }
  }

  // Nearest first: the element, then up the tree; on each, what is set before its type's defaults, and the narrowest
  // width that reaches here before a wider one. The sort is stable, so the widths keep the order they were read in.
  if (editedMode) {
    metadata.tree.sort(
      (a, b) => (a.depth ?? 0) - (b.depth ?? 0) || Number(a.isDefault ?? false) - Number(b.isDefault ?? false)
    );
  }

  /* -------------------------- FINAL STYLE BUILD --------------------------- */

  const finalStyle: InheritData['style'] = {};
  for (const node of metadata.tree) {
    let styleData = resolveNodeStyle(node, styleSelector, target);
    if (!(styleData as typeof styleData | undefined) || !Object.keys(styleData).length) {
      continue;
    }

    if (node.isAncestor || (node.isDefault && node.componentType !== componentType)) {
      styleData = pick(styleData, inheritableAttributesBase);
    }

    if (!Object.keys(styleData).length) {
      continue;
    }

    for (const key of Object.keys(styleData) as StyleCategory[]) {
      if (!(finalStyle[key] as (typeof finalStyle)[string] | undefined)) {
        finalStyle[key] = [];
      }

      finalStyle[key].push({ key: node.name, value: styleData[key] as StyleValue, displayMode: node.displayMode });
    }
  }

  /* ---------------------------- PARENT STYLE ----------------------------- */

  const parentStyle = metadata.tree
    .filter(node => node.isParent)
    .reduceRight((acc, node) => ({ ...acc, ...resolveNodeStyle(node, styleSelector, target) }), {});

  return { ...metadata, style: finalStyle, parentStyle };
};

export default calculateInheriting;
