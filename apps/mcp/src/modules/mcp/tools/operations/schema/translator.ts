import { flagSpecOf, isDocumentScroll, splitNotificationsCss } from '@plitzi/sdk-authoring';
import { descendants } from '@plitzi/sdk-schema';
import { pageTypeOf, UNAVAILABLE_WHEN_ATTRIBUTE, unavailableWhenOf } from '@plitzi/sdk-shared/navigation';
import { pageAudienceOf } from '@plitzi/sdk-shared/tenants';

import { pageSeoToAI } from './pages/pageSeo';
import {
  bindingsToAI,
  computeVersion,
  descendantCount,
  elementById,
  flowsFromInteractions,
  getLayoutElements,
  getPageElements,
  nameOf,
  orderedChildren,
  pageFoldersOf,
  pageRefOfElement,
  pagesUsingLayout,
  slugRouteParams,
  spaceIndex,
  strOr
} from '../../../helpers';
import { definitionToAI, globalStylesForType, idStyleToAI } from '../style/translator';

import type { ElementVersion } from '../../../helpers';
import type {
  AIDefinition,
  AIElementDetail,
  AIFolder,
  AIGlobalStyle,
  AIInitialState,
  AILayoutSummary,
  AIPageSkeleton,
  AIPageStyles,
  AIPageSummary,
  AISchemaVariable,
  AISettings,
  AISkeletonNode,
  AIStyleVariantSelection
} from '../../../types';
import type { Element, PageFolder, Schema, Style } from '@plitzi/sdk-shared';
import type { PageType, UnavailableScenario } from '@plitzi/sdk-shared/navigation';

// Read projections of the ELEMENT schema: page summaries, per-page skeleton trees, element detail, and vars.

const splitClasses = (value: string | undefined): string[] => (value ? value.split(/\s+/).filter(Boolean) : []);

const propsOf = (el: Element): Record<string, unknown> | undefined => {
  const { subType, ...rest } = el.attributes;

  return Object.keys(rest).length > 0 ? rest : undefined;
};

const slotClasses = (selectors: Record<string, string>): Record<string, string[]> => {
  const slots: Record<string, string[]> = {};
  for (const [slot, classes] of Object.entries(selectors)) {
    if (slot !== 'base') {
      slots[slot] = splitClasses(classes);
    }
  }

  return slots;
};

// --- Navigation (cheap): page summaries and per-page skeleton trees, no props/style. ---

/**
 * What a page is when it is not a page at its own address — the 404, maintenance or unavailable page — and, for the
 * unavailable page that says it, when it is drawn; or nothing.
 */
const specialTypeOf = (
  attributes: Record<string, unknown>
): { pageType?: Exclude<PageType, 'page'>; unavailableWhen?: UnavailableScenario[] } => {
  const type = pageTypeOf(attributes);
  if (type === 'page') {
    return {};
  }

  return type === 'unavailable' && attributes[UNAVAILABLE_WHEN_ATTRIBUTE] !== undefined
    ? { pageType: type, unavailableWhen: unavailableWhenOf(attributes) }
    : { pageType: type };
};

export const pageSummariesToAI = (schema: Schema): AIPageSummary[] =>
  getPageElements(schema).map(page => {
    const tenant = pageAudienceOf(page.attributes, schema.pageFolders);

    return {
      ref: page.id,
      label: nameOf(page),
      slug: strOr(page.attributes.slug) ?? '',
      // Said only when they say something: on a site of forty pages, "not the default, enabled" was said forty times.
      ...(page.attributes.default === true ? { default: true as const } : {}),
      ...specialTypeOf(page.attributes),
      ...(page.attributes.enabled === false ? { enabled: false as const } : {}),
      // Stored as '' for a root-level page; surface that as no folder so the agent only ever sees a real folder id.
      folder: strOr(page.attributes.folder) || undefined,
      // What the page does not contain but is rendered inside. Without this a page's own tree is the whole answer,
      // and the header every visitor sees belongs to nothing anybody reading this listing can find.
      layout: strOr(page.attributes.layout) || undefined,
      layoutSlot: strOr(page.attributes.layoutContainer) || undefined,
      elementCount: descendantCount(schema, page.id),
      ...(tenant ? { tenant } : {})
    };
  });

