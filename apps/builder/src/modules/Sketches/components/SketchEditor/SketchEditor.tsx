import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { sketchTidy } from '@plitzi/sdk-authoring';
import { isSketchObjectKind, pageFootprint } from '@plitzi/sdk-shared/sketch';
import Notice from '@pmodules/App/components/Notice';
import useCanvasControls from '@pmodules/App/hooks/useCanvasControls';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';

import { duplicatePage, group } from '../../helpers/commands';
import { waitingOn } from '../../helpers/comments';
import { NEW_PAGES_KEY, fidelityOf } from '../../helpers/fidelity';
import { isLoose } from '../../helpers/landing';
import { searchSketch } from '../../helpers/search';
import { nodeIdsOf, pageIdOf } from '../../helpers/selection';
import { SKETCH_ZOOMS, boundsOf } from '../../helpers/viewport';
import useDeleteSelected from '../../hooks/useDeleteSelected';
import usePageVary from '../../hooks/usePageVary';
import usePaletteEntry from '../../hooks/usePaletteEntry';
import usePictureUrls from '../../hooks/usePictureUrls';
import useSketchAgentReplay from '../../hooks/useSketchAgentReplay';
import useSketchCommands from '../../hooks/useSketchCommands';
import useSketchDocument from '../../hooks/useSketchDocument';
import useSketchInspect from '../../hooks/useSketchInspect';
import useSketchKeys from '../../hooks/useSketchKeys';
import useSketchLibrary from '../../hooks/useSketchLibrary';
import useSketchMoments from '../../hooks/useSketchMoments';
import useSketchMoves from '../../hooks/useSketchMoves';
import useSketchPictures from '../../hooks/useSketchPictures';
import useSketchPresence from '../../hooks/useSketchPresence';
import useSketchSpace from '../../hooks/useSketchSpace';
import useSketchTools from '../../hooks/useSketchTools';
import useSurfaceViewport from '../../hooks/useSurfaceViewport';
import SketchInspectContext from '../../SketchInspectContext';
import SketchContextMenu from '../SketchContextMenu';
import SketchConvert from '../SketchConvert';
import SketchInspector from '../SketchInspector';
import SketchLayers from '../SketchLayers';
import SketchLibrary from '../SketchLibrary';
import SketchMinimap from '../SketchMinimap';
import SketchPalette from '../SketchPalette';
import SketchPlayer from '../SketchPlayer';
import SketchRail from '../SketchRail';
import SketchSurface from '../SketchSurface';
import SketchToolbar from '../SketchToolbar';
import SketchTray from '../SketchTray';

import type { LibraryDragKind } from '../../helpers/library';
import type { SketchSelection } from '../../helpers/selection';
import type { SketchTool } from '../../helpers/tools';
import type { SketchClipboard } from '../../hooks/useSketchCommands';
import type { SketchRemoteChange } from '../../hooks/useSketchDocument';
import type { SketchPickerProps } from '../SketchToolbar/components/SketchPicker';
import type { SketchBlock, SketchBox, SketchUsageRead } from '@plitzi/sdk-shared/sketch';
import type { ClipboardEvent as ReactClipboardEvent, FormEvent } from 'react';

/** A sketch not read yet: no pages, the same list each render. */
const NO_PAGES: readonly string[] = [];

/** A sketch that keeps no blocks: one empty list, the same each render. */
const NO_BLOCKS: readonly SketchBlock[] = [];

export type SketchEditorProps = {
  sketchId: string;
  /** The space's own CSS: the pages are drawn with it. */
  customCss: string;
  usage?: SketchUsageRead;
  picker: Omit<SketchPickerProps, 'openId'>;
  /** What was copied, kept across the space's sketches. */
  clipboard: SketchClipboard;
};

/**
 * A sketch of the space, edited where the page's canvas is: its surface on the builder's dotted ground, and floating
 * over it the toolbar, the layers, the selected thing's values and the minimap. The header's zoom and undo work on it.
 */
