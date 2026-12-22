import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import ActivityRefreshContext from '../ActivityRefreshContext';
import { restoreRefusalOf, rolledBackMessage } from '../helpers';

/** Where the draft goes back to: how it stood right after a change, or a snapshot of an environment. */
export type RollbackTo = { seq: number; label: string } | { environment: string; revision: number; label: string };

/**
 * Rolls the draft back once the person confirms it: its schema and style in one save, a rollback in the activity,
 * undone by rolling back to the change before it. The space comes back to every builder by its channel.
 */
const useRollbackDraft = () => {
  const { mutate } = useBuilderNetwork();
  const { addToast } = useToast();
  const { showDialog } = useModal();
  const refresh = use(ActivityRefreshContext);

  return useCallback(
    async (to: RollbackTo) => {
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>Roll the draft back to {to.label}?</h4>
        </Modal.Header>,
        <Modal.Body>
          <p>
            Its pages, components and styles go back to how they were then, in one change. Nothing is lost: to undo it,
            roll back to the change before it in the Activity. You will not be able to undo your earlier edits with the
            Undo button.
          </p>
        </Modal.Body>,
        confirmFooter('Roll back', true, 'primary'),
        { size: 'sm' }
      );
      if (!confirmed) {
        return;
      }

      const { label: _label, ...target } = to;
      const answer = await mutate('SpaceRollbackDraft', target, true);
      if (!answer.result) {
        addToast(restoreRefusalOf(answer.error)?.message ?? 'The draft could not be rolled back.', {
          appeareance: 'error',
          autoDismiss: true,
          placement: 'top-right'
        });

        return;
      }

      refresh();
      addToast(rolledBackMessage(to.label, answer.result), {
        appeareance: 'success',
        autoDismiss: true,
        placement: 'top-right'
      });
    },
    [addToast, mutate, refresh, showDialog]
  );
};

export default useRollbackDraft;
