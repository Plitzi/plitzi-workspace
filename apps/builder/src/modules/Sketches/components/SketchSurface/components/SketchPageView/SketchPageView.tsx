import clsx from 'clsx';
import { memo, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { childrenOf, placeNodes } from '@plitzi/sdk-shared/sketch';
import AppContext from '@pmodules/App/AppContext';

import { displayModeOf } from '../../../../helpers/convert';
import { distancesOf } from '../../../../helpers/distances';
import { isMovable } from '../../../../helpers/drag';
import { frameDocumentOf } from '../../../../helpers/frame';
import { HANDLE_SPOTS } from '../../../../helpers/handles';
import { pageWhileResized } from '../../../../helpers/pagePlace';
import { drawOrderOf } from '../../../../helpers/pageSchema';
import { titleBarOf } from '../../../../helpers/pageTitleBar';
import { pageFidelityMark } from '../../../../helpers/pointer';
import { TEXT_KINDS } from '../../../../helpers/quickStyle';
import { dimmedCss } from '../../../../helpers/search';
import { ensurePencil } from '../../../../helpers/wireframe';
import useAltHeld from '../../../../hooks/useAltHeld';
import useMarquee from '../../../../hooks/useMarquee';
import usePageDrag from '../../../../hooks/usePageDrag';
import usePagePlace from '../../../../hooks/usePagePlace';
import usePageSchema from '../../../../hooks/usePageSchema';
import SketchInspectContext from '../../../../SketchInspectContext';
import SelectionTools from '../../../SelectionTools';
import PageTools from '../../../SelectionTools/components/PageTools';
import BandGaps from '../BandGaps';
import DistanceLines from '../DistanceLines';
import EmptyPageStart from '../EmptyPageStart';
import InlineText from '../InlineText';
import NodeHandle from '../NodeHandle';
import PageCanvas from '../PageCanvas';
import ResizeHandle from '../ResizeHandle';

import type { PagePlace } from '../../../../helpers/pagePlace';
import type { Edges } from '../../../../helpers/snapping';
import type { SketchVariation } from '../../../../helpers/variations';
import type { SketchBox, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type SketchPageViewProps = {
  page: SketchPage;
  zoom: number;
  /** How far a drag of several selected has it, while it does. */
  shift?: { x: number; y: number };
  /** The layers and objects of this page selected; none when the page itself is, undefined when something else is. */
  selectedIds: readonly string[] | undefined;
  problems: readonly SketchIssue[];
  pictureUrls: Record<string, string>;
  customCss: string;
  /** What a search found on this page: the rest is dimmed. None when nothing is searched for. */
  found?: ReadonlySet<string>;
  /** Out of the view: drawn as its frame and title, its canvas left out until it comes into view. */
  visible: boolean;
  /** How many comment threads wait on each of its layers and objects. */
  comments?: ReadonlyMap<string, number>;
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
  onPlace: (pageId: string, boxes: Record<string, SketchBox>) => void;
  /** The page moved by its title, or resized by its handles while it is selected. */
  onPlacePage: (pageId: string, place: PagePlace) => void;
  onPlay: (pageId: string) => void;
  /** What was dragged let go off this page: each moved node's box on it as it was let go. */
  onCarryOut: (pageId: string, drawn: Record<string, SketchBox>) => void;
  /** An empty page filled from a page template. */
  onFillPage: (pageId: string, templateId: string) => void;
  /** The page chosen to be made a page of the space. */
  onConvert: (pageId: string) => void;
  /** What is selected deleted: the page, when it is. */
  onDelete: () => void;
  /** Another take on this page — or why it cannot be. */
  onVary: (variation: SketchVariation) => string | undefined;
  onMoving: (pageId: string, boxes: Record<string, SketchBox>) => void;
  /** Steps written as they are: a member carried in its column, row or grid. */
  onChange: (operations: SketchOperation[]) => void;
};

const NONE: readonly SketchIssue[] = [];

/**
 * A page of the sketch where it sits on it: its title (dragged to move the page) and Play, its layers and objects drawn
 * as the space's elements, and over them the handles that pick, move and resize them — marked where they read wrong —
 * with the guides a drag lines up with.
 */
const SketchPageView = ({
  page,
  zoom,
  shift,
  selectedIds,
  problems,
  pictureUrls,
  customCss,
  found,
  visible,
  comments,
  onSelect,
  onPlace,
  onPlacePage,
  onPlay,
  onFillPage,
  onConvert,
  onDelete,
  onVary,
  onCarryOut,
  onMoving,
  onChange
}: SketchPageViewProps) => {
  const canvasHost = useRef<HTMLDivElement>(null);
  // A hand-drawn page draws its lines through a pencil its frame has to hold: put there once it has a body.
  const handDrawn = page.fidelity === 'hand-drawn';
  useEffect(() => {
    if (!handDrawn || !visible) {
      return undefined;
    }

    let frame = 0;
    const hold = () => {
      const doc = frameDocumentOf(canvasHost.current);
      if (doc?.body) {
        ensurePencil(doc);
      } else {
        frame = requestAnimationFrame(hold);
      }
    };
    hold();

    return () => cancelAnimationFrame(frame);
  }, [handDrawn, visible, page]);
  const { displayBorderComponents } = use(AppContext);
  const { place, beginPageMove, beginPageResize } = usePagePlace(page, zoom, onPlacePage);
  // While its handles resize it, what it holds follows them live, where letting it go keeps it.
  const shown = useMemo(() => pageWhileResized(page, place), [page, place]);
  const schema = usePageSchema(shown, pictureUrls);
  const width = place?.width ?? page.width;
  const height = place?.height ?? page.height;
  const pageSelected = selectedIds?.length === 0;

  const handleCommit = useCallback((boxes: Record<string, SketchBox>) => onPlace(page.id, boxes), [onPlace, page.id]);

  const handleMoving = useCallback((boxes: Record<string, SketchBox>) => onMoving(page.id, boxes), [onMoving, page.id]);

  const handleCopied = useCallback(
    (operations: SketchOperation[], ids: string[]) => {
      if (operations.length > 0) {
        onChange(operations);
        onSelect(page.id, ids, false);
      }
    },
    [onChange, onSelect, page.id]
  );

  const handleCarryOut = useCallback(
    (drawn: Record<string, SketchBox>) => onCarryOut(page.id, drawn),
    [onCarryOut, page.id]
  );

  const { draft, guides, beginMove, beginResize } = usePageDrag(
    page,
    zoom,
    canvasHost,
    handleCommit,
    handleMoving,
    onChange,
    handleCarryOut,
    handleCopied
  );
  const selected = useMemo(() => selectedIds ?? [], [selectedIds]);
  const placed = useMemo(() => placeNodes(shown), [shown]);
  const order = useMemo(() => drawOrderOf(page), [page]);
  const open = useMemo(() => problems.filter(problem => problem.intended === undefined), [problems]);
  const problemsOf = useMemo(() => {
    const byNode = new Map<string, SketchIssue[]>();
    for (const problem of open) {
      if (problem.nodeId) {
        byNode.set(problem.nodeId, [...(byNode.get(problem.nodeId) ?? []), problem]);
      }
    }

    return byNode;
  }, [open]);
  const loose = page.source.kind === 'loose';
  const canvasCss = useMemo(
    () =>
      [
        customCss,
        found ? dimmedCss(page, found) : '',
        // The loose page is no page: nothing of it is drawn but what it holds.
        loose ? `html,body,.builder-iframe,[data-plitzi-el="${page.id}"]{background:transparent!important}` : ''
      ].join('\n'),
    [customCss, found, loose, page]
  );
  const single = selected.length === 1 && isMovable(page, selected[0]) ? selected[0] : undefined;
  // Around what is selected, as drawn: where its tools float.
  const selectionBox = useMemo(() => {
    const boxes = selected.flatMap(id => (Object.hasOwn(placed, id) ? [placed[id]] : []));
    if (boxes.length === 0) {
      return undefined;
    }

    const x = Math.min(...boxes.map(box => box.x));
    const y = Math.min(...boxes.map(box => box.y));

    return {
      x,
      y,
      width: Math.max(...boxes.map(box => box.x + box.width)) - x,
      height: Math.max(...boxes.map(box => box.y + box.height)) - y,
      rotation: 0
    };
  }, [placed, selected]);
  const singleBox = single ? (draft?.[single] ?? placed[single]) : undefined;
  // ⌥ held: how far what is selected is from what sits beside it in what holds it, or from that's edges.
  const altHeld = useAltHeld();
  const distances = useMemo(() => {
    const node = single && altHeld && draft === undefined ? page.nodes[single] : undefined;
    if (!node || !singleBox) {
      return [];
    }

    const holder = Object.hasOwn(placed, node.parentId) ? placed[node.parentId] : { x: 0, y: 0, width, height };
    const others = childrenOf(page, node.parentId).flatMap(each =>
      each.id !== node.id && !each.hidden && Object.hasOwn(placed, each.id) ? [placed[each.id]] : []
    );

    return distancesOf(singleBox, others, holder);
  }, [altHeld, draft, height, page, placed, single, singleBox, width]);

  const handleNodePointerDown = useCallback(
    (e: ReactPointerEvent, nodeId: string) => {
      // A right click on what is not selected selects it: the menu it opens is for it.
      if (e.button === 2 && !selected.includes(nodeId)) {
        e.stopPropagation();
        onSelect(page.id, [nodeId], false);

        return;
      }

      if (e.button !== 0) {
        return;
      }

      e.stopPropagation();
      if (e.shiftKey) {
        onSelect(
          page.id,
          selected.includes(nodeId) ? selected.filter(id => id !== nodeId) : [...selected, nodeId],
          true
        );

        return;
      }

      const moving = selected.includes(nodeId) ? selected : [nodeId];
      if (!selected.includes(nodeId)) {
        onSelect(page.id, moving, false);
      }

      beginMove(e, moving);
    },
    [beginMove, onSelect, page, selected]
  );

  const handleResizePointerDown = useCallback(
    (e: ReactPointerEvent, edges: Edges) => {
      if (single) {
        beginResize(e, single, edges);
      }
    },
    [beginResize, single]
  );

  // The page's own ground, between what is drawn on it, selects it and carries it — as its title does.
  const marquee = useMarquee(page, zoom, selected, onSelect);
  // Words being written in place, if any: only a heading's, a text's, a button's or a link's.
  const [editing, setEditing] = useState<string>();
  const edited = editing !== undefined && Object.hasOwn(page.nodes, editing) ? page.nodes[editing] : undefined;
  const editedWords = edited?.type === 'object' && TEXT_KINDS.has(edited.kind) ? edited : undefined;

  const handleEdit = useCallback(
    (nodeId: string) => {
      const node = Object.hasOwn(page.nodes, nodeId) ? page.nodes[nodeId] : undefined;
      if (node?.type === 'object' && TEXT_KINDS.has(node.kind)) {
        onSelect(page.id, [nodeId], false);
        setEditing(nodeId);
      }
    },
    [onSelect, page]
  );

  const handleWritten = useCallback(
    (text: string) => {
      if (editedWords && text !== (editedWords.text ?? '')) {
        onChange([{ op: 'update', pageId: page.id, id: editedWords.id, fields: { text } }]);
      }

      setEditing(undefined);
    },
    [editedWords, onChange, page.id]
  );

  const handleStopEditing = useCallback(() => setEditing(undefined), []);

  // The page's own ground, as a design tool's frame: selected, a drag there moves the page; else (or with ⇧) a
  // rectangle dragged there selects what it touches, and a click the page.
  const handlePagePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button === 2 && e.target === e.currentTarget && !pageSelected) {
        onSelect(page.id, [], false);

        return;
      }

      if (e.button !== 0 || e.target !== e.currentTarget) {
        return;
      }

      if (pageSelected && !e.shiftKey) {
        beginPageMove(e);

        return;
      }

      marquee.begin(e);
    },
    [beginPageMove, marquee, onSelect, page.id, pageSelected]
  );

  const handleTitlePointerDown = useCallback(
    (e: ReactPointerEvent) => {
      onSelect(page.id, [], false);
      beginPageMove(e);
    },
    [beginPageMove, onSelect, page.id]
  );

  const handlePlay = useCallback(() => onPlay(page.id), [onPlay, page.id]);
  // What of the title bar fits over the page as wide as it shows: Play always.
  const titleBar = titleBarOf(width * zoom);

  // What reads wrong on the page, all of it, in the inspector: what, where and how to fix each.
  const { inspect } = use(SketchInspectContext);
  const handleIssues = useCallback(() => inspect(page.id, [], 'issues'), [inspect, page.id]);

  const handleInspectNode = useCallback(
    (nodeId: string, tab: 'issues' | 'comments') => inspect(page.id, [nodeId], tab),
    [inspect, page.id]
  );

  return (
    <div
      className="absolute"
      style={{ left: (place?.x ?? page.x) + (shift?.x ?? 0), top: (place?.y ?? page.y) + (shift?.y ?? 0), width }}
    >
      {!loose && (
        <div
          className={clsx(
            'border-ui-line bg-ui-panel/90 absolute bottom-full left-0 flex origin-bottom-left items-center gap-1.5 rounded-md border py-0.5 pr-0.5 text-xs shadow-sm',
            { 'pl-2': titleBar.title, 'pl-0.5': !titleBar.title }
          )}
          // At the screen's size whatever the zoom, clear of the page's edge.
          style={{
            transform: `translateY(-${String(8 / zoom)}px) scale(${String(1 / zoom)})`,
            maxWidth: titleBar.maxWidth
          }}
        >
          {titleBar.title && (
            <button
              type="button"
              className={clsx('min-w-0 cursor-grab truncate text-left font-medium', {
                'text-ui-fg': selectedIds !== undefined,
                'text-ui-fg-muted': selectedIds === undefined
              })}
              onPointerDown={handleTitlePointerDown}
            >
              {page.title}
            </button>
          )}
          {titleBar.problems && open.length > 0 && (
            <button
              type="button"
              className="flex shrink-0 cursor-pointer items-center gap-1 text-amber-700 hover:underline dark:text-amber-400"
              title="Problems on this page, and how to fix each one"
              aria-label={`${String(open.length)} to look at`}
              onClick={handleIssues}
            >
              {!titleBar.problemsInWords && <i className="fa-solid fa-triangle-exclamation text-[10px]" aria-hidden />}
              {titleBar.problemsInWords ? `${String(open.length)} to look at` : String(open.length)}
            </button>
          )}
          <button
            type="button"
            title={`Play from "${page.title}"`}
            aria-label={`Play from ${page.title}`}
            className="text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-6 shrink-0 cursor-pointer items-center justify-center rounded"
            onClick={handlePlay}
          >
            <i className="fa-solid fa-play text-[10px]" aria-hidden />
          </button>
        </div>
      )}
      <div
        className={clsx('relative', {
          'bg-white shadow-sm': !loose,
          'outline outline-sky-500': pageSelected && !loose
        })}
        style={{ width, height, outlineWidth: 2 / zoom }}
      >
        <div ref={canvasHost} className="absolute inset-0 overflow-hidden">
          {visible && (
            <PageCanvas
              schema={schema}
              width={width}
              height={height}
              customCss={canvasCss}
              displayMode={displayModeOf(page.breakpoint)}
            />
          )}
        </div>
        <div
          {...pageFidelityMark(page.fidelity)}
          role="group"
          aria-label={`Page ${page.title}`}
          className={clsx('absolute inset-0 group-data-[hand=true]/sketch:pointer-events-none', {
            // While something is dragged its outline follows it off the page, to show where it is let go.
            'overflow-hidden': draft === undefined && !loose,
            // The loose page has no ground: the pointer passes through it to the sketch, but for what it holds.
            'pointer-events-none': loose
          })}
          onPointerDown={handlePagePointerDown}
        >
          {order.map((node, index) => (
            <NodeHandle
              key={node.id}
              node={node}
              box={draft?.[node.id] ?? placed[node.id]}
              order={index + 1}
              selected={selected.includes(node.id)}
              problems={problemsOf.get(node.id) ?? NONE}
              comments={comments?.get(node.id) ?? 0}
              zoom={zoom}
              outlines={displayBorderComponents}
              reachable={loose}
              onEdit={handleEdit}
              onInspect={handleInspectNode}
              onPointerDown={handleNodePointerDown}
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
        {!loose && order.length === 0 && page.width >= 360 && page.height >= 360 && (
          <EmptyPageStart pageId={page.id} zoom={zoom} onFill={onFillPage} />
        )}
        {pageSelected &&
          !loose &&
          HANDLE_SPOTS.map(spot => (
            <ResizeHandle
              key={spot.id}
              edges={spot.edges}
              x={width * spot.fx}
              y={height * spot.fy}
              zoom={zoom}
              cursor={spot.cursor}
              onPointerDown={beginPageResize}
            />
          ))}
        {editedWords && Object.hasOwn(placed, editedWords.id) && (
          <InlineText
            key={editedWords.id}
            object={editedWords}
            box={placed[editedWords.id]}
            canvasHost={canvasHost}
            onDone={handleWritten}
            onCancel={handleStopEditing}
          />
        )}
        {pageSelected && !loose && place === undefined && (
          <BandGaps page={page} zoom={zoom} onChange={onChange} onSelect={onSelect} />
        )}
        {pageSelected && !loose && place === undefined && (
          <PageTools
            page={page}
            zoom={zoom}
            onChange={onChange}
            onSelect={onSelect}
            onPlay={onPlay}
            onConvert={onConvert}
            onDelete={onDelete}
            onVary={onVary}
          />
        )}
        {selectionBox && draft === undefined && (
          <SelectionTools
            page={page}
            ids={selected}
            box={selectionBox}
            zoom={zoom}
            onChange={onChange}
            onSelect={onSelect}
            onEdit={handleEdit}
          />
        )}
        {marquee.area && (
          <div
            aria-hidden
            className="pointer-events-none absolute border border-sky-500 bg-sky-500/10"
            style={{
              left: marquee.area.x,
              top: marquee.area.y,
              width: marquee.area.width,
              height: marquee.area.height,
              borderWidth: 1 / zoom
            }}
          />
        )}
        <DistanceLines distances={distances} zoom={zoom} />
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