const SketchEditor = ({ sketchId, customCss, usage, picker, clipboard }: SketchEditorProps) => {
  const root = useRef<HTMLDivElement>(null);
  const { viewerId, people, threads } = use(CommentsContext);
  const me = useMemo(
    () => ({ userId: viewerId, name: people.find(person => person.userId === viewerId)?.name ?? '' }),
    [people, viewerId]
  );
  const playRemote = useRef<(change: SketchRemoteChange) => void>(() => undefined);

  const handleRemote = useCallback((change: SketchRemoteChange) => playRemote.current(change), []);

  const document = useSketchDocument(sketchId, me, handleRemote);
  const presence = useSketchPresence(sketchId);
  // Whom this person follows: the builder's one choice (a header avatar, an agent joining, a peer's chip here).
  const { following, follow, unfollow } = use(CollaboratorPlacesContext);
  /** The page being made a page of the space, its choices drawn over the sketch. */
  const [converting, setConverting] = useState<string>();
  const { sketch, pages, problems, change, seal, undo, redo, canUndo, canRedo, refusal } = document;
  const space = useSketchSpace();
  const [tool, setTool] = useState<SketchTool>('hand');

  // The person moved the view themselves: following stops, or it would pull the view back.
  const handleLook = useCallback(() => {
    if (following !== undefined) {
      unfollow();
    }
  }, [following, unfollow]);

  const {
    surface,
    attach,
    viewport,
    zoomTo,
    zoomBy,
    fit,
    centerOn,
    size,
    toSketch,
    handlePanCapture,
    grabbing,
    panned
  } = useSurfaceViewport(tool === 'hand', handleLook);
  const [selection, setSelection] = useState<SketchSelection>();
  const inspector = useSketchInspect(setSelection);
  /** Whether the layers show: open while a page is in hand, unless the person said otherwise (`true`, `false`). */
  const [layersSaid, setLayersSaid] = useState<boolean>();
  const [showLinks, setShowLinks] = useState(false);
  const [playing, setPlaying] = useState<string>();
  const [query, setQuery] = useState('');
  const [foundAt, setFoundAt] = useState(0);
  const pictureIds = useMemo(
    () => new Set([...document.pictures, ...(sketch?.references.map(reference => reference.picture.id) ?? [])]),
    [document.pictures, sketch?.references]
  );
  const pictureUrls = usePictureUrls(sketchId, pictureIds);
  const pictures = useSketchPictures(sketchId, document);
  const pageId = pageIdOf(selection);
  const page = pageId && Object.hasOwn(pages, pageId) ? pages[pageId] : undefined;
  const selectedIds = nodeIdsOf(selection);
  const ordered = useMemo(
    () => (sketch?.pageIds ?? []).flatMap(id => (Object.hasOwn(pages, id) ? [pages[id]] : [])),
    [pages, sketch?.pageIds]
  );
  // The pages proper: the loose page holds what is put down outside them, and is none.
  const proper = useMemo(() => ordered.filter(each => !isLoose(each)), [ordered]);
  const pageProper = page && !isLoose(page) ? page : undefined;
  const properIds = useMemo(() => proper.map(each => each.id), [proper]);
  const hits = useMemo(() => searchSketch(ordered, query), [ordered, query]);
  const found = useMemo(() => {
    if (query.trim() === '') {
      return undefined;
    }

    const byPage: Record<string, Set<string>> = {};
    for (const hit of hits) {
      (byPage[hit.pageId] ??= new Set()).add(hit.nodeId);
    }

    return byPage;
  }, [hits, query]);
  const comments = useMemo(() => waitingOn(threads, sketchId), [sketchId, threads]);
  const fitted = useRef(false);

  // Everything on the sketch, a part's page drawn around it included.
  const handleFit = useCallback(
    () => fit(boundsOf([...ordered.map(pageFootprint), ...(sketch?.notes ?? []), ...(sketch?.references ?? [])])),
    [fit, ordered, sketch?.notes, sketch?.references]
  );

  // An agent's write played as it arrives, as the builder's canvas plays one: what is drawn while it plays.
  const replay = useSketchAgentReplay({ sketchId, pages, pageOrder: sketch?.pageIds ?? NO_PAGES, zoom: viewport.zoom });
  const { play: playAgentWrite } = replay;
  useEffect(() => {
    playRemote.current = playAgentWrite;
  }, [playAgentWrite]);
  const drawnPages = useMemo(() => (replay.shown ? { ...pages, ...replay.shown } : pages), [pages, replay.shown]);

  // What this person looks at and has selected, told to the others as it changes.
  useEffect(() => {
    const middle = {
      x: (size.width / 2 - viewport.x) / viewport.zoom,
      y: (size.height / 2 - viewport.y) / viewport.zoom
    };
    presence.view({
      ...middle,
      zoom: viewport.zoom,
      width: Math.round(size.width / viewport.zoom),
      height: Math.round(size.height / viewport.zoom),
      ...(pageId ? { pageId } : {}),
      nodeIds: selectedIds,
      ...(selection?.kind === 'many'
        ? { pageIds: selection.pageIds, noteIds: selection.noteIds, referenceIds: selection.referenceIds }
        : {}),
      ...(selection?.kind === 'note' ? { noteIds: [selection.noteId] } : {}),
      ...(selection?.kind === 'reference' ? { referenceIds: [selection.referenceId] } : {})
    });
  }, [pageId, presence, selection, selectedIds, size.height, size.width, viewport]);

  // Following someone: the view goes where theirs is, until this person moves it themselves.
  const followed = presence.peers.find(peer => peer.instanceId === following);
  useEffect(() => {
    if (followed?.view) {
      zoomTo(followed.view.zoom);
      centerOn(followed.view.x, followed.view.y);
    }
  }, [centerOn, followed?.view, zoomTo]);

  // Shown whole as it opens: the pages are wherever they were left.
  useEffect(() => {
    if (!fitted.current && ordered.length > 0) {
      fitted.current = true;
      handleFit();
    }
  }, [handleFit, ordered.length]);

  // The header's zoom and undo work on the sketch while it is open: the builder's one set of them.
  const controls = useMemo(
    () => ({
      zoom: viewport.zoom,
      setZoom: zoomTo,
      zoomLevels: SKETCH_ZOOMS,
      fit: handleFit,
      canUndo,
      canRedo,
      undo,
      redo
    }),
    [canRedo, canUndo, handleFit, redo, undo, viewport.zoom, zoomTo]
  );
  useCanvasControls(controls);

  const handleSelectNodes = useCallback((selectedPageId: string, nodeIds: readonly string[]) => {
    setSelection({ kind: 'page', pageId: selectedPageId, nodeIds: [...nodeIds] });
  }, []);

  const { handlePlace, handleCarryOut, handlePlacePage, handleMoveNote, handleNoteText, handleMoveReference } =
    useSketchMoves({ pages, ordered, change, setSelection });

  /** The middle of what is in view, on the sketch. */
  const middle = useCallback(() => {
    const rect = surface.current?.getBoundingClientRect();

    return toSketch((rect?.left ?? 0) + (rect?.width ?? 0) / 2, (rect?.top ?? 0) + (rect?.height ?? 0) / 2);
  }, [surface, toSketch]);

  // How the pages this person makes are drawn — a design, or a draft to start from: theirs, kept across sketches.
  const [newPagesKept, setNewPagesAs] = useStorage<string>(NEW_PAGES_KEY, 'design');
  const newPagesAs = fidelityOf(newPagesKept);
  const library = useSketchLibrary({
    newPagesAs,
    sketch,
    pages,
    ordered: proper,
    page: pageProper,
    space,
    change,
    setSelection,
    centerOn,
    middle
  });

  const moments = useSketchMoments({ presence, toSketch, middle });

  const handleSayOpen = useCallback(() => moments.setSaying(true), [moments]);

  const handleDuplicatePage = useCallback(() => {
    if (!page) {
      return;
    }

    const copy = duplicatePage(page);
    if (change(copy.operations).length === 0) {
      setSelection({ kind: 'page', pageId: copy.id, nodeIds: [] });
    }
  }, [change, page]);

  const handleGroup = useCallback(() => {
    if (page) {
      const grouped = group(page, selectedIds);
      if (grouped.operations.length > 0 && change(grouped.operations).length === 0 && grouped.id) {
        setSelection({ kind: 'page', pageId: page.id, nodeIds: [grouped.id] });
      }
    }
  }, [change, page, selectedIds]);

  const deleteSelected = useDeleteSelected({
    sketchId,
    me,
    threads,
    change,
    page,
    selection,
    selectedIds,
    setSelection
  });

  const handleDelete = useCallback(() => void deleteSelected(), [deleteSelected]);

  const handleToggleLinks = useCallback(() => setShowLinks(shown => !shown), []);

  const layersOpen = layersSaid ?? page !== undefined;

  const handleToggleLayers = useCallback(() => setLayersSaid(!layersOpen), [layersOpen]);

  const handleCloseLayers = useCallback(() => setLayersSaid(false), []);

  const handleVary = usePageVary({ page, sketch, pages, ordered, space, change, setSelection });

  const handleTidy = useCallback(() => {
    const moves = sketch ? sketchTidy({ sketch, pages }) : [];
    if (moves.length > 0) {
      change(moves);
    }
  }, [change, pages, sketch]);

  const handlePlay = useCallback((startPageId: string) => setPlaying(startPageId), []);

  const agent = useMemo(
    () =>
      sketch
        ? {
            sketch: { id: sketch.id, title: sketch.title },
            page: page ? { id: page.id, title: page.title } : undefined
          }
        : undefined,
    [page, sketch]
  );

  const menu = useMemo(
    () => (sketch ? { sketch, pages, usage, change, onPlay: handlePlay } : undefined),
    [change, handlePlay, pages, sketch, usage]
  );

  const handleStopPlaying = useCallback(
    (reached: string) => {
      setPlaying(undefined);
      if (Object.hasOwn(pages, reached)) {
        const each = pages[reached];
        centerOn(each.x + each.width / 2, each.y + each.height / 2);
        setSelection({ kind: 'page', pageId: reached, nodeIds: [] });
      }
    },
    [centerOn, pages]
  );

  const handleMoving = useCallback(
    (movingPageId: string, boxes: Record<string, SketchBox>) => presence.moving(movingPageId, boxes),
    [presence]
  );

  const handleDropPicture = useCallback(
    (file: File, clientX: number, clientY: number) => void pictures.place(file, toSketch(clientX, clientY)),
    [pictures, toSketch]
  );

  const handlePaste = useCallback(
    (e: ReactClipboardEvent) => {
      const file = [...e.clipboardData.files].find(each => each.type.startsWith('image/'));
      if (file) {
        e.preventDefault();
        void pictures.place(file, middle());
      }
    },
    [middle, pictures]
  );

  const handleQuery = useCallback((next: string) => {
    setQuery(next);
    setFoundAt(0);
  }, []);

  const handleNextFound = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const hit = hits.at(foundAt % Math.max(1, hits.length));
      if (!hit || !Object.hasOwn(pages, hit.pageId)) {
        return;
      }

      const target = pages[hit.pageId];
      const box = Object.hasOwn(target.nodes, hit.nodeId) ? target.nodes[hit.nodeId].box : undefined;
      centerOn(
        target.x + (box ? box.x + box.width / 2 : target.width / 2),
        target.y + (box ? box.y + box.height / 2 : 0)
      );
      setSelection({ kind: 'page', pageId: hit.pageId, nodeIds: [hit.nodeId] });
      setFoundAt(at => at + 1);
    },
    [centerOn, foundAt, hits, pages]
  );

  const handleStopConverting = useCallback(() => setConverting(undefined), []);

  const handleDeleteUnreadable = useCallback(() => void document.deleteUnreadable(), [document]);

  const commands = useSketchCommands(document, selection, setSelection, handleDelete, clipboard);
  useSketchKeys(commands, root);

  const handlePaletteEntry = usePaletteEntry({
    pages,
    setTool,
    setSelection,
    centerOn,
    pick: library.pick,
    fit: handleFit
  });

  const handleZoomBy = useCallback((factor: number) => zoomBy(factor), [zoomBy]);

  const handleRename = useCallback(
    (title: string) => change([{ op: 'updateSketch', title }], { mergeKey: `${sketchId}:title` }),
    [change, sketchId]
  );

  // The open sketch as it is now: the list is read again only when the server says, and this writer is not told.
  const pickerSketches = useMemo(
    () => picker.sketches.map(each => (each.id === sketchId && sketch ? { ...each, title: sketch.title } : each)),
    [picker.sketches, sketch, sketchId]
  );

  const { putAt, handlePointerDownCapture, cursor, hint } = useSketchTools({
    tool,
    setTool,
    root,
    pages: proper,
    pageCount: sketch?.pageIds.length ?? 0,
    newPagesAs,
    componentId: Object.keys(space.components).at(0),
    change,
    setSelection,
    toSketch,
    zoomBy: handleZoomBy,
    zoomTo,
    fit: handleFit,
    grabbing,
    handlePanCapture,
    onLook: handleLook,
    onLibrary: library.toggle,
    onLaser: moments.toggleLaser,
    onSay: handleSayOpen
  });

  // Off the library or the tray, let go on the sketch: a block, a page, a kept block — or a note or an object, put
  // down as its tool would put it.
  const handleDropLibrary = useCallback(
    (kind: LibraryDragKind, id: string, clientX: number, clientY: number) => {
      const at = toSketch(clientX, clientY);
      if (kind === 'note') {
        putAt('note', at);
      } else if (kind === 'object' && isSketchObjectKind(id)) {
        putAt(id, at);
      } else {
        library.drop(kind, id, at);
      }
    },
    [library, putAt, toSketch]
  );

  const handleNewPageAt = useCallback(
    (clientX: number, clientY: number) => library.drop('template', 'blank', toSketch(clientX, clientY)),
    [library, toSketch]
  );

  const handleTrayPick = useCallback((what: SketchTool) => setTool(what), []);

  return (
    <SketchInspectContext value={inspector.value}>
      <div
        ref={root}
        tabIndex={-1}
        aria-label="Sketch"
        className="relative flex min-h-0 grow basis-0 flex-col overflow-hidden outline-none"
        onPaste={handlePaste}
      >
        <SketchContextMenu commands={commands} area={root} />
        <SketchPalette commands={commands} pages={ordered} root={root} onEntry={handlePaletteEntry} />
        {sketch && (
          <SketchSurface
            ref={attach}
            gliding={following !== undefined}
            sketch={sketch}
            pages={drawnPages}
            viewport={viewport}
            selection={selection}
            problems={problems}
            pictureUrls={pictureUrls}
            customCss={customCss}
            showLinks={showLinks}
            size={size}
            found={found}
            comments={comments}
            onPointerDownCapture={handlePointerDownCapture}
            cursor={moments.laser ? 'crosshair' : cursor}
            panned={panned}
            onSelect={setSelection}
            onSelectNodes={handleSelectNodes}
            onPlace={handlePlace}
            onPlacePage={handlePlacePage}
            onFillPage={library.fill}
            onConvert={setConverting}
            onDelete={handleDelete}
            onVary={handleVary}
            onCarryOut={handleCarryOut}
            onDropLibrary={handleDropLibrary}
            onPlay={handlePlay}
            onMoveNote={handleMoveNote}
            onNoteText={handleNoteText}
            onMoveReference={handleMoveReference}
            onDone={seal}
            onDropPicture={handleDropPicture}
            peers={presence.peers}
            onPointerAt={moments.pointerAt}
            moments={presence.moments}
            onNewPageAt={handleNewPageAt}
            onPointerAway={presence.leave}
            onMoving={handleMoving}
            onChange={change}
          />
        )}
        <SketchRail
          tool={tool}
          onTool={setTool}
          canGroup={selectedIds.length > 0}
          onGroup={handleGroup}
          showLinks={showLinks}
          onToggleLinks={handleToggleLinks}
          layersOpen={layersOpen}
          libraryOpen={library.open}
          onToggleLibrary={library.toggle}
          onToggleLayers={handleToggleLayers}
        />
        {/* Over the sketch: the toolbar along its top, its whole width, and under it whichever panel is open on the
          left and the inspector on the right — each under the toolbar however tall it is. Only they take the
          pointer: the sketch between them is the sketch's. */}
        <div className="pointer-events-none absolute top-3 right-3 bottom-6 left-16 flex flex-col gap-2">
          <div className="@container">
            <SketchToolbar
              {...picker}
              sketches={pickerSketches}
              onRename={handleRename}
              openId={sketchId}
              canDuplicate={pageProper !== undefined}
              onDuplicatePage={handleDuplicatePage}
              onTidy={handleTidy}
              query={query}
              onQuery={handleQuery}
              found={hits.length}
              onNextFound={handleNextFound}
              peers={presence.peers}
              following={following}
              onFollow={follow}
              menu={menu}
              agent={agent}
            />
          </div>
          <div className="flex min-h-0 grow items-start gap-2">
            <div className="pointer-events-auto flex max-h-full min-h-0 flex-col">
              {library.open && (
                <SketchLibrary
                  space={space}
                  kept={sketch?.blocks ?? NO_BLOCKS}
                  onPick={library.pick}
                  onPaste={library.paste}
                  onDeleteKept={library.deleteKept}
                  onClose={library.close}
                  newPagesAs={newPagesAs}
                  onNewPagesAs={setNewPagesAs}
                />
              )}
              {layersOpen && !library.open && (
                <SketchLayers
                  page={page}
                  selectedIds={selectedIds}
                  onSelect={handleSelectNodes}
                  change={change}
                  onClose={handleCloseLayers}
                />
              )}
            </div>
            {/* Clear of the minimap, below it on the right. */}
            <div className="pointer-events-auto ml-auto flex max-h-[calc(100%-176px)] min-h-0 flex-col">
              {sketch && (
                <SketchInspector
                  sketch={sketch}
                  pages={pages}
                  selection={selection}
                  problems={problems}
                  space={space}
                  change={change}
                  onDone={seal}
                  onDelete={handleDelete}
                  onGroup={handleGroup}
                  onConvert={setConverting}
                  onVary={handleVary}
                  tab={inspector.tab}
                  onTab={inspector.setTab}
                  composing={inspector.composing}
                />
              )}
            </div>
          </div>
        </div>
        {sketch && (
          <SketchMinimap
            sketch={sketch}
            pages={pages}
            viewport={viewport}
            size={size}
            peers={presence.peers}
            onCenter={centerOn}
            onZoomBy={handleZoomBy}
            onFit={handleFit}
          />
        )}
        <SketchTray
          onPick={handleTrayPick}
          laser={moments.laser}
          onLaser={moments.toggleLaser}
          saying={moments.saying}
          onSaying={moments.setSaying}
          onSay={moments.say}
          onReact={moments.react}
        />
        {hint && (
          <Notice tone="info" className="absolute top-1/2 left-16 z-20 -translate-y-1/2">
            {hint}
          </Notice>
        )}
        {(refusal ?? pictures.refusal) && (
          <Notice tone="caution" className="absolute bottom-3 left-3 z-10 max-w-md">
            {refusal ?? pictures.refusal}
          </Notice>
        )}
        {document.unreadable.length > 0 && (
          <Notice tone="caution" className="absolute top-14 left-3 z-10 max-w-md">
            <span>
              {`${document.unreadable.length === 1 ? 'A page' : `${String(document.unreadable.length)} pages`} of this sketch could not be read — kept in a shape this version does not know. Nothing else is saved to the sketch until ${document.unreadable.length === 1 ? 'it is' : 'they are'} deleted. `}
              <button type="button" className="cursor-pointer underline" onClick={handleDeleteUnreadable}>
                Delete {document.unreadable.length === 1 ? 'it' : 'them'}
              </button>
            </span>
          </Notice>
        )}
        {document.status === 'missing' && (
          <Notice tone="caution" className="absolute bottom-3 left-3 z-10">
            This sketch is no longer there: someone deleted it.
          </Notice>
        )}
        {document.status === 'failed' && (
          <Notice tone="danger" className="absolute bottom-3 left-3 z-10">
            The sketch could not be read.
          </Notice>
        )}
        <p className="sr-only" aria-live="polite">
          {document.said}
        </p>
        {sketch && converting && Object.hasOwn(pages, converting) && (
          <SketchConvert
            sketchId={sketchId}
            page={pages[converting]}
            pages={pages}
            flows={sketch.flows}
            document={document}
            onClose={handleStopConverting}
          />
        )}
        {playing && (
          <SketchPlayer
            pages={pages}
            order={properIds}
            startPageId={playing}
            pictureUrls={pictureUrls}
            customCss={customCss}
            onClose={handleStopPlaying}
          />
        )}
      </div>
    </SketchInspectContext>
  );
};

export default SketchEditor;
