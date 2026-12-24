import { use, useCallback, useState } from 'react';

import CommentsContext from '@pmodules/Comments/CommentsContext';

import FillTools from './components/FillTools';
import TextTools from './components/TextTools';
import ToolButton from './components/ToolButton';
import { autoLayout } from '../../helpers/autoLayout';
import { bandSwapped, isBand, swapsFor } from '../../helpers/bands';
import { copyOf, group, pasteOnto, ungroup } from '../../helpers/commands';
import { SKETCH_ACTION_SAID, UNDO_KEYS } from '../../helpers/keys';
import { SKETCH_UI, keepFromPage } from '../../helpers/pointer';
import { FILL_KINDS, TEXT_KINDS } from '../../helpers/quickStyle';
import useSketchSpace from '../../hooks/useSketchSpace';
import SketchInspectContext from '../../SketchInspectContext';
import BlockPicker from '../BlockPicker';

import type { SketchBox, SketchObject, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type SelectionToolsProps = {
  page: SketchPage;
  ids: readonly string[];
  /** Around what is selected, on the page. */
  box: SketchBox;
  zoom: number;
  onChange: (operations: SketchOperation[]) => void;
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
  /** Words written in place, on the sketch. */
  onEdit: (nodeId: string) => void;
};

type Tool =
  | 'duplicate'
  | 'group'
  | 'ungroup'
  | 'front'
  | 'back'
  | 'lock'
  | 'hide'
  | 'delete'
  | 'column'
  | 'row'
  | 'grid'
  | 'swap'
  | 'comment';

const Divider = () => <span aria-hidden className="bg-ui-line mx-0.5 h-4 w-px" />;

/**
 * Selection's own tools, floating over it as Figma's and Pizarra's — so the inspector is seldom needed: for words,
 * their words written in place, font, size, weight, alignment and colour; for a ground, its fill and corners; for all,
 * duplicate, make a layer of it (or undo the layer), bring to front or send to back, lock, hide, delete. Drawn at the
 * screen's size whatever the zoom, gone while it moves.
 */
const SelectionTools = ({ page, ids, box, zoom, onChange, onSelect, onEdit }: SelectionToolsProps) => {
  const space = useSketchSpace();
  const nodes = ids.flatMap(id => (Object.hasOwn(page.nodes, id) ? [page.nodes[id]] : []));
  // What the tools style depends on what is selected: words their font, size, weight and colour; a ground its fill.
  const words = nodes.filter((node): node is SketchObject => node.type === 'object' && TEXT_KINDS.has(node.kind));
  const grounds = nodes.filter(node => node.type === 'layer' || FILL_KINDS.has(node.kind));
  const styled = words.length === nodes.length || grounds.length === nodes.length;
  const locked = nodes.length > 0 && nodes.every(node => node.locked === true);
  const hidden = nodes.length > 0 && nodes.every(node => node.hidden === true);
  const single = nodes.length === 1 ? nodes[0] : undefined;
  const sameParent = new Set(nodes.map(node => node.parentId)).size === 1;
  // A band of the page — a section across it — may be swapped for another block where it is.
  const band = single && isBand(page, single) ? single : undefined;
  const [swapping, setSwapping] = useState(false);
  const { writable } = use(CommentsContext);
  const { inspect } = use(SketchInspectContext);

  const handleUse = useCallback(
    (tool: Tool) => {
      switch (tool) {
        case 'duplicate': {
          const pasted = pasteOnto(page, copyOf(page, ids), true);
          onChange(pasted.operations);
          onSelect(page.id, pasted.ids, false);
          break;
        }

        case 'group': {
          const grouped = group(page, ids);
          onChange(grouped.operations);
          if (grouped.id) {
            onSelect(page.id, [grouped.id], false);
          }

          break;
        }

        case 'ungroup':
          if (ids.length === 1) {
            onChange(ungroup(page, ids[0]));
            onSelect(page.id, [], false);
          }

          break;
        case 'front':
        case 'back':
          onChange(ids.map((id): SketchOperation => ({ op: 'order', pageId: page.id, id, to: tool })));
          break;
        case 'lock':
        case 'hide': {
          const field = tool === 'lock' ? 'locked' : 'hidden';
          const on = tool === 'lock' ? !locked : !hidden;
          onChange(ids.map((id): SketchOperation => ({ op: 'update', pageId: page.id, id, fields: { [field]: on } })));
          break;
        }

        case 'column':
        case 'row':
        case 'grid':
          // Laid out once, each then free where it is put.
          if (ids.length === 1) {
            onChange(
              autoLayout(
                page,
                ids[0],
                tool === 'grid'
                  ? { mode: 'grid', columns: 3, gap: 16, padding: 16, align: 'stretch' }
                  : { mode: tool, gap: 16, padding: 16, align: 'start' }
              )
            );
          }

          break;
        case 'comment':
          if (single) {
            inspect(page.id, [single.id], 'comments', { compose: true });
          }

          break;
        case 'delete':
          onChange([{ op: 'delete', pageId: page.id, ids: [...ids] }]);
          onSelect(page.id, [], false);
          break;
        case 'swap':
          setSwapping(open => !open);
          break;
      }
    },
    [hidden, ids, inspect, locked, onChange, onSelect, page, single]
  );

  const handleCloseSwap = useCallback(() => setSwapping(false), []);

  const handleSwap = useCallback(
    (blockId: string) => {
      const block = band ? swapsFor(band, page.width, space).find(each => each.id === blockId) : undefined;
      const swapped = band && block ? bandSwapped(page, band.id, block, space) : undefined;
      if (swapped) {
        onChange(swapped.operations);
        onSelect(page.id, [swapped.id], false);
      }

      setSwapping(false);
    },
    [band, onChange, onSelect, page, space]
  );

  if (nodes.length === 0) {
    return null;
  }

  return (
    <div
      {...SKETCH_UI}
      role="toolbar"
      aria-label="Selection"
      className="border-ui-line bg-ui-panel absolute flex w-max origin-bottom items-center gap-0.5 rounded-lg border p-0.5 shadow-md"
      style={{
        left: box.x + box.width / 2,
        top: box.y,
        transform: `translate(-50%, calc(-100% - ${String(10 / zoom)}px)) scale(${String(1 / zoom)})`,
        transformOrigin: 'bottom center',
        // Over every handle of the page, whose order is each one's place in it.
        zIndex: 2147483000
      }}
      onPointerDown={keepFromPage}
    >
      {styled && words.length === nodes.length && (
        <>
          <TextTools
            page={page}
            objects={words}
            colors={space.colors}
            fonts={[...space.fonts]}
            onChange={onChange}
            onEdit={onEdit}
          />
          <Divider />
        </>
      )}
      {styled && grounds.length === nodes.length && (
        <>
          <FillTools page={page} nodes={grounds} colors={space.colors} onChange={onChange} />
          <Divider />
        </>
      )}
      <ToolButton<Tool>
        tool="duplicate"
        icon="fa-regular fa-clone"
        label={`Duplicate (${SKETCH_ACTION_SAID.duplicate.keys})`}
        onUse={handleUse}
      />
      {sameParent && (
        <ToolButton<Tool>
          tool="group"
          icon="fa-regular fa-object-group"
          label={`Turn it into a layer (${SKETCH_ACTION_SAID.group.keys})`}
          onUse={handleUse}
        />
      )}
      {single?.type === 'layer' && (
        <>
          <ToolButton<Tool>
            tool="column"
            icon="fa-solid fa-grip-lines"
            label="Arrange them in a column. Each one can still be moved"
            onUse={handleUse}
          />
          <ToolButton<Tool>
            tool="row"
            icon="fa-solid fa-grip-lines-vertical"
            label="Arrange them in a row. Each one can still be moved"
            onUse={handleUse}
          />
          <ToolButton<Tool>
            tool="grid"
            icon="fa-solid fa-table-cells"
            label="Arrange them in a grid. Each one can still be moved"
            onUse={handleUse}
          />
          <Divider />
        </>
      )}
      {band && (
        <ToolButton<Tool>
          tool="swap"
          icon="fa-solid fa-shuffle"
          label="Swap for another block"
          pressed={swapping}
          onUse={handleUse}
        />
      )}
      {single?.type === 'layer' && (
        <ToolButton
          tool="ungroup"
          icon="fa-regular fa-object-ungroup"
          label={`Ungroup the layer (${SKETCH_ACTION_SAID.ungroup.keys})`}
          onUse={handleUse}
        />
      )}
      <Divider />
      <ToolButton<Tool>
        tool="front"
        icon="fa-solid fa-arrow-up"
        label={`Bring to front (${SKETCH_ACTION_SAID.front.keys})`}
        onUse={handleUse}
      />
      <ToolButton<Tool>
        tool="back"
        icon="fa-solid fa-arrow-down"
        label={`Send to back (${SKETCH_ACTION_SAID.back.keys})`}
        onUse={handleUse}
      />
      <Divider />
      <ToolButton
        tool="lock"
        icon={locked ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open'}
        label={locked ? 'Unlock, so that it can be moved' : 'Lock its position'}
        pressed={locked}
        onUse={handleUse}
      />
      <ToolButton
        tool="hide"
        icon={hidden ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'}
        label={hidden ? 'Show' : 'Hide'}
        pressed={hidden}
        onUse={handleUse}
      />
      <Divider />
      {single && writable && (
        <ToolButton<Tool> tool="comment" icon="fa-regular fa-comment" label="Comment on it" onUse={handleUse} />
      )}
      <ToolButton
        tool="delete"
        icon="fa-regular fa-trash-can"
        label={`Delete (${SKETCH_ACTION_SAID.delete.keys}). ${UNDO_KEYS} brings it back`}
        danger
        onUse={handleUse}
      />
      {band && swapping && (
        <div className="absolute top-full left-1/2 mt-1.5 -translate-x-1/2">
          <BlockPicker
            label="Swap for"
            blocks={swapsFor(band, page.width, space)}
            onPick={handleSwap}
            onClose={handleCloseSwap}
          />
        </div>
      )}
    </div>
  );
};

export default SelectionTools;
