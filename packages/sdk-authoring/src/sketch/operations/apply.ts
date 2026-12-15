import { SKETCH_LIMITS } from '@plitzi/sdk-shared/sketch';

import { runBlockOperation } from './blocks';
import { runNodeOperation } from './nodes';
import { runPageOperation } from './pages';
import { runPartOperation } from './parts';
import { Refused } from './session';
import { lintSketch, lintSketchPage } from '../lint';
import { blockingSketchProblems } from '../problems';

import type { Session } from './session';
import type { SketchOperation, SketchState, SketchWriteContext, SketchWriteResult } from './types';
import type { SketchProblem } from '../problems';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

const run = (session: Session, operation: SketchOperation): void => {
  switch (operation.op) {
    case 'updateSketch':
    case 'addPage':
    case 'updatePage':
    case 'duplicatePage':
    case 'deletePage':
    case 'converted':
      runPageOperation(session, operation);

      return;
    case 'add':
    case 'update':
    case 'reparent':
    case 'order':
    case 'duplicate':
    case 'delete':
    case 'put':
      runNodeOperation(session, operation);

      return;
    case 'keepBlock':
    case 'pasteBlock':
    case 'updateBlock':
    case 'deleteBlock':
      runBlockOperation(session, operation);

      return;
    default:
      runPartOperation(session, operation);
  }
};

/** How far the sketch reaches from its middle, each way. */
const REACH = SKETCH_LIMITS.surface / 2;

const pastTheEdge = (page: SketchPage): boolean =>
  page.x < -REACH || page.y < -REACH || page.x + page.width > REACH || page.y + page.height > REACH;

/**
 * Applies a batch of operations to a sketch — whole or not at all — and checks what it wrote, as `writer` is held to
 * it: a person is told and not stopped, but for what a sketch is made of; an agent is refused whole on any problem in
 * what it wrote that no intent passes. What the batch did not touch is not its to answer for.
 */
export const applySketchOperations = (
  state: SketchState,
  operations: readonly SketchOperation[],
  context: SketchWriteContext
): SketchWriteResult => {
  const session: Session = {
    context,
    sketch: state.sketch,
    pages: { ...state.pages },
    touched: new Map(),
    deleted: new Set(),
    answers: [],
    sketchChanged: false
  };

  try {
    for (const operation of operations) {
      run(session, operation);
    }
  } catch (error) {
    if (error instanceof Refused) {
      return { ok: false, problems: [error.problem] };
    }

    throw error;
  }

  const { sketch, pages } = session;
  const pageProblems = [...session.touched.entries()].flatMap(([pageId, nodeIds]) =>
    lintSketchPage(pages[pageId], sketch, context.space, context.pictures).filter(
      problem => problem.nodeId === undefined || nodeIds.has(problem.nodeId)
    )
  );
  const edges: SketchProblem[] = [...session.touched.keys()]
    .map(pageId => pages[pageId])
    .filter(pastTheEdge)
    .map(page => ({
      code: 'sketch-limit',
      pageId: page.id,
      message: `page "${page.title}" reaches past the sketch's edge, ${String(REACH)}px each way from its middle`
    }));
  const sketchProblems = session.sketchChanged ? lintSketch(sketch, new Set(Object.keys(pages)), context.pictures) : [];
  const problems = [...sketchProblems, ...edges, ...pageProblems];
  const blocking = blockingSketchProblems(problems, context.writer);
  if (blocking.length > 0) {
    return { ok: false, problems: blocking };
  }

  return {
    ok: true,
    state: { sketch, pages },
    // A page deleted and made again under its id is in both: the one it had is gone, the new one is written.
    written: [...session.touched.keys()].filter(id => Object.hasOwn(pages, id)),
    deleted: [...session.deleted].filter(id => Object.hasOwn(state.pages, id)),
    sketchChanged: session.sketchChanged,
    answers: session.answers,
    problems
  };
};
