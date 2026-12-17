import {
  SKETCH_ANCHORS,
  SKETCH_ALIGNS,
  SKETCH_FIDELITIES,
  SKETCH_PAGE_WIDTHS,
  SKETCH_SHAPES,
  SKETCH_TEXT_ALIGNS,
  isSketchDraft,
  isSketchObjectKind
} from './types';
import { isRecord } from '../helpers/isRecord';

import type {
  Sketch,
  SketchArrangement,
  SketchAuthor,
  SketchBlock,
  SketchBox,
  SketchFlow,
  SketchLook,
  SketchNode,
  SketchNote,
  SketchPage,
  SketchPageSource,
  SketchPicture,
  SketchReference
} from './types';

/**
 * A sketch or a page read off untyped data — a store's record, an API's answer, a file — checked whole against its
 * type: what is not one is not read half, it is `undefined`. Whether what it names exists, and how it reads, is the
 * linter's (`sdk-authoring`).
 */

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const optional = (value: unknown, is: (value: unknown) => boolean): boolean => value === undefined || is(value);
const oneOf =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    list.some(item => item === value);

const isBox = (value: unknown): value is SketchBox =>
  isRecord(value) &&
  isNumber(value.x) &&
  isNumber(value.y) &&
  isNumber(value.width) &&
  isNumber(value.height) &&
  isNumber(value.rotation);

const isAuthor = (value: unknown): value is SketchAuthor =>
  isRecord(value) &&
  (value.userId === null || isNumber(value.userId)) &&
  isString(value.name) &&
  optional(value.client, isString);

const isPicture = (value: unknown): value is SketchPicture =>
  isRecord(value) && isString(value.id) && isNumber(value.width) && isNumber(value.height) && isString(value.preview);

const isLook = (value: unknown): value is SketchLook =>
  isRecord(value) &&
  optional(value.fill, isString) &&
  optional(value.color, isString) &&
  optional(value.font, isString) &&
  optional(value.fontSize, isNumber) &&
  optional(value.fontWeight, isNumber) &&
  optional(value.lineHeight, isNumber) &&
  optional(value.textAlign, oneOf(SKETCH_TEXT_ALIGNS)) &&
  optional(value.radius, isNumber) &&
  (value.border === undefined ||
    (isRecord(value.border) && isNumber(value.border.width) && isString(value.border.color))) &&
  optional(value.shadow, isString) &&
  optional(value.opacity, isNumber);

const isArrangement = (value: unknown): value is SketchArrangement => {
  if (!isRecord(value)) {
    return false;
  }

  if (value.mode === 'free') {
    return true;
  }

  const spaced = isNumber(value.gap) && isNumber(value.padding) && oneOf(SKETCH_ALIGNS)(value.align);

  return (
    (value.mode === 'column' || value.mode === 'row' || (value.mode === 'grid' && isNumber(value.columns))) && spaced
  );
};

const isIntents = (value: unknown): boolean => isRecord(value) && Object.values(value).every(isString);

/** Whether a value is a layer or an object of a page, whole. */
/** An anchor as a node keeps it: an axis or both, each one of `SKETCH_ANCHORS`, and nothing else. */
const isAnchor = (value: unknown): boolean =>
  isRecord(value) &&
  Object.keys(value).every(axis => axis === 'x' || axis === 'y') &&
  optional(value.x, oneOf(SKETCH_ANCHORS)) &&
  optional(value.y, oneOf(SKETCH_ANCHORS));

export const isSketchNode = (value: unknown): value is SketchNode => {
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.parentId) ||
    !optional(value.name, isString) ||
    !isBox(value.box) ||
    !isNumber(value.z) ||
    !isNumber(value.version) ||
    !optional(value.hidden, (flag): flag is boolean => typeof flag === 'boolean') ||
    !optional(value.locked, (flag): flag is boolean => typeof flag === 'boolean') ||
    !(value.intents === undefined || isIntents(value.intents)) ||
    !optional(value.anchor, isAnchor) ||
    !isLook(value.look)
  ) {
    return false;
  }

  if (value.type === 'layer') {
    return isArrangement(value.arrangement);
  }

  return (
    value.type === 'object' &&
    isSketchObjectKind(value.kind) &&
    optional(value.text, isString) &&
    optional(value.placeholder, isString) &&
    optional(value.picture, isPicture) &&
    optional(value.src, isString) &&
    optional(value.alt, isString) &&
    optional(value.shape, oneOf(SKETCH_SHAPES)) &&
    (value.component === undefined ||
      (isRecord(value.component) && isString(value.component.id) && isRecord(value.component.props))) &&
    (value.classes === undefined || (Array.isArray(value.classes) && value.classes.every(isString))) &&
    optional(value.linkTo, isString)
  );
};

const isStringRecord = (value: unknown): boolean => isRecord(value) && Object.values(value).every(isString);

const isTaken = (value: unknown): boolean =>
  isRecord(value) && isNumber(value.at) && isStringRecord(value.elements) && isStringRecord(value.looks);

