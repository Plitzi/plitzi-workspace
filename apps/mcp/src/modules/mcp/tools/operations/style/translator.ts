import { familiesInCss, keyframesNamesIn, SYSTEM_FONTS } from '@plitzi/sdk-shared/style';

import type {
  AIAncestorCondition,
  AIDefinition,
  AIDefinitionSlot,
  AIGlobalStyle,
  AIIdStyle,
  AIPseudo,
  AIStyleVariable,
  AIVariant
} from '../../../types';
import type {
  DisplayMode,
  SpaceFont,
  SpaceKeyframes,
  Style,
  StyleBlock,
  StyleItem,
  StylePseudos,
  StyleStateBlock,
  StyleStates
} from '@plitzi/sdk-shared';

// Read projections of the STYLE schema: definition names, one definition's CSS, and design tokens.

const DISPLAY_MODES: DisplayMode[] = ['desktop', 'tablet', 'mobile'];

// A "definition" in the MCP model is only a reusable class (type 'class', selector `.name`). A type 'element'
// StyleItem is a GLOBAL style applied to every element of its componentType (selector `.plitzi__name`), and a
// type 'id' item is an id rule targeting a single element (selector `#name`) — each has its own op family and
// read projection (globalStyleToAI / idStyleToAI), neither is an addressable class definition here. They share the
// same platform map keyed by name, so every definition read/write must filter to classes, and writes must never
// overwrite an item of another kind (guardKind enforces this). See TagType in StyleTypes.
export const isClassDefinition = (item: StyleItem): boolean => item.type === 'class';

export const definitionRefs = (style: Style): string[] => {
  const refs = new Set<string>();
  for (const mode of DISPLAY_MODES) {
    for (const [name, item] of Object.entries(style.platform[mode])) {
      if (isClassDefinition(item)) {
        refs.add(name);
      }
    }
  }

  return Array.from(refs).sort();
};

const fillConditions = (
  target: AIAncestorCondition,
  mode: DisplayMode,
  block: Pick<StyleBlock, 'states' | 'variants'>
): void => {
  for (const [state, obj] of Object.entries(block.states ?? {})) {
    if (Object.keys(obj).length > 0) {
      (target.states ??= {})[state] ??= {};
      target.states[state][mode] = obj;
    }
  }

  for (const [name, variant] of Object.entries(block.variants ?? {})) {
    if (variant.default && Object.keys(variant.default).length > 0) {
      (target.variants ??= {})[name] ??= {};
      target.variants[name][mode] = variant.default;
    }
  }
};

const fillStates = (target: AIPseudo, mode: DisplayMode, states: StyleStates | undefined): void => {
  for (const [state, obj] of Object.entries(states ?? {})) {
    if (Object.keys(obj).length > 0) {
      (target.states ??= {})[state] ??= {};
      target.states[state][mode] = obj;
    }
  }
};

/** A part with rules and states — a pseudo-element, a variant, a condition — at one breakpoint. */
const fillPart = (target: AIPseudo, mode: DisplayMode, part: StyleStateBlock): void => {
  if (part.default && Object.keys(part.default).length > 0) {
    target[mode] = part.default;
  }

  fillStates(target, mode, part.states);
};

const fillPseudos = (target: AIVariant, mode: DisplayMode, pseudos: StylePseudos | undefined): void => {
  for (const [pseudo, part] of Object.entries(pseudos ?? {})) {
    fillPart(((target.pseudos ??= {})[pseudo] ??= {}), mode, part);
  }
};

const fillSlot = (target: AIDefinitionSlot, mode: DisplayMode, block: StyleBlock): void => {
  if (block.default && Object.keys(block.default).length > 0) {
    target[mode] = block.default;
  }

  fillStates(target, mode, block.states);
  // A variant whole — its states and pseudo-elements too: a patch writes back what it read, and what it did not read
  // it would drop.
  for (const [name, variant] of Object.entries(block.variants ?? {})) {
    const variantTarget = ((target.variants ??= {})[name] ??= {});
    fillPart(variantTarget, mode, variant);
    fillPseudos(variantTarget, mode, variant.pseudos);
  }

  fillPseudos(target, mode, block.pseudos);
  for (const [condition, part] of Object.entries(block.conditions ?? {})) {
    const conditionTarget = ((target.conditions ??= {})[condition] ??= {});
    fillPart(conditionTarget, mode, part);
    fillPseudos(conditionTarget, mode, part.pseudos);
  }

  for (const [ancestor, condition] of Object.entries(block.ancestors ?? {})) {
    const conditionTarget = ((target.ancestors ??= {})[ancestor] ??= {});
    if (condition.default && Object.keys(condition.default).length > 0) {
      conditionTarget[mode] = condition.default;
    }

    fillConditions(conditionTarget, mode, condition);
  }
};

// Project one StyleItem (by name) into an AIDefinition, across breakpoints, taking only the items an `accept`
// predicate allows — so the same shape backs both class definitions and global element selectors.
const projectItem = (style: Style, ref: string, accept: (item: StyleItem) => boolean): AIDefinition | undefined => {
  const def: AIDefinition = { ref };
  let found = false;
  for (const mode of DISPLAY_MODES) {
    const item = style.platform[mode][ref] as StyleItem | undefined;
    if (!item || !accept(item)) {
      continue;
    }

    found = true;
    for (const [slot, block] of Object.entries(item.attributes)) {
      if (slot === 'base') {
        fillSlot(def, mode, block);
      } else {
        fillSlot(((def.slots ??= {})[slot] ??= {}), mode, block);
      }
    }
  }

  return found ? def : undefined;
};

