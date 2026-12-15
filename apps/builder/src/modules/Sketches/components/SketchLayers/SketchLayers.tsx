import Tree from '@plitzi/plitzi-ui/Tree';
import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';

import { ancestorsOf } from '@plitzi/sdk-shared/sketch';

import LayerControls from './components/LayerControls';
import { KIND_TOOLS } from '../../helpers/kinds';
import { layerTreeOf, treeMove } from '../../helpers/layers';

import type { DropPosition, TreeChangeState } from '@plitzi/plitzi-ui/Tree';
import type { SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchLayersProps = {
  page: SketchPage | undefined;
  selectedIds: readonly string[];
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
  change: (operations: SketchOperation[]) => void;
  onClose: () => void;
};

const iconOf = (node: SketchNode): string =>
  node.type === 'layer'
    ? 'fa-regular fa-object-group'
    : (KIND_TOOLS.find(entry => entry.kind === node.kind)?.icon ?? 'fa-regular fa-square');

/**
 * The page in hand as a tree, as the builder's Layers shows a space's page — the same tree: each layer with what it
 * holds, opened and closed, picked, renamed by a double click, dragged above, below or into another, hidden or locked
 * from its row. What is selected on the sketch is selected here, and the layers holding it are opened.
 */
const SketchLayers = ({ page, selectedIds, onSelect, change, onClose }: SketchLayersProps) => {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [hovered, setHovered] = useState<string>();
  const items = useMemo(() => (page ? [layerTreeOf(page, iconOf)] : []), [page]);
  const selected = page ? (selectedIds.at(0) ?? page.id) : undefined;
  // What is selected is never hidden in a closed layer: the page and every layer holding it are open.
  const itemsOpened = useMemo(() => {
    if (!page) {
      return opened;
    }

    const holding = selectedIds.flatMap(id => (Object.hasOwn(page.nodes, id) ? ancestorsOf(page, id) : []));

    return { ...opened, [page.id]: true, ...Object.fromEntries(holding.map(layer => [layer.id, true])) };
  }, [opened, page, selectedIds]);

  const handleToggle = useCallback(
    (nodeId: string, field: 'hidden' | 'locked') => {
      if (page && Object.hasOwn(page.nodes, nodeId)) {
        change([{ op: 'update', pageId: page.id, id: nodeId, fields: { [field]: !page.nodes[nodeId][field] } }]);
      }
    },
    [change, page]
  );

  const handleDelete = useCallback(
    (nodeId: string) => {
      if (page && Object.hasOwn(page.nodes, nodeId)) {
        change([{ op: 'delete', pageId: page.id, ids: [nodeId] }]);
      }
    },
    [change, page]
  );

  const isDragAllowed = useCallback(
    (id: string, drop: DropPosition) =>
      page !== undefined &&
      id !== page.id &&
      (drop !== 'inside' || id === page.id || (Object.hasOwn(page.nodes, id) && page.nodes[id].type === 'layer')),
    [page]
  );

  const handleChange = useCallback(
    (state: TreeChangeState) => {
      if (!page) {
        return;
      }

      switch (state.action) {
        case 'itemsOpened':
          setOpened(state.data);
          break;
        case 'itemSelected':
          if (state.data !== undefined) {
            onSelect(page.id, state.data === page.id ? [] : [state.data], false);
          }

          break;
        case 'itemHovered':
          setHovered(state.data);
          break;
        case 'itemChanged': {
          const { id, label } = state.data.item;
          const name = label.trim().slice(0, 120);
          if (name === '') {
            break;
          }

          if (id === page.id) {
            change([{ op: 'updatePage', pageId: page.id, title: name }]);
          } else if (Object.hasOwn(page.nodes, id)) {
            change([{ op: 'update', pageId: page.id, id, fields: { name } }]);
          }

          break;
        }

        case 'itemDragged': {
          const { id, toId, dropPosition } = state.data;
          const steps = treeMove(page, id, toId, dropPosition);
          if (steps.length > 0) {
            change(steps);
          }

          break;
        }

        default:
      }
    },
    [change, onSelect, page]
  );

  // Folded to its header, as the minimap is: out of the way, a click from open again.
  const [folded, setFolded] = useState(false);

  const handleFold = useCallback(() => setFolded(previous => !previous), []);

  const controls = useMemo(
    () => (page ? <LayerControls page={page} onToggle={handleToggle} onDelete={handleDelete} /> : undefined),
    [handleDelete, handleToggle, page]
  );

  return (
    <nav
      aria-label="Layers"
      className="border-ui-line bg-ui-panel relative z-10 flex min-h-0 w-72 flex-col rounded-lg border shadow-md"
    >
      <div className={clsx('flex items-center gap-1 px-3 pt-2.5', { 'pb-1': !folded, 'pb-2.5': folded })}>
        <h3 className="text-ui-fg grow text-sm font-semibold">Layers</h3>
        <button
          type="button"
          aria-label={folded ? 'Unfold the layers' : 'Fold the layers'}
          title={folded ? 'Unfold the layers' : 'Fold the layers to their header'}
          aria-expanded={!folded}
          className="text-ui-fg-muted hover:bg-ui-hover flex size-6 cursor-pointer items-center justify-center rounded"
          onClick={handleFold}
        >
          <i
            className={clsx('fa-solid text-xs', { 'fa-chevron-up': !folded, 'fa-chevron-down': folded })}
            aria-hidden
          />
        </button>
        <button
          type="button"
          aria-label="Close the layers"
          title="Close the layers — the rail opens them again"
          className="text-ui-fg-muted hover:bg-ui-hover flex size-6 cursor-pointer items-center justify-center rounded"
          onClick={onClose}
        >
          <i className="fa-solid fa-xmark text-xs" aria-hidden />
        </button>
      </div>
      {!folded && !page && <p className="text-ui-fg-subtle px-3 pb-3 text-xs">Pick a page to see its layers.</p>}
      {!folded && page && (
        <div className="min-h-0 overflow-y-auto pb-2">
          <Tree
            className="w-full"
            size="sm"
            intent="primary"
            items={items}
            itemsOpened={itemsOpened}
            itemHovered={hovered}
            itemSelected={selected}
            itemControls={controls}
            isDragAllowed={isDragAllowed}
            onChange={handleChange}
          />
        </div>
      )}
    </nav>
  );
};

export default SketchLayers;
