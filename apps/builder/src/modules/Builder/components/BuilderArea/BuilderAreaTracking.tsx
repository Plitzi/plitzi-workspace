import { get } from '@plitzi/plitzi-ui/helpers';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import clsx from 'clsx';
import { use, useRef, useCallback, useEffect, useImperativeHandle } from 'react';

import { FlatMap } from '@plitzi/sdk-schema';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { elementOf, nodeOf } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import useCollaboratorCursor from '@pmodules/Collaboration/hooks/useCollaboratorCursor';
import { isDuplicateShortcut, isHelpShortcut, isPanelsShortcut, ShortcutsContext } from '@pmodules/Shortcuts';
import UndoableContext from '@pmodules/Undoable/UndoableContext';

import { sharedZoom } from '../../helpers/canvasView';
import { endEditing, isEditingText, keepWordsOnEscape, selectWhenEdited } from '../../helpers/editingText';
import useDuplicate from '../../hooks/useDuplicate';
import usePaste from '../../hooks/usePaste';
import BuilderSearchContext from '../BuilderSearch/BuilderSearchContext';
import { isSearchShortcut } from '../BuilderSearch/helpers';

import type { MouseEvent, ReactNode, RefObject } from 'react';

export type BuilderAreaTrackingProps = {
  ref?: RefObject<HTMLDivElement | null>;
  children?: ReactNode;
  className?: string;
  iframeDOM?: HTMLIFrameElement | null;
  isActive?: boolean;
  previewMode?: boolean;
};

