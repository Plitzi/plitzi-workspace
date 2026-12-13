import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import useCanvasControls from '@pmodules/App/hooks/useCanvasControls';

import { commandOf, isTyping } from '../../helpers/keys';
import { STRESS_COUNT } from '../../helpers/kinds';
import { stressObjects } from '../../helpers/sample';
import { copyOfPage, newId, newObject, newPage } from '../../helpers/sketchState';
import { SKETCH_ZOOMS, boundsOf } from '../../helpers/viewport';
import useFrameMeter from '../../hooks/useFrameMeter';
import useSketch from '../../hooks/useSketch';
import useSurfaceViewport from '../../hooks/useSurfaceViewport';
import SketchInspector from '../SketchInspector';
import SketchSurface from '../SketchSurface';
import SketchToolbar from '../SketchToolbar';

import type { SketchBox, SketchObjectKind, SketchSelection } from '../../model';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

export type SketchEditorProps = {
  /** Where this browser keeps the space's sketch. */
  storageKey: string;
  /** The space's own CSS: the pages are drawn with it. */
  customCss: string;
};

/**
 * The sketch of a space, edited where the page's canvas is: the surface with its pages on the builder's dotted ground,
 * and floating over it the toolbar and the selected thing's values. Its keys are its own while it has the focus — a design tool's: arrows, ⌫, ⌘D, ⌘Z, ⌘[ and ⌘].
 */
