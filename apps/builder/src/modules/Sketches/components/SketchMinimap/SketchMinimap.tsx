import clsx from 'clsx';
import { useCallback, useMemo, useRef, useState } from 'react';

import { pageFootprint } from '@plitzi/sdk-shared/sketch';
import { withModifier } from '@pmodules/Keyboard';

import { FIT_KEYS } from '../../helpers/keys';
import { minimapSizeOf } from '../../helpers/minimapSize';
import { followPointer } from '../../helpers/pointer';
import { boundsOf } from '../../helpers/viewport';

import type { Box } from '../../helpers/snapping';
import type { Viewport } from '../../helpers/viewport';
import type { SketchPeer } from '../../hooks/useSketchPresence';
import type { Sketch, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type SketchMinimapProps = {
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  viewport: Viewport;
  /** The surface's size on screen: what the view shows of the sketch. */
  size: { width: number; height: number };
  /** Who else is in the sketch: where each looks, and their pointer. */
  peers: readonly SketchPeer[];
  onCenter: (x: number, y: number) => void;
  onZoomBy: (factor: number) => void;
  onFit: () => void;
};

const MARGIN = 200;
/** One step of the zoom buttons. */
const STEP = 1.25;

/** What a peer sees of the sketch: from the middle and size they say, else their middle at this view's size. */
const peerView = (peer: SketchPeer, fallback: { width: number; height: number }): Box | undefined => {
  const { view } = peer;
  if (!view) {
    return undefined;
  }

  const width = view.width ?? fallback.width;
  const height = view.height ?? fallback.height;

  return { x: view.x - width / 2, y: view.y - height / 2, width, height };
};

/**
 * The whole sketch in a corner, as Pizarra's: its pages, notes and references, where this view is, and where each of the
 * others looks and points, in their colours. A click takes the view there; a drag carries it, the map held still under
 * the pointer for the whole drag. Its zoom beneath it.
 */
const SketchMinimap = ({ sketch, pages, viewport, size, peers, onCenter, onZoomBy, onFit }: SketchMinimapProps) => {
  const svg = useRef<SVGSVGElement>(null);
  const [open, setOpen] = useState(true);
  /** The map's frame while it is dragged on: recomputed, the view dragged past the edge grew it and ran away. */
  const [held, setHeld] = useState<Box>();
  const boxes = useMemo(
    () => [
      // A part's page drawn around it takes its room too: drawn behind the page, fainter.
      ...sketch.pageIds.flatMap(id =>
        Object.hasOwn(pages, id) && pages[id].source.kind === 'space-part'
          ? [{ ...pageFootprint(pages[id]), id, kind: 'around' as const }]
          : []
      ),
      ...sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [{ ...pages[id], kind: 'page' as const }] : [])),
      ...sketch.notes.map(note => ({ ...note, kind: 'note' as const })),
      ...sketch.references.map(reference => ({ ...reference, kind: 'reference' as const }))
    ],
    [pages, sketch.notes, sketch.pageIds, sketch.references]
  );
  const view = {
    x: -viewport.x / viewport.zoom,
    y: -viewport.y / viewport.zoom,
    width: size.width / viewport.zoom,
    height: size.height / viewport.zoom
  };
  const others = peers.flatMap(peer => {
    const seen = peerView(peer, view);

    return seen ? [{ peer, seen }] : [];
  });
  const all = boundsOf([...boxes, view, ...others.map(other => other.seen)]);
  const live = {
    x: all.x - MARGIN,
    y: all.y - MARGIN,
    width: all.width + MARGIN * 2,
    height: all.height + MARGIN * 2
  };
  const frame = held ?? live;
  const map = minimapSizeOf(size.width);
  const line = Math.max(frame.width / map.width, frame.height / map.height);

  const pointAt = useCallback((clientX: number, clientY: number, on: Box) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return undefined;
    }

    // The map is drawn whole and centred (`meet`): the scale is the smaller one, the rest is margin.
    const scale = Math.min(rect.width / on.width, rect.height / on.height);
    const left = rect.left + (rect.width - on.width * scale) / 2;
    const top = rect.top + (rect.height - on.height * scale) / 2;

    return { x: on.x + (clientX - left) / scale, y: on.y + (clientY - top) / scale };
  }, []);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      if (e.button !== 0) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      const on = { ...frame };
      setHeld(on);
      const go = (clientX: number, clientY: number) => {
        const point = pointAt(clientX, clientY, on);
        if (point) {
          onCenter(point.x, point.y);
        }
      };
      go(e.clientX, e.clientY);
      const handleMove = (move: PointerEvent) => go(move.clientX, move.clientY);
      const handleUp = () => {
        setHeld(undefined);
      };
      followPointer(e, handleMove, handleUp);
    },
    [frame, onCenter, pointAt]
  );

  const handleZoomIn = useCallback(() => onZoomBy(STEP), [onZoomBy]);

  const handleZoomOut = useCallback(() => onZoomBy(1 / STEP), [onZoomBy]);

  const handleToggle = useCallback(() => setOpen(current => !current), []);

  return (
    <div className="border-ui-line bg-ui-panel absolute right-3 bottom-3 z-20 flex flex-col overflow-hidden rounded-lg border shadow-md">
      {open && (
        <svg
          ref={svg}
          role="img"
          aria-label="Map of the sketch. Click or drag to move the view"
          className="border-ui-line cursor-grab touch-none border-b active:cursor-grabbing"
          width={map.width}
          height={map.height}
          viewBox={`${String(frame.x)} ${String(frame.y)} ${String(frame.width)} ${String(frame.height)}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handlePointerDown}
        >
          {boxes.map(box => (
            <rect
              key={`${box.kind}:${box.id}`}
              x={box.x}
              y={box.y}
              width={box.width}
              height={box.height}
              rx={line * 2}
              className={clsx({
                'fill-zinc-400 dark:fill-zinc-500': box.kind === 'page',
                'fill-zinc-400/30 dark:fill-zinc-500/30': box.kind === 'around',
                'fill-amber-300': box.kind === 'note',
                'fill-zinc-300 dark:fill-zinc-600': box.kind === 'reference'
              })}
            />
          ))}
          {others.map(({ peer, seen }) => (
            <g key={peer.instanceId} style={{ color: peer.color }}>
              <rect
                x={seen.x}
                y={seen.y}
                width={seen.width}
                height={seen.height}
                fill="none"
                stroke="currentColor"
                strokeWidth={line * 1.5}
                strokeDasharray={`${String(line * 4)} ${String(line * 3)}`}
              >
                <title>{`${peer.name || 'Someone'} is looking here`}</title>
              </rect>
              {peer.pointer && <circle cx={peer.pointer.x} cy={peer.pointer.y} r={line * 3.5} fill="currentColor" />}
            </g>
          ))}
          <rect
            x={view.x}
            y={view.y}
            width={view.width}
            height={view.height}
            rx={line * 2}
            className="fill-primary-500/10 stroke-primary-500"
            strokeWidth={line * 1.5}
          />
        </svg>
      )}
      <div className="flex items-center gap-0.5 px-1 py-0.5">
        <button
          type="button"
          className="text-ui-fg-muted hover:bg-ui-hover flex size-6 cursor-pointer items-center justify-center rounded"
          title={`Zoom out (${withModifier('−')})`}
          aria-label="Zoom out"
          onClick={handleZoomOut}
        >
          <i className="fa-solid fa-minus text-xs" aria-hidden />
        </button>
        <span className="text-ui-fg-muted w-10 text-center text-xs tabular-nums">{`${String(Math.round(viewport.zoom * 100))}%`}</span>
        <button
          type="button"
          className="text-ui-fg-muted hover:bg-ui-hover flex size-6 cursor-pointer items-center justify-center rounded"
          title={`Zoom in (${withModifier('+')})`}
          aria-label="Zoom in"
          onClick={handleZoomIn}
        >
          <i className="fa-solid fa-plus text-xs" aria-hidden />
        </button>
        <button
          type="button"
          className="text-ui-fg-muted hover:bg-ui-hover flex size-6 cursor-pointer items-center justify-center rounded"
          title={`Show everything (${FIT_KEYS})`}
          aria-label="Show everything"
          onClick={onFit}
        >
          <i className="fa-solid fa-expand text-xs" aria-hidden />
        </button>
        <button
          type="button"
          className="text-ui-fg-muted hover:bg-ui-hover ml-auto flex size-6 cursor-pointer items-center justify-center rounded"
          title={open ? 'Hide the map' : 'Show the map'}
          aria-label={open ? 'Hide the map' : 'Show the map'}
          aria-pressed={open}
          onClick={handleToggle}
        >
          <i className={open ? 'fa-regular fa-map' : 'fa-solid fa-map'} aria-hidden />
        </button>
      </div>
    </div>
  );
};

export default SketchMinimap;
