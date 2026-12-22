import clsx from 'clsx';
import { Fragment, useCallback } from 'react';

import { agoShort } from '@pmodules/Notifications/helpers';

import { bodySegments, lastSaid, STATUS_LABEL, STATUS_TONE } from '../../helpers';
import WriterMark from '../WriterMark';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadRowProps = {
  thread: CommentThread;
  /** The element it is pinned to, as the canvas names it — or that it is gone. */
  label: string;
  removed: boolean;
  /** It waits on the reader: assigned to them, or naming them. */
  forYou: boolean;
  /** The review link it is on, by whom the link is for: the one client who sees it. */
  onLink?: string;
  onOpen: (threadId: string) => void;
};

/**
 * One thread in the list, read as a message: who said what last and when, where it stands in words, and under it the
 * element it is on, how many messages it holds and whom it is given to — opened whole with a click.
 */
const ThreadRow = ({ thread, label, removed, forYou, onLink, onOpen }: ThreadRowProps) => {
  const said = lastSaid(thread);
  const last = thread.messages.at(-1);
  const resolved = thread.status === 'resolved';
  const replies = thread.messages.length - 1;

  const handleOpen = useCallback(() => onOpen(thread.id), [onOpen, thread.id]);

  return (
    <li className="px-1.5 py-0.5">
      <button
        type="button"
        className={clsx(
          'hover:bg-ui-hover focus-visible:ring-primary-500 flex w-full cursor-pointer gap-2 rounded-md px-1.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset',
          { 'bg-primary-50/60 dark:bg-primary-400/5': forYou }
        )}
        onClick={handleOpen}
      >
        {last && <WriterMark message={last} />}
        <span className="flex min-w-0 grow flex-col gap-1">
          <span className="flex min-w-0 items-center gap-1.5 text-[11px]">
            <span className="text-ui-fg truncate font-medium">{said?.who}</span>
            <span className="text-ui-fg-subtle shrink-0">{said ? `${agoShort(said.at)} ago` : ''}</span>
            {onLink && (
              <span
                className="ml-auto inline-flex min-w-0 items-center gap-1 rounded bg-sky-100 px-1.5 py-px text-[11px] font-medium text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
                title={`On the review link for ${onLink}, who can see it`}
              >
                <i className="fa-solid fa-link text-[9px]" aria-hidden />
                <span className="truncate">{onLink}</span>
              </span>
            )}
            <span
              className={clsx(
                'shrink-0 rounded px-1.5 py-px text-[11px] font-medium',
                { 'ml-auto': !onLink },
                STATUS_TONE[thread.status]
              )}
            >
              {STATUS_LABEL[thread.status]}
            </span>
          </span>
          {said && (
            <span className={clsx('line-clamp-2 text-xs', resolved ? 'text-ui-fg-subtle' : 'text-ui-fg')}>
              {bodySegments(said.body, last?.mentions).map((segment, index) => (
                <Fragment key={index}>
                  {segment.person && (
                    <span className="text-primary-700 dark:text-primary-300 font-medium">{segment.text}</span>
                  )}
                  {!segment.person && segment.text}
                </Fragment>
              ))}
            </span>
          )}
          <span className="text-ui-fg-subtle flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
            <span className="flex min-w-0 items-center gap-1" title="The element it is pinned to">
              <i className="fa-solid fa-crosshairs text-[9px]" aria-hidden />
              <span className={clsx('truncate', { 'line-through': removed })}>
                {label}
                {removed ? ' · removed' : ''}
              </span>
            </span>
            {replies > 0 && (
              <span className="flex shrink-0 items-center gap-1">
                <i className="fa-regular fa-comment text-[9px]" aria-hidden />
                {replies} {replies === 1 ? 'reply' : 'replies'}
              </span>
            )}
            {thread.assignee && (
              <span className="flex min-w-0 items-center gap-1" title="Assigned to">
                <i className="fa-solid fa-user-check text-[9px]" aria-hidden />
                <span className="truncate">@{thread.assignee.name}</span>
              </span>
            )}
            {forYou && (
              <span className="bg-primary-100 text-primary-700 dark:bg-primary-400/15 dark:text-primary-300 shrink-0 rounded px-1 text-[11px] font-medium">
                For you
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
};

export default ThreadRow;
