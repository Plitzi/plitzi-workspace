import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { use, useCallback } from 'react';

import CommentsContext from '../../../../CommentsContext';

export type ThreadDeleteProps = { threadId: string };

/** Deletes a whole thread, once the person confirms it — for who may moderate the space's comments. */
const ThreadDelete = ({ threadId }: ThreadDeleteProps) => {
  const { deleteThread } = use(CommentsContext);
  const { showDialog } = useModal();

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
      await deleteThread(threadId);
    }
  }, [deleteThread, showDialog, threadId]);

  const handleClick = useCallback(() => void handleDelete(), [handleDelete]);

  return (
    <button
      type="button"
      aria-label="Delete thread"
      title="Delete the whole thread, for everyone"
      className="text-ui-fg-subtle hover:bg-ui-hover flex size-6 shrink-0 cursor-pointer items-center justify-center rounded hover:text-red-600 dark:hover:text-red-400"
      onClick={handleClick}
    >
      <i className="fa-regular fa-trash-can text-[11px]" aria-hidden />
    </button>
  );
};

export default ThreadDelete;
