import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import Tree from '@plitzi/plitzi-ui/Tree';
import clsx from 'clsx';
import { useCallback, use, useMemo, useState } from 'react';

import { elementIdConflict, slugifyElementId, FlatMap } from '@plitzi/sdk-schema';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import { isEditingText } from '@pmodules/Builder/helpers/editingText';
import usePaste from '@pmodules/Builder/hooks/usePaste';

import BuilderTreeNodeControls from './BuilderTreeNodeControls';
import BuilderTreeSearch from './BuilderTreeSearch';
import { firstLevelsOf, recursiveMap } from './utils';

import type { DropPosition, TreeChangeState } from '@plitzi/plitzi-ui/Tree';
import type { Element } from '@plitzi/sdk-shared';
import type { ClipboardEvent } from 'react';

const BuilderTree = () => {
  const [getSchema, getElement, getStyle] = useBuilderStoreGetter(['schema', 'schema.flat', 'style']);
  const [[flat, elementHovered, setHoverElement, elementSelected, setSelectElement]] = useBuilderStore([
    'schema.flat',
    'elementHovered',
    'setHovered',
    'elementSelected',
    'setSelected'
  ]);
  const { componentDefinitions } = use(ComponentContext);
  const { previewMode } = use(AppContext);
  const { addToast } = useToast();
  const paste = usePaste();
  const {
    baseContext: { baseElementId },
    builderHandler,
    builderElementPermissions,
    builderDropElement
  } = use(BuilderContext);
  const [openedCache, setOpenedCache] = useStorage<Record<string, boolean>>(
    'builder-state.builderTree.openedCache',
    {}
  );
  const [firstLevels, setFirstLevels] = useState<{ rootId: string; opened: Record<string, boolean> }>();
  const [query, setQuery] = useState('');

  const isDragAllowed = useCallback(
    (id: string, dropPosition: DropPosition, parentId?: string) => {
      const element = getElement(id, undefined);
      const parentElement = parentId ? getElement(parentId) : undefined;
      if (!element || (dropPosition !== 'inside' && !parentElement)) {
        return true;
      }

      const {
        definition: { type }
      } = element;

      let { itemsAllowed, itemsNotAllowed } = builderElementPermissions(element);
      if (itemsNotAllowed && dropPosition !== 'inside' && parentElement) {
        ({ itemsAllowed, itemsNotAllowed } = builderElementPermissions(parentElement));
      }

      if (itemsAllowed && itemsAllowed.length > 0 && !itemsAllowed.includes(type)) {
        return false;
      }

      if (itemsNotAllowed && itemsNotAllowed.includes(type)) {
        return false;
      }

      return true;
    },
    [builderElementPermissions, getElement]
  );

  const handleChange = useCallback(
    (state: TreeChangeState) => {
      switch (state.action) {
        case 'itemsOpened': {
          setOpenedCache(state.data);
          break;
        }

        case 'itemChanged': {
          const { item } = state.data;
          const element = getElement(item.id, undefined);
          if (!element) {
            break;
          }

          // Renaming in the tree renames the element: the label shown here is its id.
          const id = slugifyElementId(item.label);
          if (!id || id === element.id || elementIdConflict(getElement(), id, element.id)) {
            break;
          }

          builderHandler('schemaRenameElement', element.id, id);
          break;
        }

        case 'itemDragged': {
          const { id, toId, dropPosition } = state.data;
          const element = getElement(id, undefined);
          if (!element) {
            break;
          }

          const {
            definition: { type }
          } = element;
          if (id !== toId) {
            void builderDropElement(`move##${type}`, { element, id: element.id }, dropPosition, toId, baseElementId);
          }

          break;
        }
        case 'externalItemDragged': {
          const { toId, dropPosition, event } = state.data;

          try {
            const data = event.dataTransfer.getData(event.dataTransfer.types[0]);
            const dataParsed = JSON.parse(data) as { element: Element; id?: string };
            if (!(dataParsed as unknown) || !(dataParsed.element as Element | undefined)) {
              console.warn('Invalid data parsed from drag event', dataParsed);
              return;
            }

            const {
              definition: { type }
            } = dataParsed.element;
            void builderDropElement(`add##${type}`, dataParsed, dropPosition, toId, baseElementId);
          } catch {
            // nothing here
          }
          break;
        }

        case 'itemHovered': {
          setHoverElement(state.data);
          break;
        }

        case 'itemSelected': {
          setSelectElement(state.data);
          break;
        }

        case 'isDragging': {
          break;
        }

        default:
      }
    },
    [setOpenedCache, getElement, builderHandler, builderDropElement, baseElementId, setHoverElement, setSelectElement]
  );

  const nodes = useMemo(() => {
    const nodesMapped = recursiveMap(flat, componentDefinitions.current, baseElementId, !previewMode);
    if (!baseElementId || !nodesMapped) {
      return [];
    }

    return [nodesMapped];
  }, [flat, componentDefinitions, baseElementId, previewMode]);

  // Decided once for each root, as it is shown: worked out again on every edit, an element added could fold a level.
  if (nodes.length > 0 && firstLevels?.rootId !== nodes[0].id) {
    setFirstLevels({ rootId: nodes[0].id, opened: firstLevelsOf(nodes[0]) });
  }

  // What the person opened or folded is over it, branch by branch.
  const itemsOpened = useMemo(() => ({ ...firstLevels?.opened, ...openedCache }), [firstLevels, openedCache]);

  const handleCopy = useCallback(
    (e: ClipboardEvent) => {
      if (!elementSelected || isEditingText(e.target)) {
        return;
      }

      const { elements, elementsStyle, variables } = FlatMap.flatAsSnippet(getSchema(), getStyle(), elementSelected);
      e.clipboardData.setData(
        'application/json',
        JSON.stringify({
          type: 'add##plitzi-snippet',
          payload: { elements, style: elementsStyle, assets: [], variables }
        })
      );

      addToast('Element copied into the clipboard', { appeareance: 'info', autoDismiss: true, placement: 'top-right' });
      e.preventDefault();
    },
    [addToast, elementSelected, getSchema, getStyle]
  );

  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      if (!isEditingText(e.target)) {
        void paste(e.clipboardData);
      }
    },
    [paste]
  );

  const itemControls = useMemo(() => <BuilderTreeNodeControls />, []);

  const searching = query.trim() !== '';

  return (
    <div className="flex min-h-0 w-full grow basis-0 flex-col">
      <BuilderTreeSearch query={query} baseElementId={baseElementId} onQueryChange={setQuery} />
      {/* Hidden rather than unmounted: the tree keeps its scroll position and its open branches, so clearing the
          search puts the author back exactly where they were instead of at the top of a collapsed tree. */}
      <div className={clsx('min-h-0 grow basis-0 overflow-y-auto', { hidden: searching })}>
        <Tree
          className="w-full px-1 py-2"
          size="sm"
          intent="primary"
          items={nodes}
          itemsOpened={itemsOpened}
          itemHovered={elementHovered}
          itemSelected={elementSelected}
          itemControls={itemControls}
          onChange={handleChange}
          isDragAllowed={isDragAllowed}
          onCopy={handleCopy}
          onPaste={handlePaste}
        />
      </div>
    </div>
  );
};

export default BuilderTree;
