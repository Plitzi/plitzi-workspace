import clsx from 'clsx';
import { useCallback } from 'react';

import { agoShort } from '@pmodules/Notifications/helpers';

import { lastSaid, STATUS_LABEL } from '../../helpers';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadRowProps = {
  thread: CommentThread;
  /** The element it is on, as the canvas names it — or that it is gone. */
  label: string;
  removed: boolean;
  /** It waits on the reader: assigned to them, or naming them. */
  forYou: boolean;
  onOpen: (threadId: string) => void;
};

/** One thread in the list: where it is, where it stands and who said what last — opened whole with a click. */
const ThreadRow = ({ thread, label, removed, forYou, onOpen }: ThreadRowProps) => {
  const said = lastSaid(thread);
  const resolved = thread.status === 'resolved';

  const handleOpen = useCallback(() => onOpen(thread.id), [onOpen, thread.id]);

  return (
    <li>
      <button
        type="button"
        className="hover:bg-ui-hover focus-visible:ring-primary-500 flex w-full cursor-pointer flex-col gap-0.5 px-3 py-2 text-left outline-none focus-visible:ring-2"
        title={`${STATUS_LABEL[thread.status]} · open the thread`}
        onClick={handleOpen}
      >
        <span className="flex min-w-0 items-center gap-2 text-xs">
          <span
            aria-label={STATUS_LABEL[thread.status]}
            className={clsx('size-2 shrink-0 rounded-full', {
              'bg-amber-500': thread.status === 'open',
              'bg-sky-500': thread.status === 'in-progress',
              'bg-primary-500': thread.status === 'addressed',
              'bg-emerald-500': resolved
            })}
          />
          <span className={clsx('min-w-0 truncate font-medium', removed ? 'text-ui-fg-subtle' : 'text-ui-fg')}>
            {label}
            {removed ? ' · removed' : ''}
          </span>
          {forYou && (
            <span className="bg-primary-100 text-primary-700 dark:bg-primary-400/15 dark:text-primary-300 shrink-0 rounded px-1 text-[10px] font-medium">
              For you
            </span>
          )}
          <span className="text-ui-fg-subtle ml-auto shrink-0 text-[11px]">
            {thread.messages.length > 1 ? `${String(thread.messages.length)} · ` : ''}
            {said ? agoShort(said.at) : ''}
          </span>
        </span>
        {said && (
          <span className={clsx('line-clamp-2 pl-4 text-xs', resolved ? 'text-ui-fg-subtle' : 'text-ui-fg-muted')}>
            <span className="text-ui-fg-subtle">{said.who}: </span>
            {said.body}
          </span>
        )}
      </button>
    </li>
  );
};

export default ThreadRow;