export const layoutSummariesToAI = (schema: Schema): AILayoutSummary[] =>
  getLayoutElements(schema).map(layout => {
    const pages = pagesUsingLayout(schema, layout.id);
    const tenant = pageAudienceOf(layout.attributes, schema.pageFolders);

    return {
      ref: layout.id,
      label: nameOf(layout),
      usedBy: pages.map(page => page.id),
      slots: [...new Set(pages.map(page => strOr(page.attributes.layoutContainer)).filter(Boolean))] as string[],
      elementCount: descendantCount(schema, layout.id),
      ...(tenant ? { tenant } : {})
    };
  });

const folderToAI = (folder: PageFolder): AIFolder => ({
  ref: folder.id,
  name: folder.name,
  slug: folder.slug,
  parentId: folder.parentId,
  ...(folder.tenant ? { tenant: folder.tenant } : {})
});

export const foldersToAI = (schema: Schema): AIFolder[] => pageFoldersOf(schema).map(folderToAI);

export const folderRefToAI = (schema: Schema, ref: string): AIFolder | undefined => {
  const folder = pageFoldersOf(schema).find(f => f.id === ref);

  return folder ? folderToAI(folder) : undefined;
};

// The memoized detail + stateVersion of one element, computed once per request and reused across a page-skeleton
// hash, a search hit and any follow-up element read. The version is the SAME content hash a direct element read
// returns, so it is a valid optimistic-concurrency token everywhere it appears. The memo lives on the per-request
// SpaceIndex and is dropped whenever an op mutates the space (invalidateIndex), so it never returns stale data.
export const elementView = (schema: Schema, el: Element, style: Style): ElementVersion => {
  const cache = spaceIndex(schema).detailCache;
  const cached = cache.get(el.id);
  if (cached && cached.style === style) {
    return cached;
  }

  const detail = elementDetailToAI(schema, el, style);
  const view: ElementVersion = { style, detail, version: computeVersion(detail) };
  cache.set(el.id, view);

  return view;
};

// The per-node stateVersion is the SAME hash a direct element read (or a search hit) returns for that element, so an
// agent holding a page skeleton can diff node versions against what it cached and re-read only the changed elements.
// It needs the style to resolve each element exactly as elementDetailToAI does; without it the field is omitted.
const skeletonNode = (schema: Schema, el: Element, style?: Style): AISkeletonNode => {
  const children = orderedChildren(schema, el);
  const base = splitClasses(el.definition.styleSelectors.base);
  const slots = slotClasses(el.definition.styleSelectors);

  return {
    ref: el.id,
    type: el.definition.type,
    label: el.definition.label,
    subType: strOr(el.attributes.subType),
    stateVersion: style ? elementView(schema, el, style).version : undefined,
    base: base.length > 0 ? base : undefined,
    slots: Object.keys(slots).length > 0 ? slots : undefined,
    childCount: children.length,
    children: children.length > 0 ? children.map(child => skeletonNode(schema, child, style)) : undefined
  };
};

export const pageSkeletonToAI = (schema: Schema, pageEl: Element, style?: Style): AIPageSkeleton => {
  const slug = strOr(pageEl.attributes.slug) ?? '';
  const tenant = pageAudienceOf(pageEl.attributes, schema.pageFolders);
  const folder = strOr(pageEl.attributes.folder);
  const layout = strOr(pageEl.attributes.layout);
  const layoutSlot = strOr(pageEl.attributes.layoutContainer);
  const base = splitClasses(pageEl.definition.styleSelectors.base);
  const slots = slotClasses(pageEl.definition.styleSelectors);

  return {
    ref: pageEl.id,
    label: nameOf(pageEl),
    slug,
    default: pageEl.attributes.default === true,
    ...specialTypeOf(pageEl.attributes),
    enabled: pageEl.attributes.enabled !== false,
    ...(folder ? { folder } : {}),
    ...(layout ? { layout } : {}),
    ...(layoutSlot ? { layoutSlot } : {}),
    ...(pageEl.definition.flag ? { flag: flagSpecOf(pageEl.definition.flag) } : {}),
    ...(base.length > 0 || Object.keys(slots).length > 0 ? { style: { base, slots } } : {}),
    ...(isDocumentScroll(pageEl.attributes.documentScroll) ? { documentScroll: pageEl.attributes.documentScroll } : {}),
    ...pageSeoToAI(pageEl.attributes),
    ...(tenant ? { tenant } : {}),
    routeParams: slugRouteParams(slug),
    tree: orderedChildren(schema, pageEl).map(child => skeletonNode(schema, child, style))
  };
};