const isSource = (value: unknown): value is SketchPageSource => {
  if (!isRecord(value)) {
    return false;
  }

  switch (value.kind) {
    case 'empty':
    case 'loose':
      return true;
    case 'space-page':
      return isString(value.pageId) && isTaken(value.taken);
    case 'sketch-page':
      return isString(value.pageId);
    case 'space-component':
      return isString(value.componentId) && isTaken(value.taken);
    case 'space-part':
      return (
        isString(value.pageId) &&
        isString(value.elementId) &&
        isNumber(value.x) &&
        isNumber(value.y) &&
        isNumber(value.pageWidth) &&
        isNumber(value.pageHeight) &&
        isTaken(value.taken)
      );
    default:
      return false;
  }
};

const isSurfaceBox = (value: Record<string, unknown>): boolean =>
  isNumber(value.x) && isNumber(value.y) && isNumber(value.width) && isNumber(value.height);

const isNote = (value: unknown): value is SketchNote =>
  isRecord(value) && isString(value.id) && isString(value.text) && isSurfaceBox(value) && isNumber(value.z);

const isReference = (value: unknown): value is SketchReference =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.title) &&
  isPicture(value.picture) &&
  isSurfaceBox(value) &&
  isNumber(value.z);

const isFlow = (value: unknown): value is SketchFlow =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  isString(value.startPageId) &&
  Array.isArray(value.pageIds) &&
  value.pageIds.every(isString);

const isBlock = (value: unknown): value is SketchBlock =>
  isRecord(value) &&
  isString(value.id) &&
  isString(value.name) &&
  Array.isArray(value.nodes) &&
  value.nodes.every(isSketchNode) &&
  isNumber(value.width) &&
  isNumber(value.height) &&
  isAuthor(value.createdBy) &&
  isNumber(value.createdAt);

const isConverted = (value: unknown): value is NonNullable<SketchPage['converted']> =>
  isRecord(value) &&
  (isString(value.spacePageId) || isString(value.componentId)) &&
  (value.spacePageId === undefined || isString(value.spacePageId)) &&
  (value.componentId === undefined || isString(value.componentId)) &&
  isNumber(value.at) &&
  isAuthor(value.by);

/** A page read off untyped data, whole, or `undefined`; a node whose key is not its id is no page's. */
export const readSketchPage = (value: unknown): SketchPage | undefined => {
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.sketchId) ||
    !isString(value.title) ||
    !isNumber(value.x) ||
    !isNumber(value.y) ||
    !isNumber(value.width) ||
    !isNumber(value.height) ||
    !oneOf(SKETCH_PAGE_WIDTHS)(value.breakpoint) ||
    !optional(value.fidelity, oneOf(SKETCH_FIDELITIES)) ||
    !isSource(value.source) ||
    !isRecord(value.tries) ||
    !Object.values(value.tries).every(isString) ||
    !optional(value.note, isString) ||
    !optional(value.converted, isConverted) ||
    !isRecord(value.nodes) ||
    !isAuthor(value.createdBy) ||
    !isNumber(value.createdAt) ||
    !isAuthor(value.updatedBy) ||
    !isNumber(value.updatedAt)
  ) {
    return undefined;
  }

  const nodes: Record<string, SketchNode> = {};
  for (const [id, node] of Object.entries(value.nodes)) {
    if (!isSketchNode(node) || node.id !== id) {
      return undefined;
    }

    nodes[id] = node;
  }

  const tries: Partial<Record<string, string>> = {};
  for (const [name, tried] of Object.entries(value.tries)) {
    if (isString(tried)) {
      tries[name] = tried;
    }
  }

  return {
    id: value.id,
    sketchId: value.sketchId,
    title: value.title,
    x: value.x,
    y: value.y,
    width: value.width,
    height: value.height,
    breakpoint: value.breakpoint,
    // A design is a page that says no fidelity: one way to be one.
    ...(isSketchDraft({ fidelity: SKETCH_FIDELITIES.find(each => each === value.fidelity) })
      ? { fidelity: SKETCH_FIDELITIES.find(each => each === value.fidelity) }
      : {}),
    source: value.source,
    tries,
    ...(isString(value.note) ? { note: value.note } : {}),
    ...(isConverted(value.converted) ? { converted: value.converted } : {}),
    nodes,
    createdBy: value.createdBy,
    createdAt: value.createdAt,
    updatedBy: value.updatedBy,
    updatedAt: value.updatedAt
  };
};

/** A sketch read off untyped data, whole, or `undefined`. */
export const readSketch = (value: unknown): Sketch | undefined => {
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.title) ||
    !Array.isArray(value.pageIds) ||
    !value.pageIds.every(isString) ||
    !Array.isArray(value.notes) ||
    !value.notes.every(isNote) ||
    !Array.isArray(value.references) ||
    !value.references.every(isReference) ||
    !Array.isArray(value.flows) ||
    !value.flows.every(isFlow) ||
    (value.blocks !== undefined && (!Array.isArray(value.blocks) || !value.blocks.every(isBlock))) ||
    !isAuthor(value.createdBy) ||
    !isNumber(value.createdAt) ||
    !isAuthor(value.updatedBy) ||
    !isNumber(value.updatedAt)
  ) {
    return undefined;
  }

  return {
    id: value.id,
    title: value.title,
    pageIds: value.pageIds,
    notes: value.notes,
    references: value.references,
    flows: value.flows,
    ...(Array.isArray(value.blocks) && value.blocks.length > 0 ? { blocks: value.blocks.filter(isBlock) } : {}),
    createdBy: value.createdBy,
    createdAt: value.createdAt,
    updatedBy: value.updatedBy,
    updatedAt: value.updatedAt
  };
};
