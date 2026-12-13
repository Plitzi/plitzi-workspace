import clsx from 'clsx';
import { memo, useCallback, useMemo, useRef } from 'react';

import { HANDLE_SPOTS } from '../../../../helpers/handles';
import usePageDrag from '../../../../hooks/usePageDrag';
import usePageMove from '../../../../hooks/usePageMove';
import usePageSchema from '../../../../hooks/usePageSchema';
import ObjectHandle from '../ObjectHandle';
import PageCanvas from '../PageCanvas';
import ResizeHandle from '../ResizeHandle';

import type { Edges } from '../../../../helpers/snapping';
import type { SketchBox, SketchPage } from '../../../../model';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type SketchPageViewProps = {
  page: SketchPage;
  zoom: number;
  /** The objects of this page selected; none when the page itself is, undefined when another page is. */
  selectedIds: readonly string[] | undefined;
  customCss: string;
  onSelect: (pageId: string, objectIds: readonly string[], additive: boolean) => void;
  onPlace: (pageId: string, boxes: Record<string, SketchBox>) => void;
  onMovePage: (pageId: string, x: number, y: number) => void;
  measure: { start: () => void; stop: () => void };
};

/**
 * A page of the sketch where it sits on it: its title (dragged to move the page), its objects drawn as the space's
 * elements, and over them the handles that pick, move and resize them, with the guides a drag lines up with.
 */
const SketchPageView = ({
  page,
  zoom,
  selectedIds,
  customCss,
  onSelect,
  onPlace,
  onMovePage,
  measure
}: SketchPageViewProps) => {
  const canvasHost = useRef<HTMLDivElement>(null);
  const schema = usePageSchema(page);
  const { at, beginPageMove } = usePageMove(page, zoom, onMovePage);

  const handleCommit = useCallback((boxes: Record<string, SketchBox>) => onPlace(page.id, boxes), [onPlace, page.id]);

  const { draft, guides, beginMove, beginResize } = usePageDrag(page, zoom, canvasHost, handleCommit, measure);
  const selected = useMemo(() => selectedIds ?? [], [selectedIds]);
  const single = selected.length === 1 ? page.objects.find(object => object.id === selected[0]) : undefined;
  const singleBox = single ? (draft?.[single.id] ?? single) : undefined;

  const handleObjectPointerDown = useCallback(
    (e: ReactPointerEvent, objectId: string) => {
      if (e.button !== 0) {
        return;
      }

      if (e.shiftKey) {
        e.stopPropagation();
        onSelect(
          page.id,
          selected.includes(objectId) ? selected.filter(id => id !== objectId) : [...selected, objectId],
          true
        );

        return;
      }

      const moving = selected.includes(objectId) ? selected : [objectId];
      if (!selected.includes(objectId)) {
        onSelect(page.id, moving, false);
      }

      beginMove(e, moving);
    },
    [beginMove, onSelect, page.id, selected]
  );

  const handleResizePointerDown = useCallback(
    (e: ReactPointerEvent, edges: Edges) => {
      if (single) {
        beginResize(e, single.id, edges);
      }
    },
    [beginResize, single]
  );

  const handlePagePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button === 0 && e.target === e.currentTarget) {
        e.stopPropagation();
        onSelect(page.id, [], false);
      }
    },
    [onSelect, page.id]
  );

  const handleTitlePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      onSelect(page.id, [], false);
      beginPageMove(e);
    },
    [beginPageMove, onSelect, page.id]
  );

  return (
    <div className="absolute" style={{ left: at?.x ?? page.x, top: at?.y ?? page.y, width: page.width }}>
      <button
        type="button"
        className={clsx('absolute bottom-full left-0 cursor-grab truncate text-left', {
          'text-ui-fg': selectedIds !== undefined,
          'text-ui-fg-muted': selectedIds === undefined
        })}
        style={{ fontSize: 12 / zoom, marginBottom: 6 / zoom, maxWidth: page.width }}
        onPointerDown={handleTitlePointerDown}
      >
        {page.title}
      </button>
      <div
        className={clsx('relative bg-white shadow-sm', { 'outline outline-sky-500': selectedIds?.length === 0 })}
        style={{ width: page.width, height: page.height, outlineWidth: 2 / zoom }}
      >
        <div ref={canvasHost} className="absolute inset-0 overflow-hidden">
          <PageCanvas schema={schema} width={page.width} height={page.height} customCss={customCss} />
        </div>
        <div
          role="group"
          aria-label={`Page ${page.title}`}
          className="absolute inset-0 overflow-hidden"
          onPointerDown={handlePagePointerDown}
        >
          {page.objects.map(object => (
            <ObjectHandle
              key={object.id}
              object={object}
              box={draft?.[object.id] ?? object}
              selected={selected.includes(object.id)}
              zoom={zoom}
              onPointerDown={handleObjectPointerDown}
            />
          ))}
        </div>
        {singleBox &&
          HANDLE_SPOTS.map(spot => (
            <ResizeHandle
              key={spot.id}
              edges={spot.edges}
              x={singleBox.x + singleBox.width * spot.fx}
              y={singleBox.y + singleBox.height * spot.fy}
              zoom={zoom}
              cursor={spot.cursor}
              onPointerDown={handleResizePointerDown}
            />
          ))}
        {guides.map(guide => (
          <div
            key={`${guide.axis}:${String(guide.at)}`}
            aria-hidden
            className="pointer-events-none absolute bg-pink-500"
            style={
              guide.axis === 'x'
                ? { left: guide.at, top: guide.from, width: 1 / zoom, height: guide.to - guide.from }
                : { top: guide.at, left: guide.from, height: 1 / zoom, width: guide.to - guide.from }
            }
          />
        ))}
      </div>
    </div>
  );
};

export default memo(SketchPageView);
