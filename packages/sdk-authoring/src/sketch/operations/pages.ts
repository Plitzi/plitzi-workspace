import { SKETCH_FIDELITY_SAID, childrenOf, isSketchDraft } from '@plitzi/sdk-shared/sketch';

import { SKETCH_PAGE_SIZES } from './defaults';
import { sketchClearSpot } from '../placing';
import { followedSaid, resizePage } from './resize';
import {
  Refused,
  applyEntries,
  finite,
  freshId,
  pageOf,
  setNote,
  stamp,
  touch,
  withoutKeys,
  writePage
} from './session';

import type { Session } from './session';
import type { SketchOperation } from './types';
import type { SketchNode, SketchObject, SketchPage, SketchPageSource } from '@plitzi/sdk-shared/sketch';

type PageOperation = Extract<
  SketchOperation,
  { op: 'updateSketch' | 'addPage' | 'updatePage' | 'duplicatePage' | 'deletePage' | 'converted' }
>;

const pageTaken = (session: Session) => (id: string) => Object.hasOwn(session.pages, id);

/** Where a page goes when its place is not said: clear of everything on the sketch (`sketchClearSpot`). */
const nextSpot = (
  session: Session,
  size: { width: number; height: number },
  source?: SketchPageSource
): { x: number; y: number } => sketchClearSpot(session, size, source);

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
    ...(operation.fidelity && isSketchDraft(operation) ? { fidelity: operation.fidelity } : {}),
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
    `page ${id} "${page.title}" added at (${String(page.x)}, ${String(page.y)}) ${String(page.width)}×${String(page.height)}${page.fidelity ? `, ${SKETCH_FIDELITY_SAID[page.fidelity]}` : ''}`
  );
};

const updatePage = (session: Session, operation: Extract<PageOperation, { op: 'updatePage' }>) => {
  const page = pageOf(session, operation.pageId);
  const tries = applyEntries(page.tries, operation.tries);
  // A design is a page that says no fidelity: one way to be one.
  const { fidelity: _drawnAs, ...asDesign } = page;
  const drawn: SketchPage =
    operation.fidelity === undefined
      ? page
      : operation.fidelity === 'design'
        ? asDesign
        : { ...page, fidelity: operation.fidelity };
  const { fidelity } = operation;
  const redrawn = fidelity !== undefined && fidelity !== (page.fidelity ?? 'design');
  if (fidelity !== undefined && redrawn) {
    session.answers.push(`page ${page.id} "${page.title}" is drawn as ${SKETCH_FIDELITY_SAID[fidelity]}`);
  }

  for (const key of ['x', 'y', 'width', 'height'] as const) {
    finite(operation[key], `the page's ${key}`);
  }

  const next = setNote(
    {
      ...drawn,
      ...(operation.title === undefined ? {} : { title: operation.title }),
      ...(operation.breakpoint === undefined ? {} : { breakpoint: operation.breakpoint }),
      ...(operation.x === undefined ? {} : { x: operation.x }),
      ...(operation.y === undefined ? {} : { y: operation.y }),
      ...(operation.width === undefined ? {} : { width: operation.width }),
      ...(operation.height === undefined ? {} : { height: operation.height }),
      tries
    },
    operation.note
  );
  // A page resized takes what it holds with it, each as its anchor says, or is laid out again for a width it no longer
  // fits: one page for every width, not one each.
  const followed = resizePage(page, next);
  // What it holds, gone taller at the new width, is never cut off by its old height — unless a height was asked for.
  const bottom = Math.max(0, ...childrenOf(followed.page, page.id).map(node => node.box.y + node.box.height));
  const fitted =
    operation.height !== undefined
      ? { ...followed.page, height: operation.height }
      : bottom > followed.page.height
        ? { ...followed.page, height: Math.ceil(bottom) }
        : followed.page;
  writePage(session, fitted);
  // Read off before and after: what changed, said; nothing asked that differs, said too — never an empty answer.
  const changed = pageChanges(page, fitted);
  if (changed.length > 0) {
    session.answers.push(
      `page ${page.id} "${page.title}" ${changed.join(', ')}${followedSaid(followed.moved, followed.laidOut)}`
    );
  } else if (!redrawn) {
    session.answers.push(`page ${page.id} "${page.title}" left as it was: nothing asked differs from what it is`);
  }
};

/** What an update changed on a page, besides its fidelity (said on its own), as words. */
const pageChanges = (before: SketchPage, after: SketchPage): string[] => [
  ...(after.title === before.title ? [] : [`renamed "${after.title}"`]),
  ...(after.breakpoint === before.breakpoint ? [] : [`drawn at ${after.breakpoint} width`]),
  ...(after.x === before.x && after.y === before.y ? [] : [`moved to (${String(after.x)}, ${String(after.y)})`]),
  ...(after.width === before.width && after.height === before.height
    ? []
    : [`now ${String(after.width)}×${String(after.height)}`]),
  ...(after.note === before.note ? [] : [after.note === undefined ? 'its note taken off' : 'its note written']),
  ...(sameEntries(after.tries, before.tries) ? [] : ['what it tries changed'])
];

const sameEntries = (a: Partial<Record<string, string>>, b: Partial<Record<string, string>>): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, value]) => b[key] === value);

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
  session.pages = withoutKeys(session.pages, new Set([page.id]));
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
