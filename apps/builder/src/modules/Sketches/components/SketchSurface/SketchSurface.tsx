import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';

import CanvasGround from '@pmodules/Builder/components/CanvasGround';

import GroupSelection from './components/GroupSelection';
import LinkArrows from './components/LinkArrows';
import MomentsLayer from './components/MomentsLayer';
import NoteView from './components/NoteView';
import PeersLayer from './components/PeersLayer';
import ReferenceView from './components/ReferenceView';
import SketchPageView from './components/SketchPageView';
import SpaceBackdrop from './components/SpaceBackdrop';
import {
  groupAligned,
  groupItems,
  groupMoved,
  groupSaid,
  inGroup,
  itemsOf,
  selectionOfItem
} from '../../helpers/group';
import { isLibraryDrag, libraryDragOf } from '../../helpers/library';
import { groundOf } from '../../helpers/viewport';
import useSketchMarquee from '../../hooks/useSketchMarquee';

import type { GroupAlign, SketchItem } from '../../helpers/group';
import type { LibraryDragKind } from '../../helpers/library';
import type { PagePlace } from '../../helpers/pagePlace';
import type { SketchSelection } from '../../helpers/selection';
import type { SketchVariation } from '../../helpers/variations';
import type { Viewport } from '../../helpers/viewport';
import type { ShownMoment, SketchPeer } from '../../hooks/useSketchPresence';
import type { Sketch, SketchBox, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type {
  DragEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  Ref,
  RefObject
} from 'react';

export type SketchSurfaceProps = {
  /** Following someone: the view glides to where they look. */
  gliding?: boolean;
  ref: Ref<HTMLDivElement>;
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  viewport: Viewport;
  selection: SketchSelection;
  problems: Record<string, SketchIssue[]>;
  pictureUrls: Record<string, string>;
  customCss: string;
  showLinks: boolean;
  /** The surface's size on screen: what pages are in view. */
  size: {
    width: number;
    height: number;
  };
  /** What a search found, by page: the rest dimmed. None when nothing is searched for. */
  found?: Record<string, ReadonlySet<string>>;
  /** How many comment threads wait on each layer and object, by page. */
  comments: ReadonlyMap<string, ReadonlyMap<string, number>>;
  /** Heard before anything under the pointer: a pan from anywhere, or the tool in hand putting something down. */
  onPointerDownCapture: (e: ReactPointerEvent<HTMLElement>) => void;
  /** What the pointer shows over everything: the hand, or a cross to put something down. */
  cursor?: 'grab' | 'crosshair';
  /** The last pan moved: the click that ends it keeps the selection. */
  panned: RefObject<boolean>;
  onSelect: (selection: SketchSelection) => void;
  onSelectNodes: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
  onPlace: (pageId: string, boxes: Record<string, SketchBox>) => void;
  onPlacePage: (pageId: string, place: PagePlace) => void;
  /** An empty page filled from a page template. */
  onFillPage: (pageId: string, templateId: string) => void;
  /** A page chosen to be made a page of the space. */
  onConvert: (pageId: string) => void;
  /** What is selected deleted. */
  onDelete: () => void;
  /** Another take on the page selected — or why it cannot be. */
  onVary: (variation: SketchVariation) => string | undefined;
  /** What was dragged off a page let go on the sketch. */
  onCarryOut: (pageId: string, drawn: Record<string, SketchBox>) => void;
  /** A block or a page template dragged out of the library and let go on the sketch, on screen. */
  onDropLibrary: (kind: LibraryDragKind, id: string, clientX: number, clientY: number) => void;
  onPlay: (pageId: string) => void;
  onMoveNote: (noteId: string, x: number, y: number) => void;
  onNoteText: (noteId: string, text: string) => void;
  onMoveReference: (referenceId: string, x: number, y: number) => void;
  onDone: () => void;
  /** A picture dropped from the desktop, where on screen it landed. */
  onDropPicture: (file: File, clientX: number, clientY: number) => void;
  peers: readonly SketchPeer[];
  /** The pointer moved over the sketch, or left it: told to the others. */
  onPointerAt: (clientX: number, clientY: number) => void;
  /** The laser, words and reactions alive now. */
  moments: readonly ShownMoment[];
  /** A double click on the empty ground: a page there. */
  onNewPageAt: (clientX: number, clientY: number) => void;
  onPointerAway: () => void;
  onMoving: (pageId: string, boxes: Record<string, SketchBox>) => void;
  onChange: (operations: SketchOperation[]) => void;
};

const NO_ISSUES: SketchIssue[] = [];

const EMPTY: ReadonlySet<string> = new Set();

/** The open sketch: an endless surface on the builder's ground, its pages, notes and references laid where they sit. */
const SketchSurface = ({
  ref,
  gliding = false,
  sketch,
  pages,
  viewport,
  selection,
  problems,
  pictureUrls,
  customCss,
  showLinks,
  size,
  found,
  comments,
  onPointerDownCapture,
  cursor,
  panned,
  onSelect,
  onSelectNodes,
  onPlace,
  onPlacePage,
  onFillPage,
  onConvert,
  onDelete,
  onVary,
  onCarryOut,
  onDropLibrary,
  onPlay,
  onMoveNote,
  onNoteText,
  onMoveReference,
  onDone,
  onDropPicture,
  peers,
  onPointerAt,
  moments,
  onNewPageAt,
  onPointerAway,
  onMoving,
  onChange
}: SketchSurfaceProps) => {
  const ground = useMemo(() => groundOf(viewport), [viewport]);
  // What is in view, with half a view around it: a page beyond is its frame alone, its canvas left out.
  const view = useMemo(() => {
    const width = size.width / viewport.zoom;
    const height = size.height / viewport.zoom;

    return {
      x: -viewport.x / viewport.zoom - width / 2,
      y: -viewport.y / viewport.zoom - height / 2,
      width: width * 2,
      height: height * 2
    };
  }, [size.height, size.width, viewport]);
  const ordered = useMemo(
    () => sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [pages[id]] : [])),
    [pages, sketch.pageIds]
  );

  const items = useMemo(() => itemsOf(sketch, ordered), [ordered, sketch]);
  const group = selection?.kind === 'many' ? selection : undefined;
  const grouped = useMemo(() => (group ? groupItems(items, group) : []), [group, items]);
  // How far a drag of several selected has them, while it does.
  const [shift, setShift] = useState<{ x: number; y: number }>();
  const marquee = useSketchMarquee(items, pages, viewport, selection, onSelect);
  const shiftOf = (item: Pick<SketchItem, 'kind' | 'id'>) => (group && inGroup(group, item) ? shift : undefined);

  const handleClick = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      // A rectangle's press ends as the rectangle says; a pan's is no click.
      if (e.target === e.currentTarget && !panned.current && !marquee.pressing.current) {
        onSelect(undefined);
      }
    },
    [marquee.pressing, onSelect, panned]
  );

  const handleGroupMoved = useCallback(
    (dx: number, dy: number) => {
      const operations = groupMoved(grouped, dx, dy);
      if (operations.length > 0) {
        onChange(operations);
      }
    },
    [grouped, onChange]
  );

  const handleGroupAlign = useCallback(
    (align: GroupAlign) => {
      const operations = groupAligned(grouped, align);
      if (operations.length > 0) {
        onChange(operations);
      }
    },
    [grouped, onChange]
  );

  const handlePick = useCallback((item: SketchItem) => onSelect(selectionOfItem(item, pages)), [onSelect, pages]);

  const handleSelectNote = useCallback((noteId: string) => onSelect({ kind: 'note', noteId }), [onSelect]);

  const handleSelectReference = useCallback(
    (referenceId: string) => onSelect({ kind: 'reference', referenceId }),
    [onSelect]
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => onPointerAt(e.clientX, e.clientY),
    [onPointerAt]
  );

  const handleDoubleClick = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) {
        onNewPageAt(e.clientX, e.clientY);
      }
    },
    [onNewPageAt]
  );

  const handleDragOver = useCallback((e: DragEvent) => {
    if (e.dataTransfer.types.includes('Files') || isLibraryDrag(e.dataTransfer)) {
      e.preventDefault();
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent) => {
      const fromLibrary = libraryDragOf(e.dataTransfer);
      if (fromLibrary) {
        e.preventDefault();
        onDropLibrary(fromLibrary.kind, fromLibrary.id, e.clientX, e.clientY);

        return;
      }

      const file = [...e.dataTransfer.files].find(each => each.type.startsWith('image/'));
      if (file) {
        e.preventDefault();
        onDropPicture(file, e.clientX, e.clientY);
      }
    },
    [onDropLibrary, onDropPicture]
  );

  return (
    <CanvasGround
      ref={ref}
      // The hand: what is drawn on the sketch stops answering the pointer (`group-data-[hand=true]/sketch`) — no outline
      // on hover, nothing taken by mistake — while a page's own buttons still answer.
      data-hand={cursor === 'grab' ? 'true' : undefined}
      className={clsx('group/sketch absolute inset-0 touch-none overflow-hidden select-none', {
        'cursor-grab active:cursor-grabbing': cursor === 'grab',
        '**:cursor-crosshair!': cursor === 'crosshair'
      })}
      style={ground}
      onPointerDownCapture={onPointerDownCapture}
      onPointerDown={marquee.begin}
      onPointerUp={handleClick}
      onDoubleClick={handleDoubleClick}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onPointerMove={handlePointerMove}
      onPointerLeave={onPointerAway}
    >
      <div
        className="pointer-events-none absolute top-0 left-0 origin-top-left *:pointer-events-auto"
        style={{
          transform: `translate(${String(viewport.x)}px, ${String(viewport.y)}px) scale(${String(viewport.zoom)})`,
          // Following someone, the view glides to where they are, never jumps: an agent's cursor moves on every piece.
          ...(gliding ? { transition: 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)' } : {})
        }}
      >
        {ordered.map(
          page =>
            page.source.kind === 'space-part' && (
              <SpaceBackdrop key={`${page.id}:around`} page={page} source={page.source} customCss={customCss} />
            )
        )}
        {ordered.map(page => (
          <SketchPageView
            key={page.id}
            page={page}
            zoom={viewport.zoom}
            shift={shiftOf({ kind: 'page', id: page.id })}
            selectedIds={selection?.kind === 'page' && selection.pageId === page.id ? selection.nodeIds : undefined}
            problems={problems[page.id] ?? NO_ISSUES}
            pictureUrls={pictureUrls}
            customCss={customCss}
            found={found ? (found[page.id] ?? EMPTY) : undefined}
            comments={comments.get(page.id)}
            visible={
              size.width === 0 ||
              (page.x < view.x + view.width &&
                page.x + page.width > view.x &&
                page.y < view.y + view.height &&
                page.y + page.height > view.y)
            }
            onSelect={onSelectNodes}
            onPlace={onPlace}
            onPlacePage={onPlacePage}
            onFillPage={onFillPage}
            onConvert={onConvert}
            onDelete={onDelete}
            onVary={onVary}
            onCarryOut={onCarryOut}
            onPlay={onPlay}
            onMoving={onMoving}
            onChange={onChange}
          />
        ))}
        {sketch.notes.map(note => (
          <NoteView
            key={note.id}
            note={note}
            selected={selection?.kind === 'note' && selection.noteId === note.id}
            zoom={viewport.zoom}
            shift={shiftOf({ kind: 'note', id: note.id })}
            onSelect={handleSelectNote}
            onMove={onMoveNote}
            onText={onNoteText}
            onDone={onDone}
          />
        ))}
        {sketch.references.map(reference => (
          <ReferenceView
            key={reference.id}
            reference={reference}
            url={pictureUrls[reference.picture.id]}
            selected={selection?.kind === 'reference' && selection.referenceId === reference.id}
            zoom={viewport.zoom}
            shift={shiftOf({ kind: 'reference', id: reference.id })}
            onSelect={handleSelectReference}
            onMove={onMoveReference}
          />
        ))}
        {group && (
          <GroupSelection
            items={grouped}
            shift={shift}
            said={groupSaid(group)}
            zoom={viewport.zoom}
            onShift={setShift}
            onMoved={handleGroupMoved}
            onPick={handlePick}
            onAlign={handleGroupAlign}
            onDelete={onDelete}
          />
        )}
        {marquee.area && (
          <div
            aria-hidden
            className="pointer-events-none! absolute border border-sky-500 bg-sky-500/10"
            style={{
              left: marquee.area.x,
              top: marquee.area.y,
              width: marquee.area.width,
              height: marquee.area.height,
              borderWidth: 1 / viewport.zoom,
              zIndex: 2147483000
            }}
          />
        )}
        {showLinks && <LinkArrows pages={ordered} zoom={viewport.zoom} />}
        <PeersLayer
          peers={peers}
          pages={pages}
          notes={sketch.notes}
          references={sketch.references}
          zoom={viewport.zoom}
        />
        <MomentsLayer moments={moments} zoom={viewport.zoom} />
      </div>
    </CanvasGround>
  );
};

export default SketchSurface;