const SketchEditor = ({ storageKey, customCss }: SketchEditorProps) => {
  const surface = useRef<HTMLDivElement>(null);
  const { sketch, change, seal, undo, redo, canUndo, canRedo, discarded } = useSketch(storageKey);
  const { viewport, zoomTo, fit, toSketch, handlePanStart, panned } = useSurfaceViewport(surface);
  const meter = useFrameMeter();
  const measure = useMemo(() => ({ start: meter.start, stop: meter.stop }), [meter.start, meter.stop]);
  const [selection, setSelection] = useState<SketchSelection>(() =>
    sketch.pages.length > 0 ? { pageId: sketch.pages[0].id, objectIds: [] } : undefined
  );
  const page = sketch.pages.find(candidate => candidate.id === selection?.pageId);
  const selectedObjects = useMemo(
    () => (page && selection ? page.objects.filter(object => selection.objectIds.includes(object.id)) : []),
    [page, selection]
  );
  const objectCount = useMemo(() => sketch.pages.reduce((count, each) => count + each.objects.length, 0), [sketch]);

  const handleFit = useCallback(() => fit(boundsOf(sketch.pages)), [fit, sketch.pages]);

  // Shown whole as it opens: the pages are wherever they were left.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens; later changes keep the view
  useEffect(handleFit, []);

  const handleSelect = useCallback((pageId: string | undefined, objectIds: readonly string[]) => {
    setSelection(pageId ? { pageId, objectIds: [...objectIds] } : undefined);
  }, []);

  const handlePlace = useCallback(
    (pageId: string, boxes: Record<string, SketchBox>) => change({ type: 'place', pageId, boxes }),
    [change]
  );

  const handleMovePage = useCallback(
    (pageId: string, x: number, y: number) => change({ type: 'movePage', pageId, x, y }),
    [change]
  );

  const centreOnPage = useCallback(() => {
    const rect = surface.current?.getBoundingClientRect();
    const middle = toSketch((rect?.left ?? 0) + (rect?.width ?? 0) / 2, (rect?.top ?? 0) + (rect?.height ?? 0) / 2);

    return page
      ? {
          x: Math.min(Math.max(middle.x - page.x, 0), page.width),
          y: Math.min(Math.max(middle.y - page.y, 0), page.height)
        }
      : { x: 0, y: 0 };
  }, [page, toSketch]);

  const handleAdd = useCallback(
    (kind: SketchObjectKind) => {
      if (!page) {
        return;
      }

      const object = newObject(kind, centreOnPage());
      change({ type: 'addObjects', pageId: page.id, objects: [object] });
      setSelection({ pageId: page.id, objectIds: [object.id] });
    },
    [centreOnPage, change, page]
  );

  const handleAddPage = useCallback(() => {
    const added = newPage(sketch, `Page ${String(sketch.pages.length + 1)}`);
    change({ type: 'addPage', page: added });
    setSelection({ pageId: added.id, objectIds: [] });
    fit(boundsOf([...sketch.pages, added]));
  }, [change, fit, sketch]);

  const handleCopyPage = useCallback(() => {
    if (!page) {
      return;
    }

    const copy = copyOfPage(sketch, page);
    change({ type: 'addPage', page: copy });
    setSelection({ pageId: copy.id, objectIds: [] });
    fit(boundsOf([...sketch.pages, copy]));
  }, [change, fit, page, sketch]);

  const handleStress = useCallback(() => {
    if (page) {
      change({ type: 'addObjects', pageId: page.id, objects: stressObjects(page, STRESS_COUNT) });
    }
  }, [change, page]);

  const handleRemove = useCallback(() => {
    if (page && selection && selection.objectIds.length > 0) {
      change({ type: 'remove', pageId: page.id, objectIds: selection.objectIds });
      setSelection({ pageId: page.id, objectIds: [] });
    }
  }, [change, page, selection]);

  const handleRemovePage = useCallback(() => {
    if (page) {
      change({ type: 'removePage', pageId: page.id });
      setSelection(undefined);
    }
  }, [change, page]);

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

  const handleKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      if (isTyping(e.target)) {
        return;
      }

      const command = commandOf(e.nativeEvent);
      if (!command) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      const ids = selection?.objectIds ?? [];
      switch (command.type) {
        case 'undo':
          undo();

          return;
        case 'redo':
          redo();

          return;
        case 'deselect':
          setSelection(page ? { pageId: page.id, objectIds: [] } : undefined);

          return;
        case 'all':
          if (page) {
            setSelection({ pageId: page.id, objectIds: page.objects.map(object => object.id) });
          }

          return;
        default:
      }

      if (!page || ids.length === 0) {
        return;
      }

      switch (command.type) {
        case 'delete':
          handleRemove();
          break;
        case 'duplicate': {
          const copies = Object.fromEntries(ids.map(id => [id, newId('copy')]));
          change({ type: 'duplicate', pageId: page.id, objectIds: ids, ids: copies });
          setSelection({ pageId: page.id, objectIds: Object.values(copies) });
          break;
        }
        case 'front':
        case 'back':
          change({ type: 'reorder', pageId: page.id, objectIds: ids, to: command.type });
          break;
        case 'nudge': {
          const boxes = Object.fromEntries(
            selectedObjects.map(object => [object.id, { x: object.x + command.dx, y: object.y + command.dy }])
          );
          change({ type: 'place', pageId: page.id, boxes }, `nudge:${ids.join(',')}`);
          break;
        }
      }
    },
    [change, handleRemove, page, redo, selectedObjects, selection, undo]
  );

  return (
    <div
      tabIndex={-1}
      aria-label="Sketch"
      className="relative flex min-h-0 grow basis-0 flex-col overflow-hidden outline-none"
      onKeyDown={handleKeyDown}
    >
      <SketchSurface
        ref={surface}
        sketch={sketch}
        viewport={viewport}
        selection={selection}
        customCss={customCss}
        onPanStart={handlePanStart}
        panned={panned}
        onSelect={handleSelect}
        onPlace={handlePlace}
        onMovePage={handleMovePage}
        measure={measure}
      />
      <SketchToolbar
        canAdd={page !== undefined}
        onAdd={handleAdd}
        onAddPage={handleAddPage}
        onCopyPage={handleCopyPage}
        onStress={handleStress}
        objectCount={objectCount}
        reading={meter.reading}
      />
      {page && (
        <SketchInspector
          page={page}
          objects={selectedObjects}
          change={change}
          onDone={seal}
          onRemove={handleRemove}
          onRemovePage={handleRemovePage}
        />
      )}
      {discarded && (
        <Notice tone="caution" className="absolute bottom-3 left-3">
          The sketch kept in this browser could not be read, and a new one was started.
        </Notice>
      )}
    </div>
  );
};

export default SketchEditor;
