import clsx from 'clsx';
import { useCallback } from 'react';

import { copyOf, group, pasteOnto, ungroup } from '../../../../helpers/commands';
import { keepFromPage } from '../../../../helpers/pointer';

import type { SketchBox, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type SelectionToolsProps = {
  page: SketchPage;
  ids: readonly string[];
  /** Around what is selected, on the page. */
  box: SketchBox;
  zoom: number;
  onChange: (operations: SketchOperation[]) => void;
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
};

type Tool = 'duplicate' | 'group' | 'ungroup' | 'front' | 'back' | 'lock' | 'hide' | 'delete';

type ToolButtonProps = {
  tool: Tool;
  icon: string;
  label: string;
  pressed?: boolean;
  danger?: boolean;
  onUse: (tool: Tool) => void;
};

const ToolButton = ({ tool, icon, label, pressed, danger, onUse }: ToolButtonProps) => {
  const handleClick = useCallback(() => onUse(tool), [onUse, tool]);

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={clsx('flex size-7 cursor-pointer items-center justify-center rounded-md text-xs', {
        'bg-ui-active text-ui-fg': pressed,
        'text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg': !pressed && !danger,
        'text-red-600 hover:bg-red-500/10 dark:text-red-400': danger
      })}
      onClick={handleClick}
    >
      <i className={icon} aria-hidden />
    </button>
  );
};

const Divider = () => <span aria-hidden className="bg-ui-line mx-0.5 h-4 w-px" />;

/**
 * What is selected's own tools, floating over it as Figma's and Pizarra's: duplicate, make a layer of it (or undo the
 * layer), bring to front or send to back, lock, hide, delete — drawn at the screen's size whatever the zoom, gone while
 * it moves.
 */
const SelectionTools = ({ page, ids, box, zoom, onChange, onSelect }: SelectionToolsProps) => {
  const nodes = ids.flatMap(id => (Object.hasOwn(page.nodes, id) ? [page.nodes[id]] : []));
  const locked = nodes.length > 0 && nodes.every(node => node.locked === true);
  const hidden = nodes.length > 0 && nodes.every(node => node.hidden === true);
  const single = nodes.length === 1 ? nodes[0] : undefined;
  const sameParent = new Set(nodes.map(node => node.parentId)).size === 1;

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

        case 'delete':
          onChange([{ op: 'delete', pageId: page.id, ids: [...ids] }]);
          onSelect(page.id, [], false);
          break;
      }
    },
    [hidden, ids, locked, onChange, onSelect, page]
  );

  if (nodes.length === 0) {
    return null;
  }

  return (
    <div
      role="toolbar"
      aria-label="What is selected"
      className="border-ui-line bg-ui-panel absolute flex origin-bottom items-center gap-0.5 rounded-lg border p-0.5 shadow-md"
      style={{
        left: box.x + box.width / 2,
        top: box.y,
        transform: `translate(-50%, calc(-100% - ${String(10 / zoom)}px)) scale(${String(1 / zoom)})`,
        transformOrigin: 'bottom center'
      }}
      onPointerDown={keepFromPage}
    >
      <ToolButton tool="duplicate" icon="fa-regular fa-clone" label="Duplicate (⌘D)" onUse={handleUse} />
      {sameParent && (
        <ToolButton tool="group" icon="fa-regular fa-object-group" label="Make a layer of it (⌘G)" onUse={handleUse} />
      )}
      {single?.type === 'layer' && (
        <ToolButton
          tool="ungroup"
          icon="fa-regular fa-object-ungroup"
          label="Undo the layer, keeping what it holds (⇧⌘G)"
          onUse={handleUse}
        />
      )}
      <Divider />
      <ToolButton tool="front" icon="fa-solid fa-arrow-up" label="Bring to front (⌘])" onUse={handleUse} />
      <ToolButton tool="back" icon="fa-solid fa-arrow-down" label="Send to back (⌘[)" onUse={handleUse} />
      <Divider />
      <ToolButton
        tool="lock"
        icon={locked ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open'}
        label={locked ? 'Unlock: it moves again' : 'Lock: it stays where it is'}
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
      <ToolButton
        tool="delete"
        icon="fa-regular fa-trash-can"
        label="Delete (⌫) — ⌘Z brings it back"
        danger
        onUse={handleUse}
      />
    </div>
  );
};

export default SelectionTools;
