import { use, useCallback } from 'react';

import { useConfirm } from '@plitzi/sdk-style/builder';

import CommentsContext from '../../../../CommentsContext';

export type ThreadDeleteProps = { threadId: string };

/** Deletes a whole thread, once the person confirms it — for who may moderate the space's comments. */
const ThreadDelete = ({ threadId }: ThreadDeleteProps) => {
  const { deleteThread } = use(CommentsContext);
  const confirm = useConfirm();

  const handleDelete = useCallback(async () => {
    const confirmed = await confirm({
      title: 'Delete this thread?',
      body: 'All its messages are deleted for everyone, and this cannot be undone. To keep it, resolve it instead.',
      action: 'Delete'
    });
    if (confirmed) {
      await deleteThread(threadId);
    }
  }, [deleteThread, confirm, threadId]);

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