// All class refs an element attaches (base + every non-base slot), so a page-wide sweep can dedupe them.
const elementClassRefs = (el: Element): string[] => {
  const refs = splitClasses(el.definition.styleSelectors.base);
  for (const classes of Object.values(slotClasses(el.definition.styleSelectors))) {
    refs.push(...classes);
  }

  return refs;
};

export const pageStylesToAI = (schema: Schema, style: Style, pageEl: Element): AIPageStyles => {
  const classRefs = new Set<string>();
  const types = new Set<string>();
  const collect = (el: Element): void => {
    for (const ref of elementClassRefs(el)) {
      classRefs.add(ref);
    }

    types.add(el.definition.type);
  };

  collect(pageEl);
  for (const id of descendants(schema.flat, pageEl.id)) {
    const el = elementById(schema, id);
    if (el) {
      collect(el);
    }
  }

  const definitions: AIDefinition[] = [];
  for (const ref of Array.from(classRefs).sort()) {
    const def = definitionToAI(style, ref);
    if (def) {
      definitions.push(def);
    }
  }

  const globalStyles: AIGlobalStyle[] = [];
  const seenGlobals = new Set<string>();
  for (const type of Array.from(types).sort()) {
    for (const global of globalStylesForType(style, type)) {
      if (!seenGlobals.has(global.ref)) {
        seenGlobals.add(global.ref);
        globalStyles.push(global);
      }
    }
  }

  return { ref: pageEl.id, definitions, globalStyles };
};

// --- Detail (on demand): one element with its props and style. ---

/** The global styles that reach a type, read off the style once per request (`SpaceIndex.globalsCache`). */
const globalsOf = (schema: Schema, style: Style, type: string): AIGlobalStyle[] => {
  const cache = spaceIndex(schema).globalsCache;
  const cached = cache.get(type);
  if (cached?.style === style) {
    return cached.globals;
  }

  const globals = globalStylesForType(style, type);
  cache.set(type, { style, globals });

  return globals;
};

// Inline the CSS of every definition the element attaches (base + slots), so an edit that only needs to see the
// current style does not have to follow up with a read of each definition. Undefined when none resolve.
const resolveDefinitions = (
  style: Style,
  base: string[],
  slots: Record<string, string[]>
): Record<string, AIDefinition> | undefined => {
  const refs = new Set<string>(base);
  for (const classes of Object.values(slots)) {
    for (const cls of classes) {
      refs.add(cls);
    }
  }

  const resolved: Record<string, AIDefinition> = {};
  for (const ref of refs) {
    const def = definitionToAI(style, ref);
    if (def) {
      resolved[ref] = def;
    }
  }

  return Object.keys(resolved).length > 0 ? resolved : undefined;
};

// The variant names a definition exposes, deduped across its base and every slot — so an element read can tell
// the agent a class HAS a variant (e.g. "primary") without a separate definition read.
const variantNamesOf = (def: AIDefinition): string[] => {
  const names = new Set<string>(Object.keys(def.variants ?? {}));
  for (const slot of Object.values(def.slots ?? {})) {
    for (const name of Object.keys(slot.variants ?? {})) {
      names.add(name);
    }
  }

  return [...names].sort();
};