export const definitionToAI = (style: Style, ref: string): AIDefinition | undefined =>
  projectItem(style, ref, isClassDefinition);

// Variant names a class definition declares, keyed by selector (`base` or a slot). Used to check that an element
// only applies a variant its class actually defines (initialState.styleVariant). Undefined when the class has no
// variants at all.
export const definitionVariantNames = (style: Style, ref: string): Record<string, string[]> | undefined => {
  const def = definitionToAI(style, ref);
  if (!def) {
    return undefined;
  }

  const result: Record<string, string[]> = {};
  const baseVariants = Object.keys(def.variants ?? {});
  if (baseVariants.length > 0) {
    result.base = baseVariants.sort();
  }

  for (const [slot, slotDef] of Object.entries(def.slots ?? {})) {
    const variants = Object.keys(slotDef.variants ?? {});
    if (variants.length > 0) {
      result[slot] = variants.sort();
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
};

// Global element selectors that target `componentType` — the CSS equivalent of `button { … }`, affecting EVERY
// element of that type. Collected so an element read shows the full effective CSS, not just its own classes.
export const globalStylesForType = (style: Style, componentType: string): AIGlobalStyle[] => {
  const isGlobal = (item: StyleItem): boolean => item.type === 'element' && item.componentType === componentType;
  const refs = new Set<string>();
  for (const mode of DISPLAY_MODES) {
    for (const [name, item] of Object.entries(style.platform[mode])) {
      if (isGlobal(item)) {
        refs.add(name);
      }
    }
  }

  const globals: AIGlobalStyle[] = [];
  for (const ref of Array.from(refs).sort()) {
    const def = projectItem(style, ref, isGlobal);
    if (def) {
      globals.push({ ...def, appliesToType: componentType });
    }
  }

  return globals;
};

// The single global the write tools address: the item keyed by componentType (name === componentType), which is
// how the builder stores a type's global selector. Used to read one back and to merge patches into it.
export const globalStyleToAI = (style: Style, componentType: string): AIGlobalStyle | undefined => {
  const def = projectItem(
    style,
    componentType,
    item => item.type === 'element' && item.componentType === componentType
  );

  return def ? { ...def, appliesToType: componentType } : undefined;
};

export const globalStyleTypes = (style: Style): string[] => {
  const types = new Set<string>();
  for (const mode of DISPLAY_MODES) {
    for (const item of Object.values(style.platform[mode])) {
      if (item.type === 'element' && item.componentType) {
        types.add(item.componentType);
      }
    }
  }

  return Array.from(types).sort();
};

// Id rules (type 'id') that target a single DOM id — the CSS equivalent of `#id { … }`. Keyed by the id itself
// (name === targetId), mirroring how globals are keyed by componentType.
export const idStyleIds = (style: Style): string[] => {
  const ids = new Set<string>();
  for (const mode of DISPLAY_MODES) {
    for (const [name, item] of Object.entries(style.platform[mode])) {
      if (item.type === 'id') {
        ids.add(name);
      }
    }
  }

  return Array.from(ids).sort();
};

export const idStyleToAI = (style: Style, targetId: string): AIIdStyle | undefined => {
  const def = projectItem(style, targetId, item => item.type === 'id');

  return def ? { ...def, targetId } : undefined;
};

export const styleVariablesToAI = (style: Style): Record<string, AIStyleVariable[]> => {
  const data: Record<string, AIStyleVariable[]> = {};

  for (const [category, group] of Object.entries(style.variables)) {
    data[category] = Object.entries(group).map(([name, value]) => ({
      name,
      reference: `var(--${name})`,
      value
    }));
  }

  return data;
};

/**
 * What the space loads, and what it asks for without loading.
 *
 * The second half is the point. A `font-family` names a family and nothing else in Plitzi fetches one, so a rule
 * naming a family that is not declared renders in a fallback and says nothing about it — the single failure this
 * whole manifest exists to make visible. Reported beside the declarations so an agent reading the resource sees
 * the gap without having to compare two lists itself.
 */
export const fontsToAI = (style: Style): { declared: SpaceFont[]; namedButNotDeclared: string[] } => {
  const declared = style.fonts ?? [];
  const known = new Set([...declared, ...SYSTEM_FONTS].map(font => font.family.toLowerCase()));

  return {
    declared,
    namedButNotDeclared: familiesInCss(style.cache).filter(family => !known.has(family.toLowerCase()))
  };
};

/**
 * The space's keyframes: those its style declares, which `upsertKeyframes` writes, and the names of those still
 * written by hand in `customCss` — played as well, and taken in by an `upsertKeyframes` of the same name.
 */
export const keyframesToAI = (
  style: Style,
  customCss: unknown
): { declared: SpaceKeyframes; handWrittenInCustomCss: string[] } => ({
  declared: style.keyframes ?? {},
  handWrittenInCustomCss: typeof customCss === 'string' ? keyframesNamesIn(customCss) : []
});
