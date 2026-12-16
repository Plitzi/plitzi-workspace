import clsx from 'clsx';

import GraphRowItem from './components/GraphRowItem';
import { GRAPH, lanePaths, laneOfRow, laneX, onTheDraft, rowDelay, rowTops, rowY } from '../../helpers';

import type { BranchGraph as TBranchGraph } from '../../helpers';

export type BranchGraphProps = {
  graph: TBranchGraph;
  selected?: string;
  here?: string;
  /** The row opened to what it changed, by its key. */
  open?: string;
  onSelect: (branch: string) => void;
  /** A row with something to open asked to open, or to close. */
  onToggle: (key: string) => void;
};

/**
 * The draft and its branches drawn as a version-control tool draws them — the draft a line down the left, each branch a
 * coloured lane leaving it where it was made and coming back where it was merged, an open one running up to its latest change —
 * with a row beside each node saying what happened. A branch's row selects it.
 */
const BranchGraph = ({ graph, selected, here, open, onSelect, onToggle }: BranchGraphProps) => {
  const width = laneX(graph.lanes) + GRAPH.first;
  // A row opened to what it changed pushes the rows under it down, and the lanes with them.
  const { tops, height } = rowTops(graph.rows, open);
  const paths = lanePaths(graph, tops);

  return (
    <div className="relative">
      <svg
        width={width}
        height={height}
        className="pointer-events-none absolute top-0 left-0 z-10"
        aria-hidden
        viewBox={`0 0 ${String(width)} ${String(height)}`}
      >
        <path
          d={`M ${String(laneX(0))} ${String(rowY(0, tops))} L ${String(laneX(0))} ${String(rowY(graph.rows.length - 1, tops))}`}
          pathLength={1}
          strokeDasharray={1}
          className="stroke-primary-500 motion-safe:animate-branch-lane-draw"
          strokeWidth={2}
        />
        {paths.map(path => {
          const tone = graph.toneOf[path.branch];

          return (
            <path
              key={path.key}
              d={path.d}
              fill="none"
              strokeWidth={path.branch === selected ? 3 : 2}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              style={{ animationDelay: `${String(120 + path.lane * 70)}ms` }}
              className={clsx('motion-safe:animate-branch-lane-draw transition-[opacity,stroke-width] duration-300', {
                'stroke-amber-500': tone === 'amber',
                'stroke-sky-500': tone === 'sky',
                'stroke-rose-500': tone === 'rose',
                'stroke-emerald-500': tone === 'emerald',
                'stroke-lime-500': tone === 'lime',
                'stroke-slate-400': tone === 'slate',
                'opacity-60': path.branch !== selected && selected !== undefined
              })}
            />
          );
        })}
        {graph.rows.map((row, index) => {
          const x = laneX(laneOfRow(row));
          const y = rowY(index, tops);
          const tone = 'branch' in row ? graph.toneOf[row.branch] : undefined;
          const filled = {
            'fill-amber-500': tone === 'amber',
            'fill-sky-500': tone === 'sky',
            'fill-rose-500': tone === 'rose',
            'fill-emerald-500': tone === 'emerald',
            'fill-lime-500': tone === 'lime',
            'fill-slate-400': tone === 'slate'
          };
          const ringed = {
            'stroke-amber-500': tone === 'amber',
            'stroke-sky-500': tone === 'sky',
            'stroke-rose-500': tone === 'rose',
            'stroke-emerald-500': tone === 'emerald',
            'stroke-lime-500': tone === 'lime',
            'stroke-slate-400': tone === 'slate'
          };

          return (
            <g
              key={row.key}
              style={{ animationDelay: rowDelay(index), transformBox: 'fill-box', transformOrigin: 'center' }}
              className="motion-safe:animate-branch-node-in"
            >
              {row.kind === 'merge' && (
                <rect
                  x={x - 5}
                  y={y - 5}
                  width={10}
                  height={10}
                  transform={`rotate(45 ${String(x)} ${String(y)})`}
                  className={clsx('stroke-ui-panel', filled)}
                  strokeWidth={2}
                />
              )}
              {onTheDraft(row) && (
                <circle
                  cx={x}
                  cy={y}
                  r={row.kind === 'drafts' ? 5 : 4}
                  className="fill-primary-500 stroke-ui-panel"
                  strokeWidth={2}
                />
              )}
              {row.kind === 'now' && (
                <circle cx={x} cy={y} r={6} className="fill-primary-500 stroke-primary-300" strokeWidth={2} />
              )}
              {row.kind === 'start' && (
                <circle cx={x} cy={y} r={4} className="fill-ui-panel stroke-primary-500" strokeWidth={2} />
              )}
              {row.kind === 'change' && row.count !== undefined && (
                <circle cx={x} cy={y} r={7} fill="none" className={clsx('opacity-60', ringed)} strokeWidth={1.5} />
              )}
              {row.kind === 'change' && (
                <circle
                  cx={x}
                  cy={y}
                  r={row.head ? 4.5 : 4}
                  className={clsx('stroke-ui-panel', filled)}
                  strokeWidth={2}
                />
              )}
              {row.kind === 'empty' && (
                <circle cx={x} cy={y} r={4.5} className={clsx('fill-ui-panel', ringed)} strokeWidth={2} />
              )}
            </g>
          );
        })}
      </svg>
      <ol aria-label="The draft and its branches">
        {graph.rows.map((row, index) => (
          <GraphRowItem
            key={row.key}
            row={row}
            delay={rowDelay(index)}
            indent={width}
            selected={'branch' in row && row.branch === selected}
            open={row.key === open}
            {...('branch' in row ? { tone: graph.toneOf[row.branch] } : {})}
            {...(here ? { here } : {})}
            onSelect={onSelect}
            onToggle={onToggle}
          />
        ))}
      </ol>
    </div>
  );
};

export default BranchGraph;
