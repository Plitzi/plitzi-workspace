import { isLoose } from './landing';

import type { SketchGroup, SketchSelection } from './selection';
import type { Sketch, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/** A rectangle on the sketch. */
export type SketchArea = { x: number; y: number; width: number; height: number };

/** One of the sketch's own things — a page (a loose element is one), a note, a reference — where it is. */
export type SketchItem = { kind: 'page' | 'note' | 'reference'; id: string; box: SketchArea };

/** How several things are lined up: by their left, centre or right edges, or their top, middle or bottom. */
export type GroupAlign = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

const touches = (a: SketchArea, b: SketchArea): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Every one of the sketch's own things, in the order they are drawn: pages, then notes, then references. */
export const itemsOf = (sketch: Pick<Sketch, 'notes' | 'references'>, pages: readonly SketchPage[]): SketchItem[] => [
  ...pages.map((page): SketchItem => ({ kind: 'page', id: page.id, box: page })),
  ...sketch.notes.map((note): SketchItem => ({ kind: 'note', id: note.id, box: note })),
  ...sketch.references.map((reference): SketchItem => ({ kind: 'reference', id: reference.id, box: reference }))
];

const EMPTY: SketchGroup = { pageIds: [], noteIds: [], referenceIds: [] };

/** The things of a selection as a group: a page selected (or what is selected on it) stands for the page. */
export const groupOf = (selection: SketchSelection): SketchGroup => {
  switch (selection?.kind) {
    case 'many':
      return { pageIds: selection.pageIds, noteIds: selection.noteIds, referenceIds: selection.referenceIds };
    case 'page':
      return { ...EMPTY, pageIds: [selection.pageId] };
    case 'note':
      return { ...EMPTY, noteIds: [selection.noteId] };
    case 'reference':
      return { ...EMPTY, referenceIds: [selection.referenceId] };
    default:
      return EMPTY;
  }
};

/** Whether an item is one of a group. */
export const inGroup = (group: SketchGroup, item: Pick<SketchItem, 'kind' | 'id'>): boolean =>
  (item.kind === 'page' ? group.pageIds : item.kind === 'note' ? group.noteIds : group.referenceIds).includes(item.id);

/** A group's items, in the order they are drawn. */
export const groupItems = (items: readonly SketchItem[], group: SketchGroup): SketchItem[] =>
  items.filter(item => inGroup(group, item));

/** One item, selected as a click selects it: a page itself, or a loose element's own layers and objects. */
export const selectionOfItem = (item: Pick<SketchItem, 'kind' | 'id'>, pages: Record<string, SketchPage>) => {
  if (item.kind === 'note') {
    return { kind: 'note', noteId: item.id } as const;
  }

  if (item.kind === 'reference') {
    return { kind: 'reference', referenceId: item.id } as const;
  }

  const page = Object.hasOwn(pages, item.id) ? pages[item.id] : undefined;
  const nodeIds =
    page && isLoose(page)
      ? Object.values(page.nodes)
          .filter(node => node.parentId === page.id)
          .map(node => node.id)
      : [];

  return { kind: 'page', pageId: item.id, nodeIds } as const;
};

/** A group as a selection: nothing, the one thing it holds selected as a click would, or several. */
export const selectionOfGroup = (
  group: SketchGroup,
  items: readonly SketchItem[],
  pages: Record<string, SketchPage>
): SketchSelection => {
  const held = groupItems(items, group);
  if (held.length === 0) {
    return undefined;
  }

  if (held.length === 1) {
    return selectionOfItem(held[0], pages);
  }

  return {
    kind: 'many',
    pageIds: held.filter(item => item.kind === 'page').map(item => item.id),
    noteIds: held.filter(item => item.kind === 'note').map(item => item.id),
    referenceIds: held.filter(item => item.kind === 'reference').map(item => item.id)
  };
};

/** What a rectangle dragged over the sketch's ground touches, as a group — added to `to` when ⇧ was held. */
export const marqueeGroup = (items: readonly SketchItem[], area: SketchArea, to: SketchGroup = EMPTY): SketchGroup => {
  const touched = items.filter(item => touches(item.box, area));
  const join = (kind: SketchItem['kind'], already: readonly string[]) => [
    ...new Set([...already, ...touched.filter(item => item.kind === kind).map(item => item.id)])
  ];

  return {
    pageIds: join('page', to.pageIds),
    noteIds: join('note', to.noteIds),
    referenceIds: join('reference', to.referenceIds)
  };
};

/** The rectangle around several. */
export const boundsOf = (boxes: readonly SketchArea[]): SketchArea | undefined => {
  if (boxes.length === 0) {
    return undefined;
  }

  const left = Math.min(...boxes.map(box => box.x));
  const top = Math.min(...boxes.map(box => box.y));
  const right = Math.max(...boxes.map(box => box.x + box.width));
  const bottom = Math.max(...boxes.map(box => box.y + box.height));

  return { x: left, y: top, width: right - left, height: bottom - top };
};

const placed = (item: SketchItem, x: number, y: number): SketchOperation =>
  item.kind === 'page'
    ? { op: 'updatePage', pageId: item.id, x, y }
    : item.kind === 'note'
      ? { op: 'updateNote', id: item.id, x, y }
      : { op: 'updateReference', id: item.id, x, y };

/** Several things moved together, each by the same distance. */
export const groupMoved = (items: readonly SketchItem[], dx: number, dy: number): SketchOperation[] =>
  dx === 0 && dy === 0 ? [] : items.map(item => placed(item, Math.round(item.box.x + dx), Math.round(item.box.y + dy)));

/** Several things lined up by one of their edges or middles, as design tools do: only those that move are written. */
export const groupAligned = (items: readonly SketchItem[], align: GroupAlign): SketchOperation[] => {
  const around = boundsOf(items.map(item => item.box));
  if (!around || items.length < 2) {
    return [];
  }

  return items.flatMap(({ box, ...item }) => {
    const x =
      align === 'left'
        ? around.x
        : align === 'center'
          ? around.x + (around.width - box.width) / 2
          : align === 'right'
            ? around.x + around.width - box.width
            : box.x;
    const y =
      align === 'top'
        ? around.y
        : align === 'middle'
          ? around.y + (around.height - box.height) / 2
          : align === 'bottom'
            ? around.y + around.height - box.height
            : box.y;
    const to = { x: Math.round(x), y: Math.round(y) };

    return to.x === box.x && to.y === box.y ? [] : [placed({ ...item, box }, to.x, to.y)];
  });
};

/** Several things deleted at once: one write, so ⌘Z brings them all back. */
export const groupDeleted = (group: SketchGroup): SketchOperation[] => [
  ...group.pageIds.map((pageId): SketchOperation => ({ op: 'deletePage', pageId })),
  ...group.noteIds.map((id): SketchOperation => ({ op: 'deleteNote', id })),
  ...group.referenceIds.map((id): SketchOperation => ({ op: 'deleteReference', id }))
];

/** What a group holds, said: "3 pages and 2 notes". */
export const groupSaid = (group: SketchGroup): string => {
  const said = (count: number, one: string) => (count === 1 ? `1 ${one}` : `${String(count)} ${one}s`);
  const parts = [
    group.pageIds.length > 0 ? said(group.pageIds.length, 'page') : '',
    group.noteIds.length > 0 ? said(group.noteIds.length, 'note') : '',
    group.referenceIds.length > 0 ? said(group.referenceIds.length, 'reference') : ''
  ].filter(Boolean);

  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : (parts[0] ?? '');
};
