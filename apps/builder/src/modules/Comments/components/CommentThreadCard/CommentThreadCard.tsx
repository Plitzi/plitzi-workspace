import clsx from 'clsx';
import { use, useCallback, useEffect, useRef } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { SPACE_THEME_AREA, useTheme } from '@plitzi/sdk-shared/theme/react';
import AppContext from '@pmodules/App/AppContext';
import { chainOf } from '@pmodules/Builder/helpers/elementChain';
import useRevealElement from '@pmodules/Builder/hooks/useRevealElement';

import CommentsContext from '../../CommentsContext';
import { contextLabel, elementOf, STATUS_LABEL, STATUS_TONE } from '../../helpers';
import CommentMessageRow from './components/CommentMessageRow';
import ThreadActions from './components/ThreadActions';
import ThreadChanged from './components/ThreadChanged';
import ThreadRevert from './components/ThreadRevert';
import ThreadSharing from './components/ThreadSharing';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type CommentThreadCardProps = { thread: CommentThread; focused: boolean };

/**
 * One thread: the element it is on — or that it is gone — where it was seen, its messages and a reply, and the way to
 * resolve or reopen it. "Show" takes the canvas to the element as the comment saw it: its breakpoint and its theme.
 */
const CommentThreadCard = ({ thread, focused }: CommentThreadCardProps) => {
  const [[flat, components]] = useBuilderStore(['schema.flat', 'schema.components']);
  const { setDisplayMode } = use(AppContext);
  const { setTheme } = useTheme(SPACE_THEME_AREA);
  const revealElement = useRevealElement();
  const { viewerId, writable } = use(CommentsContext);
  const card = useRef<HTMLLIElement>(null);
  const element = elementOf({ flat, components }, thread.elementId);
  // Addressed is the step people leave threads at: the card asks to close it.
  const addressed = thread.status === 'addressed';

  useEffect(() => {
    if (focused) {
      card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [focused]);

  const handleShow = useCallback(() => {
    setDisplayMode(thread.context.breakpoint);
    if (thread.context.theme) {
      setTheme(thread.context.theme);
    }

    revealElement({ id: thread.elementId, ...chainOf(flat, thread.elementId) });
  }, [
    flat,
    revealElement,
    setDisplayMode,
    setTheme,
    thread.context.breakpoint,
    thread.context.theme,
    thread.elementId
  ]);

  return (
    <li
      ref={card}
      className={clsx('border-ui-line flex flex-col gap-2 border-b px-3 py-2.5', {
        'bg-primary-50 dark:bg-primary-400/10': focused
      })}
    >
      <span className="flex min-w-0 items-center gap-2 text-xs">
        <span className={clsx('shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium', STATUS_TONE[thread.status])}>
          {STATUS_LABEL[thread.status]}
        </span>
        {element && (
          <button
            type="button"
            className="text-ui-fg hover:text-primary-700 dark:hover:text-primary-300 min-w-0 cursor-pointer truncate text-left font-medium hover:underline"
            title="Show it on the canvas as the comment saw it"
            onClick={handleShow}
          >
            {element.definition.label || element.id}
          </button>
        )}
        {!element && (
          <span className="text-ui-fg-subtle truncate" title="The element was removed; the thread is kept">
            “{thread.elementId}” · removed
          </span>
        )}
        <span className="text-ui-fg-subtle ml-auto shrink-0 text-[11px]">{contextLabel(thread.context)}</span>
      </span>
      {writable && <ThreadSharing thread={thread} />}
      <ThreadChanged thread={thread} label={element?.definition.label || thread.elementId} />
      {writable && <ThreadRevert thread={thread} />}
      <ul className="flex flex-col gap-2">
        {thread.messages.map(message => (
          <CommentMessageRow
            key={message.id}
            threadId={thread.id}
            message={message}
            mine={viewerId !== null && message.author.userId === viewerId}
          />
        ))}
      </ul>
      {addressed && (
        <p className="text-primary-700 dark:text-primary-300 text-[11px]">
          {thread.statusBy?.name || 'Someone'} marked it addressed: resolve it if it is done, or reply to reopen the
          conversation.
        </p>
      )}
      {writable && <ThreadActions thread={thread} />}
    </li>
  );
};

export default CommentThreadCard;
