import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { use, useCallback, useState } from 'react';

import CommentsContext from '../../../../CommentsContext';
import MentionTextArea from '../../../MentionTextArea';
import ThreadAssignee from '../ThreadAssignee';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadActionsProps = { thread: CommentThread };

/**
 * What the reader does with a thread: answer it, resolve or reopen it — Resolve its main action once it was addressed —
 * give it to someone, and delete it whole when it is theirs, or they may tidy the space.
 */
const ThreadActions = ({ thread }: ThreadActionsProps) => {
  const { viewerId, canModerate, reply, setStatus, deleteThread } = use(CommentsContext);
  const { showDialog } = useModal();
  const [answer, setAnswer] = useState('');
  const [sending, setSending] = useState(false);
  const resolved = thread.status === 'resolved';
  const addressed = thread.status === 'addressed';
  const ownsIt = viewerId !== null && thread.messages.at(0)?.author.userId === viewerId;

  const handleAnswer = useCallback((value: string) => setAnswer(value), []);

  const handleReply = useCallback(async () => {
    setSending(true);
    if (await reply(thread.id, answer)) {
      setAnswer('');
    }

    setSending(false);
  }, [answer, reply, thread.id]);

  const handleStatus = useCallback(
    () => void setStatus(thread.id, resolved ? 'open' : 'resolved'),
    [resolved, setStatus, thread.id]
  );

  const handleDelete = useCallback(async () => {
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Delete this thread?</h4>
      </Modal.Header>,
      <Modal.Body>
        <p>
          Every message of it goes, for everyone, and it cannot be brought back. Resolve it instead to keep it among the
          resolved ones.
        </p>
      </Modal.Body>,
      undefined,
      { size: 'sm' },
      true
    );
    if (confirmed) {
      await deleteThread(thread.id);
    }
  }, [deleteThread, showDialog, thread.id]);

  const handleDeleteClick = useCallback(() => void handleDelete(), [handleDelete]);

  return (
    <>
      {!resolved && (
        <MentionTextArea rows={1} placeholder="Reply" aria-label="Reply" value={answer} onChange={handleAnswer} />
      )}
      <span className="flex items-center justify-end gap-1">
        <ThreadAssignee thread={thread} />
        {(ownsIt || canModerate) && (
          <button
            type="button"
            className="text-ui-fg-subtle cursor-pointer px-1 text-[11px] whitespace-nowrap hover:text-red-600 dark:hover:text-red-400"
            title="Delete the whole thread"
            onClick={handleDeleteClick}
          >
            Delete thread
          </button>
        )}
        {addressed && (
          <Button size="xs" onClick={handleStatus}>
            Resolve
          </Button>
        )}
        {!addressed && (
          <Button size="xs" intent="secondary" onClick={handleStatus}>
            {resolved ? 'Reopen' : 'Resolve'}
          </Button>
        )}
        {!resolved && (
          <Button
            size="xs"
            intent={addressed ? 'secondary' : undefined}
            disabled={sending || !answer.trim()}
            onClick={handleReply}
          >
            Reply
          </Button>
        )}
      </span>
    </>
  );
};

export default ThreadActions;
