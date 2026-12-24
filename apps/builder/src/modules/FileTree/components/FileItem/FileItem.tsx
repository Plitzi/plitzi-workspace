import clsx from 'clsx';
import { useCallback } from 'react';

import RowAction from '@pmodules/App/components/RowAction';

import { FILE_INDENT_PX } from '../../helpers';

import type { MouseEvent } from 'react';

export type FileItemProps = {
  path: string;
  name: string;
  depth: number;
  selected: boolean;
  modified: boolean;
  /** Whether it may be removed — not the file everything starts from (the functions' `index.ts`). */
  removable: boolean;
  onSelect: (file: string) => void;
  onRemove: (file: string) => void;
};

/** One file in the list: opened with a click, marked while it has unsaved changes, removed from its own button. */
const FileItem = ({ path, name, depth, selected, modified, removable, onSelect, onRemove }: FileItemProps) => {
  const handleSelect = useCallback(() => onSelect(path), [onSelect, path]);

  const handleRemove = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onRemove(path);
    },
    [onRemove, path]
  );

  return (
    <div
      role="presentation"
      className={clsx(
        'group flex cursor-pointer items-center justify-between gap-1 rounded-md py-0.5 pr-1 font-mono text-xs',
        {
          'bg-primary-50 text-primary-700 dark:bg-primary-400/15 dark:text-primary-200': selected,
          'hover:bg-ui-hover': !selected
        }
      )}
      style={{ paddingLeft: 8 + depth * FILE_INDENT_PX }}
      title={path}
      onClick={handleSelect}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <i className="fa-regular fa-file-code text-ui-fg-subtle shrink-0 text-[10px]" />
        <button type="button" aria-current={selected} className="min-w-0 rounded-sm text-left wrap-anywhere">
          {name}
        </button>
        {modified && (
          <span className="text-amber-700 dark:text-amber-400" title="Unsaved changes">
            ●
          </span>
        )}
      </span>
      {removable && (
        <span className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
          <RowAction danger icon="fa-regular fa-trash-can" title={`Remove ${path}`} onClick={handleRemove} />
        </span>
      )}
    </div>
  );
};

export default FileItem;
