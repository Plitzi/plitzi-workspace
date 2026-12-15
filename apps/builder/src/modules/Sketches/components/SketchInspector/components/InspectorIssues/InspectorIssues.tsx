import { use, useCallback } from 'react';

import { isSketchMadeOfCode } from '@plitzi/sdk-authoring';

import { isSketchCode } from './helpers';
import { layerLabelOf } from '../../../../helpers/layers';
import SketchInspectContext from '../../../../SketchInspectContext';
import OverlapNotice from '../OverlapNotice';
import ProblemRow from '../ProblemRow';

import type { Sketch, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type InspectorIssuesProps = {
  page: SketchPage;
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  /** The layer or object in hand; none, the page — and then what reads wrong anywhere on it. */
  nodeId?: string;
  problems: readonly SketchIssue[];
  change: (operations: SketchOperation[]) => void;
};

/**
 * What reads wrong where the inspector is, one card each: what, how to fix it, and — for a check of how it reads or
 * converts — that it is so on purpose. A page lists its own and those of everything on it, each a click from its
 * layer; a page sitting on another says so first, with the move that takes it clear.
 */
const InspectorIssues = ({ page, sketch, pages, nodeId, problems, change }: InspectorIssuesProps) => {
  const { inspect } = use(SketchInspectContext);
  const overlapsShown = nodeId === undefined;

  const handleIntend = useCallback(
    (problem: SketchIssue) => {
      const target = problem.nodeId ?? nodeId;
      if (target !== undefined) {
        change([
          { op: 'update', pageId: page.id, id: target, intents: { [problem.code]: 'on purpose, said by a person' } }
        ]);
      }
    },
    [change, nodeId, page.id]
  );

  const handleShow = useCallback((target: string) => inspect(page.id, [target], 'issues'), [inspect, page.id]);

  return (
    <div className="flex flex-col gap-2">
      {overlapsShown && <OverlapNotice page={page} sketch={sketch} pages={pages} change={change} />}
      {problems.length === 0 && (
        <p className="text-ui-fg-subtle flex items-center gap-2 text-xs">
          <i className="fa-solid fa-check text-emerald-600 dark:text-emerald-400" aria-hidden />
          {nodeId === undefined ? 'Nothing on this page to look at.' : 'Nothing to look at here.'}
        </p>
      )}
      {problems.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="What reads wrong">
          {problems.map(problem => {
            const on =
              problem.nodeId && Object.hasOwn(page.nodes, problem.nodeId) ? page.nodes[problem.nodeId] : undefined;

            return (
              <ProblemRow
                key={`${problem.nodeId ?? ''}:${problem.code}:${problem.message}`}
                problem={problem}
                where={nodeId === undefined && on ? { id: on.id, label: layerLabelOf(on) } : undefined}
                canIntend={
                  (problem.nodeId ?? nodeId) !== undefined &&
                  isSketchCode(problem.code) &&
                  !isSketchMadeOfCode(problem.code)
                }
                onIntend={handleIntend}
                onShow={handleShow}
              />
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default InspectorIssues;
