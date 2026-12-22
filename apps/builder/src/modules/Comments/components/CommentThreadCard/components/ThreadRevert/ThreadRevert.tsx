import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import CommentsContext from '../../../../CommentsContext';
import { refusalOf, revertedMessage } from '../../../../helpers';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadRevertProps = { thread: CommentThread };

/**
 * Undoes what was done for a thread — every element its changes touched as it was before them, what they added taken
 * out — once the person confirms it; the server refuses when those elements were changed again since.
 */
const ThreadRevert = ({ thread }: ThreadRevertProps) => {
  const { mutate } = useBuilderNetwork();
  const { eventBridge } = use(EventBridgeContext);
  const { addToast } = useToast();
  const { showDialog } = useModal();
  const { replaceThread } = use(CommentsContext);
  const [busy, setBusy] = useState(false);
  const count = thread.changesMade ?? 0;

  const handleRevert = useCallback(async () => {
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Undo what was done for this comment?</h4>
      </Modal.Header>,
      <Modal.Body>
        <p>
          The {count === 1 ? 'change' : `${String(count)} changes`} made for it are undone in one step. Each element
          goes back to how it was, and anything added is removed. The thread is reopened.
        </p>
      </Modal.Body>,
      confirmFooter('Undo the changes', true, 'primary'),
      { size: 'sm' }
    );
    if (!confirmed) {
      return;
    }

    setBusy(true);
    const answer = await mutate('SpaceCommentRevert', { threadId: thread.id }, true);
    setBusy(false);
    if (!answer.result) {
      addToast(refusalOf(answer.error) ?? 'Its changes could not be undone.', {
        appeareance: 'error',
        autoDismiss: true,
        placement: 'top-right'
      });

      return;
    }

    await eventBridge.emit('main', 'schemaUpdate', answer.result.schema, true);
    replaceThread(answer.result.thread);
    addToast(revertedMessage(answer.result), { appeareance: 'success', autoDismiss: true, placement: 'top-right' });
  }, [addToast, count, eventBridge, mutate, replaceThread, showDialog, thread.id]);

  const handleClick = useCallback(() => void handleRevert(), [handleRevert]);

  if (count === 0) {
    return null;
  }

  return (
    <button
      type="button"
      className="bg-ui-raised text-ui-fg-muted hover:text-ui-fg cursor-pointer rounded px-1.5 py-0.5 text-[11px] disabled:cursor-default"
      disabled={busy}
      title="Undo the changes made for this comment"
      onClick={handleClick}
    >
      <i className="fa-solid fa-rotate-left mr-1" aria-hidden />
      Undo its {count === 1 ? 'change' : `${String(count)} changes`}
    </button>
  );
};

export default ThreadRevert;
