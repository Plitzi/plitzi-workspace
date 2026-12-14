import { childrenOf, placeNodes } from '@plitzi/sdk-shared/sketch';

import { SKETCH_GAP } from './defaults';

import type { SketchLookPatch, SketchObjectFields, SketchPlacement, SketchWriteContext } from './types';
import type { SketchCode, SketchProblem } from '../problems';
import type { Sketch, SketchLayer, SketchLook, SketchNode, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

/** A write that cannot go on: the batch stops, nothing of it lands. */
export class Refused extends Error {
  readonly problem: SketchProblem;

  constructor(code: SketchCode, message: string, at: { pageId?: string; nodeId?: string } = {}) {
    super(message);
    this.problem = { code, message, ...at };
  }
}

/** A batch as it runs: the sketch and pages it has made so far, and what it touched, deleted and said. */
export type Session = {
  context: SketchWriteContext;
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  /** The pages written, each with the layers and objects the batch changed on it. */
  touched: Map<string, Set<string>>;
  deleted: Set<string>;
  answers: string[];
  sketchChanged: boolean;
};

const ID = /^[A-Za-z][A-Za-z0-9_-]*$/;

export const touch = (session: Session, pageId: string, nodeId?: string): void => {
  const set = session.touched.get(pageId) ?? new Set<string>();
  if (nodeId) {
    set.add(nodeId);
  }

  session.touched.set(pageId, set);
};

export const stamp = (session: Session, sketch: Sketch): void => {
  session.sketch = { ...sketch, updatedBy: session.context.author, updatedAt: session.context.now };
  session.sketchChanged = true;
};

export const pageOf = (session: Session, pageId: string): SketchPage => {
  if (!Object.hasOwn(session.pages, pageId) || !session.sketch.pageIds.includes(pageId)) {
    throw new Refused('sketch-page-unknown', `the sketch has no page \`${pageId}\``, { pageId });
  }

  return session.pages[pageId];
};

export const writePage = (session: Session, page: SketchPage): SketchPage => {
  const written = { ...page, updatedBy: session.context.author, updatedAt: session.context.now };
  session.pages[page.id] = written;
  touch(session, page.id);

  return written;
};

/** A new id — the one wanted when it is free and well formed — never one `taken` says is used. */
export const freshId = (session: Session, prefix: string, taken: (id: string) => boolean, wanted?: string): string => {
  if (wanted !== undefined) {
    if (!ID.test(wanted) || taken(wanted)) {
      throw new Refused('sketch-parent', `\`${wanted}\` is no free id: a letter first, then letters, digits, - and _`);
    }

    return wanted;
  }

  let id = session.context.newId(prefix);
  while (taken(id)) {
    id = session.context.newId(prefix);
  }

  return id;
};

export const finite = (value: number | undefined, what: string): void => {
  if (value !== undefined && !Number.isFinite(value)) {
    throw new Refused('sketch-size', `${what} is not a number`);
  }
};

export const nodeOf = (page: SketchPage, id: string, version?: number): SketchNode => {
  if (!Object.hasOwn(page.nodes, id)) {
    throw new Refused('sketch-node-unknown', `page "${page.title}" has no layer or object \`${id}\``, {
      pageId: page.id,
      nodeId: id
    });
  }

  const node = page.nodes[id];
  if (version !== undefined && version !== node.version) {
    throw new Refused(
      'sketch-stale',
      `${node.id} is at version ${String(node.version)}, the write was made against ${String(version)}`,
      { pageId: page.id, nodeId: id }
    );
  }

  return node;
};

/** What a new node goes in: a layer of the page, or the page. */
export const parentOf = (page: SketchPage, parentId: string | undefined): string => {
  const id = parentId ?? page.id;
  if (id !== page.id && (!Object.hasOwn(page.nodes, id) || page.nodes[id].type !== 'layer')) {
    throw new Refused('sketch-parent', `\`${id}\` is no layer of page "${page.title}"`, { pageId: page.id });
  }

  return id;
};

/** Whether what `parentId` holds is placed by it: a column, row or grid layer. */
export const isArranged = (page: SketchPage, parentId: string): boolean => {
  if (parentId === page.id || !Object.hasOwn(page.nodes, parentId)) {
    return false;
  }

  const parent = page.nodes[parentId];

  return parent.type === 'layer' && parent.arrangement.mode !== 'free';
};

/** Where something new goes: beside what it names, or under what its parent holds. */
export const placeNew = (
  page: SketchPage,
  parentId: string,
  size: { width: number; height: number },
  place: SketchPlacement | undefined
): { x: number; y: number } => {
  if (place) {
    const other = nodeOf(page, place.beside);
    if (other.parentId !== parentId) {
      throw new Refused('sketch-parent', `${other.id} is not in the same layer as what is placed beside it`, {
        pageId: page.id,
        nodeId: other.id
      });
    }

    const gap = place.gap ?? SKETCH_GAP;
    const { x, y, width, height } = other.box;
    switch (place.side) {
      case 'below':
        return { x, y: y + height + gap };
      case 'above':
        return { x, y: y - size.height - gap };
      case 'right':
        return { x: x + width + gap, y };
      case 'left':
        return { x: x - size.width - gap, y };
    }
  }

  const siblings = childrenOf(page, parentId);
  if (siblings.length === 0) {
    return { x: 0, y: 0 };
  }

  const lowest = siblings.reduce((low, node) =>
    node.box.y + node.box.height > low.box.y + low.box.height ? node : low
  );

  return { x: lowest.box.x, y: lowest.box.y + lowest.box.height + SKETCH_GAP };
};

/** Where a node is drawn, as an answer says it. */
export const where = (page: SketchPage, node: SketchNode): string => {
  const placed = placeNodes(page);
  const box = Object.hasOwn(placed, node.id) ? placed[node.id] : node.box;
  const inLayer = node.parentId === page.id ? '' : ` in layer ${node.parentId}`;
  const round = (value: number) => String(Math.round(value));

  return `at (${round(box.x)}, ${round(box.y)}) ${round(box.width)}×${round(box.height)}${inLayer}`;
};

/** A record without some of its keys, as a new one. */
export const withoutKeys = <V>(record: Readonly<Record<string, V>>, keys: ReadonlySet<string>): Record<string, V> =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !keys.has(key)));

