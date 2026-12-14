import { SKETCH_LIMITS, pageFootprint } from '@plitzi/sdk-shared/sketch';

import { SKETCH_PAGE_GAP, SKETCH_PAGE_SIZES } from './defaults';
import { Refused, finite, freshId, pageOf, setNote, stamp, touch, writePage } from './session';

import type { Session } from './session';
import type { SketchOperation } from './types';
import type { SketchNode, SketchObject, SketchPage, SketchPageSource } from '@plitzi/sdk-shared/sketch';

type PageOperation = Extract<
  SketchOperation,
  { op: 'updateSketch' | 'addPage' | 'updatePage' | 'duplicatePage' | 'deletePage' | 'converted' }
>;

const pageTaken = (session: Session) => (id: string) => Object.hasOwn(session.pages, id);

type Box = { x: number; y: number; width: number; height: number };

/** How far the sketch reaches from its middle, each way. */
const REACH = SKETCH_LIMITS.surface / 2;

/**
 * Where a page goes when its place is not said: clear of everything on the sketch — every page with what is drawn
 * around it, every note and reference — right of it all on the last page's row, or below it all once the row reaches the
 * sketch's edge. Its own surroundings, for a part of a space's page, clear too. A place said is kept as said.
 */
const nextSpot = (
  session: Session,
  size: { width: number; height: number },
  source: SketchPageSource = { kind: 'empty' }
): { x: number; y: number } => {
  // How far the page sits inside what it takes: the rest of its space page drawn left of it and above it.
  const inset = source.kind === 'space-part' ? { x: source.x, y: source.y } : { x: 0, y: 0 };
  const taken: Box[] = [
    ...session.sketch.pageIds.flatMap(id =>
      Object.hasOwn(session.pages, id) ? [pageFootprint(session.pages[id])] : []
    ),
    ...session.sketch.notes,
    ...session.sketch.references
  ];
  if (taken.length === 0) {
    return inset;
  }

  const lastId = session.sketch.pageIds.at(-1);
  const last =
    lastId !== undefined && Object.hasOwn(session.pages, lastId) ? pageFootprint(session.pages[lastId]) : taken[0];
  const right = Math.max(...taken.map(box => box.x + box.width));
  const wide = source.kind === 'space-part' ? Math.max(source.pageWidth, inset.x + size.width) : size.width;
  if (right + SKETCH_PAGE_GAP + wide <= REACH) {
    return { x: right + SKETCH_PAGE_GAP + inset.x, y: last.y + inset.y };
  }

  return {
    x: Math.min(...taken.map(box => box.x)) + inset.x,
    y: Math.max(...taken.map(box => box.y + box.height)) + SKETCH_PAGE_GAP + inset.y
  };
};

const addPage = (session: Session, operation: Extract<PageOperation, { op: 'addPage' }>) => {
  const { author, now } = session.context;
  const id = freshId(session, 'page', pageTaken(session), operation.id);
  finite(operation.x, 'the page x');
  finite(operation.y, 'the page y');
  const width = operation.width ?? SKETCH_PAGE_SIZES[operation.breakpoint ?? 'desktop'].width;
  const height = operation.height ?? SKETCH_PAGE_SIZES[operation.breakpoint ?? 'desktop'].height;
  const spot = nextSpot(session, { width, height }, operation.source);
  const page: SketchPage = {
    id,
    sketchId: session.sketch.id,
    title: operation.title,
    x: operation.x ?? spot.x,
    y: operation.y ?? spot.y,
    width,
    height,
    breakpoint: operation.breakpoint ?? 'desktop',
    source: operation.source ?? { kind: 'empty' },
    tries: {},
    ...(operation.note ? { note: operation.note } : {}),
    nodes: {},
    createdBy: author,
    createdAt: now,
    updatedBy: author,
    updatedAt: now
  };
  session.pages[id] = page;
  stamp(session, { ...session.sketch, pageIds: [...session.sketch.pageIds, id] });
  touch(session, id);
  session.answers.push(
    `page ${id} "${page.title}" added at (${String(page.x)}, ${String(page.y)}) ${String(page.width)}×${String(page.height)}`
  );
};

const updatePage = (session: Session, operation: Extract<PageOperation, { op: 'updatePage' }>) => {
  const page = pageOf(session, operation.pageId);
  const tries = { ...page.tries };
  for (const [name, value] of Object.entries(operation.tries ?? {})) {
    if (value === null) {
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- a try taken back
      delete tries[name];
    } else {
      tries[name] = value;
    }
  }

  for (const key of ['x', 'y', 'width', 'height'] as const) {
    finite(operation[key], `the page's ${key}`);
  }

  writePage(
    session,
    setNote(
      {
        ...page,
        ...(operation.title === undefined ? {} : { title: operation.title }),
        ...(operation.breakpoint === undefined ? {} : { breakpoint: operation.breakpoint }),
        ...(operation.x === undefined ? {} : { x: operation.x }),
        ...(operation.y === undefined ? {} : { y: operation.y }),
        ...(operation.width === undefined ? {} : { width: operation.width }),
        ...(operation.height === undefined ? {} : { height: operation.height }),
        tries
      },
      operation.note
    )
  );
};