const availableVariantsFrom = (
  resolvedStyle: Record<string, AIDefinition> | undefined
): Record<string, string[]> | undefined => {
  if (!resolvedStyle) {
    return undefined;
  }

  const result: Record<string, string[]> = {};
  for (const [ref, def] of Object.entries(resolvedStyle)) {
    const names = variantNamesOf(def);
    if (names.length > 0) {
      result[ref] = names;
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
};

// Project the stored initialState down to the two fields agents set: which variant each class/selector uses, and
// initial visibility. Other keys (styleSelectors overrides, plugin-specific) are intentionally omitted here.
const initialStateToAI = (el: Element): AIInitialState | undefined => {
  const initialState = el.definition.initialState;
  if (!initialState) {
    return undefined;
  }

  const result: AIInitialState = {};
  if (initialState.styleVariant) {
    const styleVariant: AIStyleVariantSelection = {};
    for (const [cls, selectors] of Object.entries(initialState.styleVariant)) {
      if (!selectors) {
        continue;
      }

      const bySelector: Record<string, string | string[]> = {};
      for (const [selector, variant] of Object.entries(selectors)) {
        if (variant !== undefined) {
          bySelector[selector] = variant;
        }
      }

      if (Object.keys(bySelector).length > 0) {
        styleVariant[cls] = bySelector;
      }
    }

    if (Object.keys(styleVariant).length > 0) {
      result.styleVariant = styleVariant;
    }
  }

  if (typeof initialState.visibility === 'boolean') {
    result.visibility = initialState.visibility;
  }

  return Object.keys(result).length > 0 ? result : undefined;
};

export const elementDetailToAI = (schema: Schema, el: Element, style?: Style): AIElementDetail => {
  const children = orderedChildren(schema, el);
  const parent = el.definition.parentId ? schema.flat[el.definition.parentId] : undefined;
  const base = splitClasses(el.definition.styleSelectors.base);
  const slots = slotClasses(el.definition.styleSelectors);

  const detail: AIElementDetail = {
    ref: el.id,
    type: el.definition.type,
    subType: strOr(el.attributes.subType),
    label: el.definition.label,
    pageRef: pageRefOfElement(schema, el),
    parentRef: parent?.id,
    props: propsOf(el),
    style: { base, slots },
    childRefs: children.length > 0 ? children.map(child => child.id) : undefined
  };

  // Only when it is set: an absent runtime IS 'shared', and reporting that on every element would bury the one
  // case that matters — a provider reading through a connector, which only works on 'server'.
  if (el.definition.runtime) {
    detail.runtime = el.definition.runtime;
  }

  // Either way it is written: `false` makes the page wait for it, as `true` sends the page without it.
  if (el.definition.defer !== undefined) {
    detail.defer = el.definition.defer;
  }

  if (el.definition.flag) {
    detail.flag = flagSpecOf(el.definition.flag);
  }

  if (el.definition.anchor) {
    detail.anchor = el.definition.anchor;
  }

  if (el.definition.motion) {
    detail.motion = el.definition.motion;
  }

  if (el.definition.quiet && el.definition.quiet.length > 0) {
    detail.quiet = el.definition.quiet;
  }

  const initialState = initialStateToAI(el);
  if (initialState) {
    detail.initialState = initialState;
  }

  const bindings = bindingsToAI(el.definition.bindings);
  if (bindings) {
    detail.bindings = bindings;
  }

  const interactions = flowsFromInteractions(el.definition.interactions);
  if (interactions.length > 0) {
    detail.interactions = interactions;
  }

  if (style) {
    const resolvedStyle = resolveDefinitions(style, base, slots);
    if (resolvedStyle) {
      detail.resolvedStyle = resolvedStyle;
      const availableVariants = availableVariantsFrom(resolvedStyle);
      if (availableVariants) {
        detail.availableVariants = availableVariants;
      }
    }

    const globalStyles = globalsOf(schema, style, el.definition.type);
    if (globalStyles.length > 0) {
      detail.globalStyles = globalStyles;
    }

    const domId = strOr(el.attributes.id);
    if (domId) {
      const idStyle = idStyleToAI(style, domId);
      if (idStyle) {
        detail.idStyle = idStyle;
      }
    }
  }

  return detail;
};

// includeSubValues=false drops the per-variable conditional overrides — the cold-start primer only needs the
// names/values to know what {{name}} references exist; the full subValues are one dedicated read away.
export const schemaVariablesToAI = (schema: Schema, includeSubValues = true): Record<string, AISchemaVariable> => {
  const data: Record<string, AISchemaVariable> = {};

  for (const variable of schema.variables) {
    data[variable.name] = {
      name: variable.name,
      reference: `{{${variable.name}}}`,
      category: variable.category,
      type: variable.type,
      value: variable.value,
      subValues: includeSubValues ? variable.subValues.map(sv => ({ when: sv.when, value: sv.value })) : undefined
    };
  }

  return data;
};

// Space-level settings, projected as-is: the global CSS plus state/auth configuration. Only the keys actually
// present are returned, so a fresh space (no settings persisted) reads as an empty object rather than nulls.
export const settingsToAI = (schema: Schema): AISettings => {
  const result: AISettings = {};
  for (const [key, value] of Object.entries(schema.settings)) {
    result[key as keyof AISettings] = value as never;
  }

  // The notifications' look is written into `customCss` as a rule of its own; it reads as the field it is edited by,
  // and `customCss` as the space's own CSS without it.
  if (typeof schema.settings.customCss === 'string') {
    const { notifications, customCss } = splitNotificationsCss(schema.settings.customCss);
    if (customCss) {
      result.customCss = customCss;
    } else {
      delete result.customCss;
    }

    if (Object.keys(notifications).length > 0) {
      result.notifications = notifications;
    }
  }

  return result;
};
