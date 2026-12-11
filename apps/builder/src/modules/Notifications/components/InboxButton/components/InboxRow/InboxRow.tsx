import clsx from 'clsx';
import { useCallback } from 'react';

import { agoShort } from '../../../../helpers';

import type { InboxItem } from '@plitzi/sdk-shared/notifications';

export type InboxRowProps = { item: InboxItem; here: boolean; onOpen: (item: InboxItem) => void };

/** One notice: what happened, where, how long ago — unread ones marked — opened where it happened. */
const InboxRow = ({ item, here, onOpen }: InboxRowProps) => {
  const handleOpen = useCallback(() => onOpen(item), [item, onOpen]);

  return (
    <li>
      <button
        type="button"
        className={clsx('hover:bg-ui-hover flex w-full cursor-pointer flex-col gap-0.5 px-3 py-2 text-left', {
          'bg-primary-50 dark:bg-primary-400/10': !item.read
        })}
        onClick={handleOpen}
      >
        <span className="flex items-center gap-2">
          {!item.read && <span className="bg-primary-600 size-1.5 shrink-0 rounded-full" aria-label="Unread" />}
          <span className="min-w-0 grow">{item.title}</span>
          <span className="text-ui-fg-subtle shrink-0 text-[10px]">{agoShort(item.at)}</span>
        </span>
        {item.excerpt && <span className="text-ui-fg-muted truncate">{item.excerpt}</span>}
        {!here && <span className="text-ui-fg-subtle text-[10px]">{item.spaceName}</span>}
      </button>
    </li>
  );
};

export default InboxRow;
