import Button from '@plitzi/plitzi-ui/Button';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import { formatTime, MUTED } from '@pmodules/History/helpers';

import CommentsContext from '../../../../CommentsContext';
import { writerOf } from '../../../../helpers';

import type { CommentMessage } from '@plitzi/sdk-shared/comments';

export type CommentMessageRowProps = { threadId: string; message: CommentMessage; mine: boolean };

/** One message of a thread: who, when, what — changed or removed by who wrote it, and by nobody else. */
const CommentMessageRow = ({ threadId, message, mine }: CommentMessageRowProps) => {
  const { edit, remove } = use(CommentsContext);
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
    <li className="flex flex-col gap-1">
      <span className="flex items-baseline gap-2 text-xs">
        <span className="text-ui-fg font-medium">{writerOf(message)}</span>
        <span className={clsx('text-[11px]', MUTED)} title={formatTime(message.at)}>
          {formatTime(message.at)}
          {message.editedAt ? ' · edited' : ''}
        </span>
        {mine && !editing && (
          <span className="ml-auto flex gap-1">
            <button
              type="button"
              className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer text-[11px]"
              onClick={handleEdit}
            >
              Edit
            </button>
            <button
              type="button"
              className="text-ui-fg-subtle cursor-pointer text-[11px] hover:text-red-600 dark:hover:text-red-400"
              onClick={handleRemove}
            >
              Delete
            </button>
          </span>
        )}
      </span>
      {!editing && <p className="text-ui-fg text-xs break-words whitespace-pre-wrap">{message.body}</p>}
      {editing && (
        <div className="flex flex-col gap-1">
          <TextArea size="sm" rows={2} value={draft} aria-label="Your message" onChange={handleDraft} />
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
    </li>
  );
};

export default CommentMessageRow;