/** A page made a page of the space: said on it, and in the activity, by who wrote it and when. */
const converted = (session: Session, operation: Extract<PageOperation, { op: 'converted' }>) => {
  const page = pageOf(session, operation.pageId);
  const { author, now } = session.context;
  const { source } = page;
  const { spacePageId, componentId } = operation;
  if ((spacePageId === undefined) === (componentId === undefined)) {
    throw new Refused(
      'sketch-converted',
      `\`converted\` on page \`${page.id}\` names ${spacePageId ? 'both a page and a component' : 'neither a page nor a component'}`,
      { pageId: page.id }
    );
  }

  // Written back to what it was taken from, the page is that again: what was taken is what is there now.
  const retaken =
    operation.taken &&
    (source.kind === 'space-page' || source.kind === 'space-part' || source.kind === 'space-component')
      ? { ...source, taken: operation.taken }
      : source;
  writePage(session, {
    ...page,
    source: retaken,
    converted: { ...(spacePageId ? { spacePageId } : { componentId }), at: now, by: author }
  });
  session.answers.push(
    spacePageId
      ? `page ${page.id} "${page.title}" made the space's page ${spacePageId}`
      : `page ${page.id} "${page.title}" made, or written into, the space's component ${componentId ?? ''}`
  );
};

const duplicatePage = (session: Session, operation: Extract<PageOperation, { op: 'duplicatePage' }>) => {
  const { author, now } = session.context;
  const page = pageOf(session, operation.pageId);
  const id = freshId(session, 'page', pageTaken(session), operation.id);
  const ids = new Map<string, string>([[page.id, id]]);
  for (const node of Object.values(page.nodes)) {
    ids.set(
      node.id,
      freshId(
        session,
        node.type === 'layer' ? 'layer' : node.kind,
        taken => taken === id || [...ids.values()].includes(taken)
      )
    );
  }

  const nodes: Record<string, SketchNode> = {};
  for (const node of Object.values(page.nodes)) {
    const copy: SketchNode = {
      ...node,
      id: ids.get(node.id) ?? node.id,
      parentId: ids.get(node.parentId) ?? id,
      version: 1
    };
    nodes[copy.id] = copy;
  }

  const spot = nextSpot(session, page);
  const { converted: _original, ...copied } = page;
  session.pages[id] = {
    ...copied,
    id,
    title: operation.title ?? `${page.title} (copy)`,
    ...spot,
    source: { kind: 'sketch-page', pageId: page.id },
    nodes,
    createdBy: author,
    createdAt: now,
    updatedBy: author,
    updatedAt: now
  };
  stamp(session, { ...session.sketch, pageIds: [...session.sketch.pageIds, id] });
  touch(session, id);
  session.answers.push(`page ${id} "${session.pages[id].title}" is a copy of ${page.id}`);
};

const deletePage = (session: Session, operation: Extract<PageOperation, { op: 'deletePage' }>) => {
  const page = pageOf(session, operation.pageId);
  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- the page goes
  delete session.pages[page.id];
  session.touched.delete(page.id);
  session.deleted.add(page.id);
  const flows = session.sketch.flows
    .map(flow => ({ ...flow, pageIds: flow.pageIds.filter(id => id !== page.id) }))
    .map(flow => (flow.startPageId === page.id ? { ...flow, startPageId: flow.pageIds.at(0) ?? '' } : flow))
    .filter(flow => flow.startPageId !== '');
  stamp(session, { ...session.sketch, pageIds: session.sketch.pageIds.filter(id => id !== page.id), flows });
  const unlinked: string[] = [];
  for (const other of session.sketch.pageIds.map(id => session.pages[id])) {
    const linking = Object.values(other.nodes).filter(
      (node): node is SketchObject => node.type === 'object' && node.linkTo === page.id
    );
    if (linking.length === 0) {
      continue;
    }

    const nodes = { ...other.nodes };
    for (const node of linking) {
      const { linkTo: _gone, ...rest } = node;
      nodes[node.id] = { ...rest, version: node.version + 1 };
      unlinked.push(`${node.id} on "${other.title}"`);
      touch(session, other.id, node.id);
    }

    writePage(session, { ...other, nodes });
  }

  const links = unlinked.length > 0 ? `; links to it taken off ${unlinked.join(', ')}` : '';
  session.answers.push(`page ${page.id} "${page.title}" deleted${links}`);
};

/** A change to the sketch itself or to its pages as wholes. */
export const runPageOperation = (session: Session, operation: PageOperation): void => {
  switch (operation.op) {
    case 'updateSketch':
      stamp(session, { ...session.sketch, title: operation.title });
      session.answers.push(`sketch renamed "${operation.title}"`);

      return;
    case 'addPage':
      addPage(session, operation);

      return;
    case 'updatePage':
      updatePage(session, operation);

      return;
    case 'duplicatePage':
      duplicatePage(session, operation);

      return;
    case 'deletePage':
      deletePage(session, operation);

      return;
    case 'converted':
      converted(session, operation);
  }
};