/** A record with entries set, and taken away where they say `null`, as a new one. */
export const applyEntries = <V>(
  record: Readonly<Record<string, V | undefined>>,
  changes: Readonly<Record<string, V | null>> | undefined
): Record<string, V> => {
  const kept = Object.entries(record).flatMap(([key, value]): [string, V][] =>
    value === undefined || (changes !== undefined && Object.hasOwn(changes, key)) ? [] : [[key, value]]
  );
  const set = Object.entries(changes ?? {}).flatMap(([key, value]): [string, V][] =>
    value === null ? [] : [[key, value]]
  );

  return Object.fromEntries([...kept, ...set]);
};

/** The fields of an object it may be without. */
type OptionalKey<T> = { [K in keyof T]-?: object extends Pick<T, K> ? K : never }[keyof T];

/** An optional field set, or taken away with `null`, as a new object; the same one when not said. */
const withField = <T extends object, K extends OptionalKey<T>>(
  target: T,
  key: K,
  value: T[K] | null | undefined
): T => {
  if (value === undefined) {
    return target;
  }

  if (value === null) {
    const { [key]: _gone, ...rest } = target;

    // Without an optional field it is still a T: the compiler cannot follow that for a key it knows only as generic.
    return rest as T;
  }

  return { ...target, [key]: value };
};

export const patchLook = (look: SketchLook, patch: SketchLookPatch | undefined): SketchLook => {
  let next: SketchLook = { ...look };
  if (!patch) {
    return next;
  }

  next = withField(next, 'fill', patch.fill);
  next = withField(next, 'color', patch.color);
  next = withField(next, 'font', patch.font);
  next = withField(next, 'fontSize', patch.fontSize);
  next = withField(next, 'fontWeight', patch.fontWeight);
  next = withField(next, 'lineHeight', patch.lineHeight);
  next = withField(next, 'textAlign', patch.textAlign);
  next = withField(next, 'radius', patch.radius);
  next = withField(next, 'border', patch.border);
  next = withField(next, 'shadow', patch.shadow);
  next = withField(next, 'opacity', patch.opacity);

  return next;
};

export const applyFields = (object: SketchObject, fields: SketchObjectFields | undefined): SketchObject => {
  let next: SketchObject = { ...object };
  if (!fields) {
    return next;
  }

  next = withField(next, 'name', fields.name);
  next = withField(next, 'text', fields.text);
  next = withField(next, 'placeholder', fields.placeholder);
  next = withField(next, 'picture', fields.picture);
  next = withField(next, 'src', fields.src);
  next = withField(next, 'alt', fields.alt);
  next = withField(next, 'shape', fields.shape);
  next = withField(next, 'component', fields.component);
  next = withField(next, 'classes', fields.classes);
  next = withField(next, 'linkTo', fields.linkTo);
  next = withField(next, 'hidden', fields.hidden);
  next = withField(next, 'locked', fields.locked);

  return next;
};

/** What of the fields a layer carries: its name, and whether it is hidden or locked. */
export const applyLayerFields = (layer: SketchLayer, fields: SketchObjectFields | undefined): SketchLayer => {
  let next: SketchLayer = { ...layer };
  next = withField(next, 'name', fields?.name);
  next = withField(next, 'hidden', fields?.hidden);
  next = withField(next, 'locked', fields?.locked);

  return next;
};

/** A page's note set, or taken away with `null`. */
export const setNote = (page: SketchPage, note: string | null | undefined): SketchPage => {
  return withField(page, 'note', note);
};
