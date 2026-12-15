import clsx from 'clsx';
import { memo, useCallback } from 'react';

import type { SketchBox, SketchIssue, SketchNode } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type NodeHandleProps = {
  node: SketchNode;
  /** Where it is drawn on the page now: a drag's, over the page's. */
  box: SketchBox;
  /** Its place in the order the page is drawn: what is on top takes the pointer first. */
  order: number;
  selected: boolean;
  /** What reads wrong on it, not said to be on purpose: marked, and said to a reader. */
  problems: readonly SketchIssue[];
  /** How many comment threads on it still wait on someone. */
  comments: number;
  zoom: number;
  /** The header's element outlines: drawn dark, light, or not at all. */
  outlines: 'black' | 'white' | 'none';
  /** On the loose page, whose ground the pointer passes through: it takes the pointer itself. */
  reachable?: boolean;
  /** A double click on words: they are written in place. */
  onEdit?: (nodeId: string) => void;
  /** Its marks pressed: the dot of what reads wrong opens its issues, the count of threads its comments. */
  onInspect?: (nodeId: string, tab: 'issues' | 'comments') => void;
  onPointerDown: (e: ReactPointerEvent, nodeId: string) => void;
};

/**
 * What a layer or an object of the page is picked and moved by: a box over its drawn element, named for a reader by
 * what it is and says. Drawn above the canvas, never in it — the canvas is the space's elements only.
 */
const NodeHandle = ({
  node,
  box,
  order,
  selected,
  problems,
  comments,
  zoom,
  outlines,
  reachable = false,
  onEdit,
  onInspect,
  onPointerDown
}: NodeHandleProps) => {
  const handlePointerDown = useCallback((e: ReactPointerEvent) => onPointerDown(e, node.id), [node.id, onPointerDown]);

  const handleDoubleClick = useCallback(() => onEdit?.(node.id), [node.id, onEdit]);

  // A mark pressed opens what it marks, the press kept from the handle — it neither drags nor selects the handle anew.
  const handleIssuesDown = useCallback(
    (e: ReactPointerEvent) => {
      e.stopPropagation();
      onInspect?.(node.id, 'issues');
    },
    [node.id, onInspect]
  );

  const handleCommentsDown = useCallback(
    (e: ReactPointerEvent) => {
      e.stopPropagation();
      onInspect?.(node.id, 'comments');
    },
    [node.id, onInspect]
  );
  const words = node.type === 'object' ? (node.kind === 'image' ? node.alt : node.text)?.trim() : node.name;
  const what = node.type === 'layer' ? 'layer' : node.kind;
  const said = problems.map(problem => problem.message).join('; ');

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={[
        words ? `${what}: ${words}` : what,
        said,
        comments > 0 ? `${String(comments)} comment thread${comments === 1 ? '' : 's'} waiting` : ''
      ]
        .filter(Boolean)
        .join(' — ')}
      title={said || undefined}
      className={clsx(
        'absolute group-data-[hand=true]/sketch:pointer-events-none hover:outline hover:outline-sky-500 focus-visible:outline focus-visible:outline-sky-500',
        {
          'pointer-events-auto': reachable,
          'outline outline-sky-500': selected,
          'cursor-move': !node.locked,
          'cursor-default': node.locked,
          'outline-dashed': node.type === 'layer' && !selected,
          // The header's element outlines: every layer dashed and every object dotted, dark or light — or none.
          'outline outline-dotted': outlines !== 'none' && !selected && node.type === 'object',
          outline: outlines !== 'none' && !selected && node.type === 'layer',
          'outline-zinc-900/35': outlines === 'black' && !selected,
          'outline-white/45': outlines === 'white' && !selected
        }
      )}
      style={{
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        zIndex: order,
        transform: box.rotation === 0 ? undefined : `rotate(${String(box.rotation)}deg)`,
        outlineWidth: (selected ? 2 : 1) / zoom,
        // Drawn inside its box: one against the page's edge is never cut by the page, which holds what it draws.
        outlineOffset: -(selected ? 2 : 1) / zoom
      }}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleDoubleClick}
    >
      {problems.length > 0 && (
        <span
          aria-hidden
          title="What reads wrong on it — press to see it"
          className="absolute -top-1 -right-1 cursor-pointer rounded-full bg-amber-500 ring-amber-500/30 hover:ring-4"
          style={{ width: 8 / zoom, height: 8 / zoom }}
          onPointerDown={handleIssuesDown}
        />
      )}
      {comments > 0 && (
        <span
          aria-hidden
          title="Its comments — press to read them"
          onPointerDown={handleCommentsDown}
          className="bg-primary-600 absolute -top-2 -left-2 flex cursor-pointer items-center justify-center rounded-full font-semibold text-white"
          style={{ minWidth: 16 / zoom, height: 16 / zoom, fontSize: 10 / zoom, padding: `0 ${String(4 / zoom)}px` }}
        >
          {comments}
        </span>
      )}
    </button>
  );
};

export default memo(NodeHandle);
