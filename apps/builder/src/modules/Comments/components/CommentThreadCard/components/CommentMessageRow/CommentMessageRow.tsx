import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { Fragment, use, useCallback, useState } from 'react';

import { formatTime } from '@pmodules/History/helpers';
import { agoShort } from '@pmodules/Notifications/helpers';

import CommentsContext from '../../../../CommentsContext';
import { bodySegments, writerOf } from '../../../../helpers';
import MentionChip from '../../../MentionChip';
import MentionTextArea from '../../../MentionTextArea';
import WriterMark from '../../../WriterMark';

import type { CommentMessage } from '@plitzi/sdk-shared/comments';

export type CommentMessageRowProps = {
  threadId: string;
  message: CommentMessage;
  mine: boolean;
  /** Whom the thread is shared with, by the link's name: none for a thread the team keeps. */
  client?: string;
};

/**
 * One message of a thread: who, when, what — changed or removed by who wrote it, and by nobody else. On a thread shared
 * with a client, a note of the team marked internal (the client never reads it), and the team's messages made one or
 * the client's again.
 */
const CommentMessageRow = ({ threadId, message, mine, client }: CommentMessageRowProps) => {
  const { edit, remove, writable, setMessageInternal } = use(CommentsContext);
  const internal = message.internal === true;
  const turnable = client !== undefined && writable && !message.guest;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.body);

  const handleEdit = useCallback(() => {
    setDraft(message.body);
    setEditing(true);
  }, [message.body]);

  const handleCancel = useCallback(() => setEditing(false), []);

  const handleDraft = useCallback((value: string) => setDraft(value), []);

  const handleSave = useCallback(async () => {
    if (await edit(threadId, message.id, draft)) {
      setEditing(false);
    }
  }, [draft, edit, message.id, threadId]);

  const handleRemove = useCallback(() => void remove(threadId, message.id), [message.id, remove, threadId]);

  const handleInternal = useCallback(
    () => void setMessageInternal(threadId, message.id, !internal),
    [internal, message.id, setMessageInternal, threadId]
  );

  return (
    <li
      className={clsx('flex gap-2', {
        '-mx-1.5 rounded-md bg-amber-50 px-1.5 py-1 dark:bg-amber-500/10': internal && client !== undefined
      })}
    >
      <WriterMark message={message} />
      <div className="flex min-w-0 grow flex-col gap-1">
        <span className="flex items-center gap-2 text-xs">
          <span className="text-ui-fg truncate font-medium">{writerOf(message)}</span>
          {internal && client !== undefined && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-100 px-1 text-[10px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
              title={`Only the team reads it: ${client} does not`}
            >
              <i className="fa-solid fa-lock text-[9px]" aria-hidden />
              Internal
            </span>
          )}
          <span className="text-ui-fg-subtle shrink-0 text-[11px]" title={formatTime(message.at)}>
            {agoShort(message.at)} ago
            {message.editedAt ? ' · edited' : ''}
          </span>
          {(turnable || (mine && writable)) && !editing && (
            <span className="ml-auto flex shrink-0 gap-0.5">
              {turnable && (
                <button
                  type="button"
                  aria-label={internal ? `Show it to ${client}` : 'Make it internal'}
                  title={
                    internal
                      ? `Show it to ${client}: they read it on their review link`
                      : 'Make it an internal note: only the team reads it'
                  }
                  className="text-ui-fg-subtle hover:text-ui-fg hover:bg-ui-hover flex size-5 cursor-pointer items-center justify-center rounded"
                  onClick={handleInternal}
                >
                  <i
                    className={clsx(internal ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash', 'text-[10px]')}
                    aria-hidden
                  />
                </button>
              )}
              {mine && (
                <>
                  <button
                    type="button"
                    aria-label="Edit"
                    title="Edit your message"
                    className="text-ui-fg-subtle hover:text-ui-fg hover:bg-ui-hover flex size-5 cursor-pointer items-center justify-center rounded"
                    onClick={handleEdit}
                  >
                    <i className="fa-solid fa-pen text-[10px]" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete"
                    title="Delete your message"
                    className="text-ui-fg-subtle hover:bg-ui-hover flex size-5 cursor-pointer items-center justify-center rounded hover:text-red-600 dark:hover:text-red-400"
                    onClick={handleRemove}
                  >
                    <i className="fa-regular fa-trash-can text-[10px]" aria-hidden />
                  </button>
                </>
              )}
            </span>
          )}
        </span>
        {!editing && (
          <p className="text-ui-fg text-xs break-words whitespace-pre-wrap">
            {bodySegments(message.body, message.mentions).map((segment, index) => (
              <Fragment key={index}>
                {segment.person && <MentionChip person={segment.person} text={segment.text} />}
                {!segment.person && segment.text}
              </Fragment>
            ))}
          </p>
        )}
        {editing && (
          <div className="flex flex-col gap-1">
            <MentionTextArea rows={2} value={draft} aria-label="Your message" onChange={handleDraft} />
            <span className="flex justify-end gap-1">
              <Button size="xs" intent="secondary" onClick={handleCancel}>
                Cancel
              </Button>
              <Button size="xs" disabled={!draft.trim()} onClick={handleSave}>
                Save
              </Button>
            </span>
          </div>
        )}
      </div>
    </li>
  );
};

export default CommentMessageRow;