const BuilderAreaTracking = ({
  ref,
  children,
  className,
  iframeDOM,
  isActive = false,
  previewMode = false,
  ...otherProps
}: BuilderAreaTrackingProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(ref, () => containerRef.current, []);
  const {
    multiPagesMode,
    builderHandler,
    builderElementPermissions,
    baseContext: { baseElementId },
    baseElementIdOriginal,
    builderSetBaseContext
  } = use(BuilderContext);
  const [[elementHovered, setHovered, elementSelected, setSelected]] = useBuilderStore([
    'elementHovered',
    'setHovered',
    'elementSelected',
    'setSelected'
  ]);
  const [getSchema, getStyle] = useBuilderStoreGetter(['schema', 'style']);
  const { displayBorderComponents, zoom } = use(AppContext);
  const { addToast } = useToast();
  const { canRedo, canUndo, undoableRedo, undoableUndo } = use(UndoableContext);
  const paste = usePaste();
  const { duplicate } = useDuplicate();
  const { openSearch } = use(BuilderSearchContext);
  const { openHelp, togglePanels } = use(ShortcutsContext);

  const handleMouseLeave = useCallback(() => {
    if (elementHovered) {
      setHovered(undefined);
    }
  }, [elementHovered, setHovered]);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (previewMode) {
        return;
      }

      const closest = elementOf(e.target)?.closest('.builder__overlay');
      if (closest) {
        return;
      }

      const target = elementOf(e.target)?.closest<HTMLElement>('.plitzi-component');
      if (!target) {
        return;
      }

      const { id } = target.dataset;
      if ((!id && !elementHovered) || id === elementHovered) {
        return;
      }

      setHovered(id);
    },
    [elementHovered, previewMode, setHovered]
  );

  const handleClickElements = useCallback(
    (e: MouseEvent) => {
      if (previewMode) {
        return;
      }

      const closest = elementOf(e.target)?.closest<HTMLElement>('.plitzi-component');
      if (!closest) {
        return;
      }

      const id = get(closest, 'dataset.id');
      const rootId = get(closest, 'dataset.rootId');
      if ((!id && !elementSelected) || id === elementSelected || rootId !== baseElementId) {
        return;
      }

      setSelected(id, iframeDOM);
    },
    [baseElementId, elementSelected, iframeDOM, previewMode, setSelected]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (isEditingText(e.target)) {
        return;
      }

      if (isDuplicateShortcut(e)) {
        // The browser would bookmark the builder.
        if (duplicate(elementSelected)) {
          e.preventDefault();
        }

        return;
      }

      switch (e.key) {
        case 'Delete':
        case 'Backspace': {
          if (
            !elementSelected ||
            elementSelected === baseElementId ||
            !getSchema(`flat.${elementSelected}`, undefined) ||
            // A part its type keeps — a dropdown's panel — has no bin on the canvas either.
            builderElementPermissions(getSchema(`flat.${elementSelected}`)).canDelete === false
          ) {
            break;
          }

          // Where the element is what is being looked at: the canvas, its breadcrumb, its row in Layers. In a list of
          // pages or of styles, the key would take away something out of sight.
          if (
            iframeDOM?.contentWindow?.document.body.contains(nodeOf(e.target)) ||
            elementOf(e.target)?.closest('.builder__breadcrumb, [role="tree"]')
          ) {
            builderHandler('schemaRemoveElement', elementSelected);
          }

          break;
        }

        case 'Escape': {
          if (elementSelected) {
            setSelected(undefined);
          } else if (!elementSelected && baseElementId !== baseElementIdOriginal) {
            builderSetBaseContext(baseElementIdOriginal);
          }

          break;
        }

        case '?':
        case '\\': {
          // The workspace's own shortcuts, pressed with the canvas focused: forwarded, as the search's is below.
          if (!iframeDOM?.contentWindow?.document.body.contains(nodeOf(e.target))) {
            break;
          }

          if (isPanelsShortcut(e)) {
            e.preventDefault();
            togglePanels();
          } else if (isHelpShortcut(e)) {
            e.preventDefault();
            openHelp();
          }

          break;
        }

        case 'P':
        case 'p': {
          // A key pressed inside the canvas stays in its iframe and never reaches the document the search listens on.
          if (isSearchShortcut(e) && iframeDOM?.contentWindow?.document.body.contains(nodeOf(e.target))) {
            e.preventDefault();
            openSearch();
          }

          break;
        }

        case 'Y':
        case 'y':
        case 'Z':
        case 'z': {
          // Wherever the focus is, as the header's two buttons are — less a dialog, whose keys are its own.
          if (!(e.ctrlKey || e.metaKey) || elementOf(e.target)?.closest('[role="dialog"]')) {
            break;
          }

          e.preventDefault();
          const isRedo = e.shiftKey || e.key.toLowerCase() === 'y';
          if (isRedo ? !canRedo : !canUndo) {
            break;
          }

          if (elementSelected) {
            setSelected(undefined);
          }

          if (isRedo) {
            undoableRedo();
          } else {
            undoableUndo();
          }

          break;
        }

        default:
          break;
      }
    },
    [
      elementSelected,
      duplicate,
      baseElementId,
      getSchema,
      iframeDOM?.contentWindow?.document.body,
      builderHandler,
      builderElementPermissions,
      baseElementIdOriginal,
      setSelected,
      builderSetBaseContext,
      openSearch,
      openHelp,
      togglePanels,
      canRedo,
      undoableRedo,
      canUndo,
      undoableUndo
    ]
  );

  const handleCopy = useCallback(
    (e: ClipboardEvent) => {
      if (!elementSelected || isEditingText(e.target)) {
        return;
      }

      if (elementSelected === baseElementId || !getSchema(undefined, undefined) || !getStyle(undefined, undefined)) {
        return;
      }

      if (!iframeDOM?.contentWindow?.document.body.contains(nodeOf(e.target)) && document.body !== e.target) {
        return;
      }

      const { elements, elementsStyle, variables } = FlatMap.flatAsSnippet(getSchema(), getStyle(), elementSelected);
      e.clipboardData?.setData(
        'application/json',
        JSON.stringify({
          type: 'add##plitzi-snippet',
          payload: { elements, style: elementsStyle, assets: [], variables }
        })
      );

      addToast('Element copied', { appeareance: 'info', autoDismiss: true, placement: 'top-right' });
      e.preventDefault();
    },
    [elementSelected, baseElementId, getSchema, getStyle, iframeDOM?.contentWindow?.document.body, addToast]
  );

  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      if (isEditingText(e.target)) {
        return;
      }

      if (
        iframeDOM?.contentWindow?.document.body.contains(nodeOf(e.target)) ||
        document.body === e.target ||
        elementOf(e.target)?.closest('.builder__breadcrumb')
      ) {
        void paste(e.clipboardData);
      }
    },
    [iframeDOM, paste]
  );

  useEffect(() => {
    if (previewMode) {
      return;
    }

    const handleLeave = (event: BeforeUnloadEvent) => {
      if (endEditing(iframeDOM?.contentWindow?.document)) {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handleLeave);
    window.document.addEventListener('copy', handleCopy);
    window.document.addEventListener('paste', handlePaste);
    if (iframeDOM && iframeDOM.contentWindow) {
      iframeDOM.contentWindow.document.addEventListener('copy', handleCopy);
      iframeDOM.contentWindow.document.addEventListener('paste', handlePaste);
      iframeDOM.contentWindow.document.addEventListener('focusin', selectWhenEdited);
      iframeDOM.contentWindow.document.addEventListener('keydown', keepWordsOnEscape, true);
    }

    return () => {
      window.removeEventListener('beforeunload', handleLeave);
      window.document.removeEventListener('copy', handleCopy);
      window.document.removeEventListener('paste', handlePaste);
      if (iframeDOM && iframeDOM.contentWindow) {
        iframeDOM.contentWindow.document.removeEventListener('copy', handleCopy);
        iframeDOM.contentWindow.document.removeEventListener('paste', handlePaste);
        iframeDOM.contentWindow.document.removeEventListener('focusin', selectWhenEdited);
        iframeDOM.contentWindow.document.removeEventListener('keydown', keepWordsOnEscape, true);
      }
    };
  }, [iframeDOM, handleCopy, handlePaste, previewMode]);

  useEffect(() => {
    if (previewMode || multiPagesMode) {
      return;
    }

    window.document.addEventListener('keydown', handleKeyDown);
    if (iframeDOM && iframeDOM.contentWindow) {
      iframeDOM.contentWindow.document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.document.removeEventListener('keydown', handleKeyDown);
      if (iframeDOM && iframeDOM.contentWindow) {
        iframeDOM.contentWindow.document.removeEventListener('keydown', handleKeyDown);
      }
    };
  }, [previewMode, handleKeyDown, iframeDOM, multiPagesMode]);

  const { bind } = useCollaboratorCursor({
    rootId: baseElementId,
    zoom: sharedZoom(zoom),
    enabled: isActive
  });

  return (
    <div
      className={clsx(className, {
        'builder--display-component-border': displayBorderComponents && !previewMode
      })}
      onMouseLeave={handleMouseLeave}
      onMouseMove={handleMouseMove}
      onClick={handleClickElements}
      ref={containerRef}
      {...bind()}
      {...otherProps}
    >
      {children}
    </div>
  );
};

export default BuilderAreaTracking;
