import clsx from 'clsx';
import { useCallback } from 'react';

import RowAction from '@pmodules/App/components/RowAction';

import { UNDO_KEYS } from '../../../../helpers/keys';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';
import type { MouseEvent } from 'react';

export type LayerControlsProps = {
  /** The row's layer or object: given by the tree to each row. */
  id?: string;
  hovered?: boolean;
  selected?: boolean;
  page: SketchPage;
  onToggle: (nodeId: string, field: 'hidden' | 'locked') => void;
  onDelete: (nodeId: string) => void;
};

/**
 * A row's own buttons in the layers tree, as the builder's tree has them: hide and lock — always on show once set, so a
 * hidden or locked thing is found at a glance — and, on the row selected, delete.
 */
const LayerControls = ({ id, hovered, selected, page, onToggle, onDelete }: LayerControlsProps) => {
  const node = id !== undefined && Object.hasOwn(page.nodes, id) ? page.nodes[id] : undefined;

  const handleHide = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (id !== undefined) {
        onToggle(id, 'hidden');
      }
    },
    [id, onToggle]
  );

  const handleLock = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (id !== undefined) {
        onToggle(id, 'locked');
      }
    },
    [id, onToggle]
  );

  const handleDelete = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (id !== undefined) {
        onDelete(id);
      }
    },
    [id, onDelete]
  );

  if (!node) {
    return null;
  }

  const marked = node.hidden === true || node.locked === true;

  return (
    <div
      className={clsx('justify-end gap-2', {
        flex: selected === true || hovered === true || marked,
        hidden: selected !== true && hovered !== true && !marked
      })}
    >
      <RowAction
        icon={node.hidden ? 'fas fa-eye-slash' : 'fas fa-eye'}
        title={node.hidden ? 'Show' : 'Hide'}
        onClick={handleHide}
      />
      <RowAction
        icon={node.locked ? 'fa-solid fa-lock' : 'fa-solid fa-lock-open'}
        title={node.locked ? 'Unlock: it moves again' : 'Lock: it stays where it is'}
        onClick={handleLock}
      />
      {selected === true && (
        <RowAction
          danger
          icon="fa-regular fa-trash-can"
          title={`Delete. ${UNDO_KEYS} brings it back`}
          onClick={handleDelete}
        />
      )}
    </div>
  );
};

export default LayerControls;
