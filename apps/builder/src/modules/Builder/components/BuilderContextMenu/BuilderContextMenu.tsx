import Card from '@plitzi/plitzi-ui/Card';
import { get } from '@plitzi/plitzi-ui/helpers';
import useOverlayEscape from '@plitzi/plitzi-ui/hooks/useOverlayEscape';
import { usePopup } from '@plitzi/plitzi-ui/Popup';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { memo, useCallback, use, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { isInstance } from '@plitzi/sdk-schema';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { elementOf } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { activatePanel } from '@pmodules/App/components/SidebarPanelOpener/helpers';
import useSaveAsComponent from '@pmodules/Components/useSaveAsComponent';
import { deleteKey, withModifier } from '@pmodules/Keyboard';
import useExploreInSketch from '@pmodules/Sketches/hooks/useExploreInSketch';

import BuilderContextMenuItem from './BuilderContextMenuItem';
import BuilderContextSubMenu from './BuilderContextSubMenu';
import { frameScaleOf } from '../../helpers/canvasView';
import { REUSE } from '../../helpers/reuse';
import useDuplicate from '../../hooks/useDuplicate';
import useSaveAsSnippet from '../../hooks/useSaveAsSnippet';
import { ELEMENT_TOOLS_PANEL_ID } from '../../panel';

import type { RefObject } from 'react';

const MENU_ITEMS = '[role="menuitem"]';

export type BuilderContextMenuProps = {
  width?: number;
  /** The canvas, whose document is replaced each time it loads. */
  frame: RefObject<HTMLIFrameElement | null>;
};

const BuilderContextMenu = ({ width = 250, frame }: BuilderContextMenuProps) => {
  const [getElement] = useBuilderStoreGetter(['schema.flat']);
  const [[elementSelected, setSelected]] = useBuilderStore(['elementSelected', 'setSelected']);
  const [element = undefined] = useBuilderStore(`schema.flat.${elementSelected}`);
  const { popupManager } = usePopup();
  const ref = useRef<HTMLDivElement>(null);
  const [clickPosition, setClickPosition] = useState({ x: 0, y: 0 });
  const [xPos, setXPos] = useState('0px');
  const [yPos, setYPos] = useState('0px');
  const [showMenu, setShowMenu] = useState(false);
  const { builderElementPermissions, builderHandler } = use(BuilderContext);
  const { canDuplicate, duplicate } = useDuplicate();
  const saveAsComponent = useSaveAsComponent();
  const saveAsSnippet = useSaveAsSnippet();
  const { explore: exploreInSketch, exploreComponent } = useExploreInSketch();
  const [components] = useBuilderStore('schema.components');
  const { addToast } = useToast();
  const [pages = []] = useBuilderStore('schema.pages');
  const componentConfig = useMemo(
    () => (element ? builderElementPermissions(element) : {}),
    [element, builderElementPermissions]
  );

  const calculatePosition = useCallback(() => {
    // It stands over the builder, not in the page: the builder's window is what it has to stay in.
    const { innerHeight, innerWidth } = window;
    let { x, y } = clickPosition;
    const separation = 5;
    if (x + separation + width > innerWidth) {
      x = x - separation - width;
    }

    const height = get(ref.current, 'offsetHeight', 0);
    if (height && y + separation + height > innerHeight) {
      y = Math.max(separation, y - separation - height);
    }

    setXPos(`${x}px`);
    setYPos(`${y}px`);
  }, [clickPosition, width]);

  const handleContextMenu = useCallback(
    (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const closest = elementOf(e.target)?.closest('.builder__context-menu');
      if (closest) {
        return;
      }

      // The menu is about what was pressed, selected or not.
      const id = elementOf(e.target)?.closest<HTMLElement>('.plitzi-component')?.dataset.id;
      if (id !== undefined && id !== elementSelected && getElement(id, undefined)) {
        setSelected(id);
      }

      setShowMenu(true);
      const iframeRect = frame.current?.getBoundingClientRect();
      if (!iframeRect) {
        return;
      }

      const scale = frameScaleOf(frame.current);
      setClickPosition({ x: iframeRect.left + e.clientX * scale, y: iframeRect.top + e.clientY * scale });
    },
    [elementSelected, frame, getElement, setSelected]
  );

  const handleClick = useCallback(() => {
    if (!showMenu) {
      return;
    }

    setShowMenu(false);
  }, [showMenu]);

  useEffect(() => {
    const canvas = frame.current;
    let page: Document | null | undefined;
    const leave = (): void => {
      page?.removeEventListener('click', handleClick);
      page?.removeEventListener('contextmenu', handleContextMenu);
    };
    const listen = (): void => {
      leave();
      page = canvas?.contentDocument;
      page?.addEventListener('click', handleClick);
      page?.addEventListener('contextmenu', handleContextMenu);
    };
    listen();
    canvas?.addEventListener('load', listen);
    window.document.addEventListener('click', handleClick);

    return () => {
      leave();
      canvas?.removeEventListener('load', listen);
      window.document.removeEventListener('click', handleClick);
    };
  }, [frame, handleClick, handleContextMenu]);

  useLayoutEffect(() => {
    if (ref.current && showMenu) {
      calculatePosition();
    }
  }, [calculatePosition, showMenu]);

  const close = useCallback(() => setShowMenu(false), []);
  useOverlayEscape(showMenu, close);

  useEffect(() => {
    if (showMenu) {
      ref.current?.querySelector<HTMLElement>(MENU_ITEMS)?.focus();
    }
  }, [showMenu]);

  // What takes the focus — a dialog a shortcut opened — is what the person is at now: it stood over its title.
  const handleBlur = useCallback((event: React.FocusEvent) => {
    if (event.relatedTarget instanceof Node && !ref.current?.contains(event.relatedTarget)) {
      setShowMenu(false);
    }
  }, []);

  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) {
      return;
    }

    event.preventDefault();
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(MENU_ITEMS) ?? [])];
    const at = items.findIndex(item => item === document.activeElement);
    items[(at + step + items.length) % items.length]?.focus();
  }, []);

  const getPath = useCallback(
    (id?: string, reverse = false, skip: number = 0): string[] => {
      if (!id) {
        return [];
      }

      const element = getElement(id, undefined);
      if (!element) {
        return [];
      }

      const {
        definition: { parentId }
      } = element;

      if (!parentId) {
        return [id];
      }

      if (skip > 0) {
        return getPath(parentId, reverse, skip - 1);
      }

      if (reverse) {
        return [id, ...getPath(parentId, true, skip - 1)];
      }

      return [...getPath(parentId, false, skip - 1), id];
    },
    [getElement]
  );

  const handleClickDelete = () => {
    builderHandler('schemaRemoveElement', elementSelected);
    setShowMenu(false);
  };

  const handleClickTools = () => {
    activatePanel(popupManager, ELEMENT_TOOLS_PANEL_ID);
    setShowMenu(false);
  };

  const handleClickAsComponent = async () => {
    setShowMenu(false);
    if (element) {
      await saveAsComponent(element);
    }
  };

  const handleClickAsSnippet = async () => {
    setShowMenu(false);
    if (element) {
      await saveAsSnippet(element);
    }
  };

  // A page, or a container of one, drawn into a sketch as the canvas shows it: a component's tree is not a page's.
  const rootPage = element && pages.includes(element.definition.rootId) ? element.definition.rootId : undefined;

  const handleClickExplore = useCallback(async () => {
    setShowMenu(false);
    const canvas = frame.current?.contentDocument;
    if (!element || !rootPage || !canvas) {
      return;
    }

    const refused = await exploreInSketch(element.id, rootPage, canvas);
    if (refused) {
      addToast(refused, { appeareance: 'warning', autoDismiss: true, placement: 'top-right' });
    }
  }, [addToast, element, exploreInSketch, frame, rootPage]);

  // The component an instance places, or the one an element of a component open on the canvas belongs to.
  const componentToExplore = !element
    ? undefined
    : isInstance(element) && typeof element.attributes.referenceId === 'string'
      ? element.attributes.referenceId
      : Object.values(components).find(component => component.rootId === element.definition.rootId)?.id;

  const handleClickExploreComponent = useCallback(async () => {
    setShowMenu(false);
    const canvas = frame.current?.contentDocument;
    if (!componentToExplore || !canvas) {
      return;
    }

    const refused = await exploreComponent(componentToExplore, canvas);
    if (refused) {
      addToast(refused, { appeareance: 'warning', autoDismiss: true, placement: 'top-right' });
    }
  }, [addToast, componentToExplore, exploreComponent, frame]);

  const handleClickCopy = useCallback(() => {
    frame.current?.contentDocument?.execCommand('copy');
  }, [frame]);

  const handleClickDuplicate = useCallback(() => {
    duplicate(elementSelected);
    setShowMenu(false);
  }, [duplicate, elementSelected]);

  const handleClickParent = useCallback(
    (e: React.MouseEvent, parentId: string) => {
      e.stopPropagation();
      setSelected(parentId);
      setShowMenu(false);
    },
    [setSelected]
  );

  const path = getPath(elementSelected, true, 1);
  const subMenuMemo = useMemo(
    () =>
      path
        .filter(segment => getElement(segment, undefined) && segment !== elementSelected)
        .map(segment => {
          const {
            definition: { label }
          } = getElement(segment);

          return { key: segment, value: label };
        }),
    [path, getElement, elementSelected]
  );

  if (!showMenu || !elementSelected) {
    return undefined;
  }

  const { canDelete = true, canSnippet = true } = componentConfig;
  const items = get(element, 'definition.items');

  return (
    <Card
      ref={ref}
      className="builder__context-menu border-ui-line bg-ui-overlay z-99999999 flex overflow-visible rounded-lg border py-1 shadow-xl"
      style={{
        position: 'fixed',
        top: yPos,
        left: xPos,
        width
      }}
      size="custom"
    >
      <Card.Body className="w-full">
        <div
          role="menu"
          aria-label="Element"
          className="flex w-full flex-col"
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        >
          <BuilderContextSubMenu onClick={handleClickParent} items={subMenuMemo} />
          <div className="bg-ui-active my-1 h-px" />
          <BuilderContextMenuItem title="Copy element" shortcut={withModifier('C')} onClick={handleClickCopy}>
            <i className="fa-regular fa-copy" />
          </BuilderContextMenuItem>
          {canDuplicate(elementSelected) && (
            <BuilderContextMenuItem
              title="Duplicate element"
              shortcut={withModifier('D')}
              onClick={handleClickDuplicate}
            >
              <i className="fa-regular fa-clone" />
            </BuilderContextMenuItem>
          )}
          <BuilderContextMenuItem title="Open tools" onClick={handleClickTools}>
            <i className="fa-solid fa-sliders" />
          </BuilderContextMenuItem>
          {!!items && !!rootPage && (
            <BuilderContextMenuItem title="Explore in a sketch" onClick={handleClickExplore}>
              <i className="fa-solid fa-pen-ruler" />
            </BuilderContextMenuItem>
          )}
          {!!componentToExplore && (
            <BuilderContextMenuItem title="Explore its component in a sketch" onClick={handleClickExploreComponent}>
              <i className="fa-solid fa-pen-ruler" />
            </BuilderContextMenuItem>
          )}
          {((!!items && canSnippet) || (canDelete && !!element?.definition.parentId)) && (
            <div className="bg-ui-active my-1 h-px" />
          )}
          {!!items && canSnippet && (
            <BuilderContextMenuItem title="Save as snippet" hint={REUSE.snippet.hint} onClick={handleClickAsSnippet}>
              <i className={REUSE.snippet.icon} />
            </BuilderContextMenuItem>
          )}
          {canDelete && !!element?.definition.parentId && (
            <BuilderContextMenuItem
              title="Save as component"
              hint={REUSE.component.hint}
              onClick={handleClickAsComponent}
            >
              <i className={REUSE.component.icon} />
            </BuilderContextMenuItem>
          )}
          {canDelete && (
            <>
              <div className="bg-ui-active my-1 h-px" />
              <BuilderContextMenuItem
                title="Delete element"
                intent="danger"
                shortcut={deleteKey}
                onClick={handleClickDelete}
              >
                <i className="fa-regular fa-trash-can" />
              </BuilderContextMenuItem>
            </>
          )}
        </div>
      </Card.Body>
    </Card>
  );
};

export default memo(BuilderContextMenu);
