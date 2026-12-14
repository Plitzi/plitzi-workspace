import IconGroup from '@plitzi/plitzi-ui/IconGroup';
import clsx from 'clsx';
import { useCallback } from 'react';

import { layerLabelOf } from '../../../../helpers/layers';

import type { LayerLine } from '../../../../helpers/layers';
import type { KeyboardEvent, MouseEvent } from 'react';

export type LayerRowProps = {
  line: LayerLine;
  selected: boolean;
  onSelect: (nodeId: string, additive: boolean) => void;
  onToggle: (nodeId: string, field: 'hidden' | 'locked') => void;
};

/** A layer or an object in the page's tree: picked, hidden or locked from here — said to a reader as where it is. */
const LayerRow = ({ line, selected, onSelect, onToggle }: LayerRowProps) => {
  const { node } = line;

  const handleClick = useCallback((e: MouseEvent) => onSelect(node.id, e.shiftKey), [node.id, onSelect]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelect(node.id, e.shiftKey);
      }
    },
    [node.id, onSelect]
  );

  const handleHide = useCallback(() => onToggle(node.id, 'hidden'), [node.id, onToggle]);

  const handleLock = useCallback(() => onToggle(node.id, 'locked'), [node.id, onToggle]);

  return (
    <li
      role="treeitem"
      aria-level={line.depth}
      aria-posinset={line.position}
      aria-setsize={line.of}
      aria-selected={selected}
      tabIndex={0}
      className={clsx('hover:bg-ui-hover flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-xs', {
        'bg-ui-active text-ui-fg': selected,
        'text-ui-fg-muted': !selected,
        'opacity-50': node.hidden
      })}
      style={{ paddingLeft: line.depth * 12 }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <i
        aria-hidden
        className={clsx('fa-fw', node.type === 'layer' ? 'fa-regular fa-folder' : 'fa-regular fa-square')}
      />
      <span className="min-w-0 grow truncate">{layerLabelOf(node)}</span>
      <IconGroup size="sm" gap={2}>
        <IconGroup.Icon
          icon={node.hidden ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'}
          title={node.hidden ? 'Show' : 'Hide'}
          cursor="pointer"
          onClick={handleHide}
        />
        <IconGroup.Icon
          icon={node.locked ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open'}
          title={node.locked ? 'Unlock' : 'Lock'}
          cursor="pointer"
          onClick={handleLock}
        />
      </IconGroup>
    </li>
  );
};

export default LayerRow;
