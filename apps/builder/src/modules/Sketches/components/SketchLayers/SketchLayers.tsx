import { useCallback, useMemo } from 'react';

import LayerRow from './components/LayerRow';
import { layerLinesOf } from '../../helpers/layers';

import type { SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchLayersProps = {
  page: SketchPage | undefined;
  selectedIds: readonly string[];
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
  change: (operations: SketchOperation[]) => void;
};

/**
 * The selected page's layers and objects as a tree — the same words a reader hears and the agent's lines say — each
 * picked, hidden or locked from here; ⌘G makes a layer of what is selected.
 */
const SketchLayers = ({ page, selectedIds, onSelect, change }: SketchLayersProps) => {
  const lines = useMemo(() => (page ? layerLinesOf(page) : []), [page]);

  const handleSelect = useCallback(
    (nodeId: string, additive: boolean) => {
      if (!page) {
        return;
      }

      const next = additive
        ? selectedIds.includes(nodeId)
          ? selectedIds.filter(id => id !== nodeId)
          : [...selectedIds, nodeId]
        : [nodeId];
      onSelect(page.id, next, additive);
    },
    [onSelect, page, selectedIds]
  );

  const handleToggle = useCallback(
    (nodeId: string, field: 'hidden' | 'locked') => {
      if (page && Object.hasOwn(page.nodes, nodeId)) {
        change([{ op: 'update', pageId: page.id, id: nodeId, fields: { [field]: !page.nodes[nodeId][field] } }]);
      }
    },
    [change, page]
  );

  return (
    <nav
      aria-label="Layers"
      className="border-ui-line bg-ui-panel absolute top-16 left-16 z-10 flex max-h-[calc(100%-88px)] w-64 flex-col gap-2 overflow-y-auto rounded-lg border p-2 shadow-md"
    >
      <h3 className="text-ui-fg px-1 text-sm font-semibold">{page ? `Layers of ${page.title}` : 'Layers'}</h3>
      {!page && <p className="text-ui-fg-subtle px-1 text-xs">Pick a page to see its layers.</p>}
      {page && lines.length === 0 && <p className="text-ui-fg-subtle px-1 text-xs">The page is empty.</p>}
      {lines.length > 0 && (
        <ul role="tree" aria-multiselectable className="flex flex-col">
          {lines.map(line => (
            <LayerRow
              key={line.node.id}
              line={line}
              selected={selectedIds.includes(line.node.id)}
              onSelect={handleSelect}
              onToggle={handleToggle}
            />
          ))}
        </ul>
      )}
    </nav>
  );
};

export default SketchLayers;
