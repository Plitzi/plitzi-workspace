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
import ThreadAssignee from './components/ThreadAssignee';
import ThreadChanged from './components/ThreadChanged';
import ThreadDelete from './components/ThreadDelete';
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
  const { viewerId, writable, canModerate } = use(CommentsContext);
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
      className={clsx('border-ui-line flex flex-col gap-3 border-b px-3 py-3', {
        'bg-primary-50 dark:bg-primary-400/10': focused
      })}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 grow flex-col gap-0.5">
          {element && (
            <button
              type="button"
              className="text-ui-fg hover:text-primary-700 dark:hover:text-primary-300 flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-sm font-semibold"
              title="Show it on the canvas as the comment saw it"
              onClick={handleShow}
            >
              <i className="fa-solid fa-crosshairs text-ui-fg-subtle text-[11px]" aria-hidden />
              <span className="truncate">{element.definition.label || element.id}</span>
            </button>
          )}
          {!element && (
            <span className="text-ui-fg-subtle truncate text-sm" title="The element was removed; the thread is kept">
              “{thread.elementId}” · removed
            </span>
          )}
          <span className="text-ui-fg-subtle flex items-center gap-1 text-[11px]">
            <i className="fa-solid fa-display text-[9px]" aria-hidden />
            Seen on {contextLabel(thread.context)}
          </span>
        </div>
        <span className={clsx('shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium', STATUS_TONE[thread.status])}>
          {STATUS_LABEL[thread.status]}
        </span>
        {writable && canModerate && <ThreadDelete threadId={thread.id} />}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 empty:hidden">
        {writable && <ThreadSharing thread={thread} />}
        <ThreadChanged thread={thread} label={element?.definition.label || thread.elementId} />
        {writable && <ThreadRevert thread={thread} />}
      </div>
      {writable && <ThreadAssignee thread={thread} />}
      <ul className="flex flex-col gap-3">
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
        <p className="bg-primary-50 text-primary-700 dark:bg-primary-400/10 dark:text-primary-300 rounded px-2 py-1.5 text-[11px]">
          {thread.statusBy?.name || 'Someone'} says it is done. Confirm it to resolve the thread, or reply if something
          is still missing.
        </p>
      )}
      {writable && <ThreadActions thread={thread} />}
    </li>
  );
};

export default CommentThreadCard;
