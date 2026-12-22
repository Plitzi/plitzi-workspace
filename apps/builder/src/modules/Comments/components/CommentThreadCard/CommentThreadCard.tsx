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

export type CommentThreadCardProps = {
  thread: CommentThread;
  focused: boolean;
  /** Whether it names its element: not under a header that names it already (the canvas's popover). */
  showElement?: boolean;
};

/**
 * One thread: the element it is on — or that it is gone — where it was seen, its messages and a reply, and the way to
 * resolve or reopen it. "Show" takes the canvas to the element as the comment saw it: its breakpoint and its theme.
 */
const CommentThreadCard = ({ thread, focused, showElement = true }: CommentThreadCardProps) => {
  const [[flat, components]] = useBuilderStore(['schema.flat', 'schema.components']);
  const { setDisplayMode } = use(AppContext);
  const { setTheme } = useTheme(SPACE_THEME_AREA);
  const revealElement = useRevealElement();
  const { viewerId, writable, canModerate, links } = use(CommentsContext);
  const card = useRef<HTMLLIElement>(null);
  const element = elementOf({ flat, components }, thread.elementId);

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
      {/* One line under a header that names the element: its "seen on" centred on the status, not hung from its top. */}
      <div className={clsx('flex gap-2', { 'items-start': showElement, 'items-center': !showElement })}>
        <div className="flex min-w-0 grow flex-col gap-0.5">
          {element && showElement && (
            <button
              type="button"
              className="text-ui-fg hover:text-primary-700 dark:hover:text-primary-300 flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-sm font-semibold"
              title="Show it on the canvas as it was when the comment was written"
              onClick={handleShow}
            >
              <i className="fa-solid fa-crosshairs text-ui-fg-subtle text-[11px]" aria-hidden />
              <span className="truncate">{element.definition.label || element.id}</span>
            </button>
          )}
          {/* A sketch's thread is on a layer or object of the sketch, never in the space's document: not removed. */}
          {!element && !thread.sketchId && (
            <span
              className="text-ui-fg-subtle truncate text-sm"
              title="The element was removed, but the thread was kept"
            >
              “{thread.elementId}” · removed
            </span>
          )}
          {!element && thread.sketchId && showElement && (
            <span className="text-ui-fg truncate text-sm font-semibold">On a sketch’s page</span>
          )}
          <span className="text-ui-fg-subtle flex items-center gap-1 text-[11px]">
            <i className="fa-solid fa-display text-[9px]" aria-hidden />
            Seen on {contextLabel(thread.context)}
          </span>
        </div>
        {/* The status and the bin side by side, centred on each other: the bin's 24 px against the pill's 20. */}
        <span className="flex shrink-0 items-center gap-1">
          <span className={clsx('rounded px-1.5 py-0.5 text-[11px] leading-4 font-medium', STATUS_TONE[thread.status])}>
            {STATUS_LABEL[thread.status]}
          </span>
          {writable && canModerate && <ThreadDelete threadId={thread.id} />}
        </span>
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
            {...(thread.visibility === 'shared'
              ? { client: links.find(link => link.id === thread.linkId)?.label ?? 'the client' }
              : {})}
          />
        ))}
      </ul>
      {writable && <ThreadActions thread={thread} />}
    </li>
  );
};

export default CommentThreadCard;
