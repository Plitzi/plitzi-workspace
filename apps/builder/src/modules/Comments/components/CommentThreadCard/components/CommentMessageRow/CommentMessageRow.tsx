import Button from '@plitzi/plitzi-ui/Button';
import { Fragment, use, useCallback, useState } from 'react';

import { formatTime } from '@pmodules/History/helpers';
import { agoShort } from '@pmodules/Notifications/helpers';

import CommentsContext from '../../../../CommentsContext';
import { bodySegments, writerOf } from '../../../../helpers';
import MentionTextArea from '../../../MentionTextArea';
import WriterMark from '../../../WriterMark';

import type { CommentMessage } from '@plitzi/sdk-shared/comments';

export type CommentMessageRowProps = { threadId: string; message: CommentMessage; mine: boolean };

/** One message of a thread: who, when, what — changed or removed by who wrote it, and by nobody else. */
const CommentMessageRow = ({ threadId, message, mine }: CommentMessageRowProps) => {
  const { edit, remove, writable } = use(CommentsContext);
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

  return (
    <li className="flex gap-2">
      <WriterMark message={message} />
      <div className="flex min-w-0 grow flex-col gap-1">
        <span className="flex items-center gap-2 text-xs">
          <span className="text-ui-fg truncate font-medium">{writerOf(message)}</span>
          <span className="text-ui-fg-subtle shrink-0 text-[11px]" title={formatTime(message.at)}>
            {agoShort(message.at)} ago
            {message.editedAt ? ' · edited' : ''}
          </span>
          {mine && writable && !editing && (
            <span className="ml-auto flex shrink-0 gap-0.5">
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
            </span>
          )}
        </span>
        {!editing && (
          <p className="text-ui-fg text-xs break-words whitespace-pre-wrap">
            {bodySegments(message.body, message.mentions).map((segment, index) => (
              <Fragment key={index}>
                {segment.person && (
                  <span className="text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-400/10 rounded px-0.5 font-medium">
                    {segment.text}
                  </span>
                )}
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
