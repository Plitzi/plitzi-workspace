import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import ActivityRefreshContext from '../ActivityRefreshContext';
import { restoredMessage, restoreRefusalOf } from '../helpers';

/**
 * Gives an element back how it was just before a change, through the server — where the history is, and where the
 * result is held to the same integrity as every save. When its parent is gone too, it asks before bringing the
 * ancestors back. The schema it answers is applied as a change that already happened on the server, so the save queue
 * does not send it back; the other editors receive it as a schema update.
 */
const useRestoreElement = () => {
  const { mutate } = useBuilderNetwork();
  const { eventBridge } = use(EventBridgeContext);
  const { addToast } = useToast();
  const { showDialog } = useModal();
  const refresh = use(ActivityRefreshContext);

  return useCallback(
    async (seq: number, elementId: string) => {
      const ask = (withAncestors: boolean) => mutate('SpaceRestoreElement', { seq, elementId, withAncestors }, true);

      let response = await ask(false);
      const first = response.success ? undefined : restoreRefusalOf(response.error);
      if (first?.reason === 'ancestors-missing' && first.missing.length > 0) {
        const confirmed = await showDialog(
          <Modal.Header>
            <h4>Restore its parents too?</h4>
          </Modal.Header>,
          <Modal.Body>
            <p>
              “{elementId}” was inside {first.missing.map(id => `“${id}”`).join(', ')}, which{' '}
              {first.missing.length === 1 ? 'is' : 'are'} gone too. They will come back with it, without the other
              elements they held.
            </p>
          </Modal.Body>,
          confirmFooter('Restore', true, 'primary'),
          { size: 'sm' }
        );
        if (!confirmed) {
          return;
        }

        response = await ask(true);
      }

      if (!response.result) {
        const refusal = restoreRefusalOf(response.error);
        addToast(refusal?.message ?? `“${elementId}” could not be restored.`, {
          appeareance: 'error',
          autoDismiss: true,
          placement: 'top-right'
        });

        return;
      }

      await eventBridge.emit('main', 'schemaUpdate', response.result.schema, true);
      refresh();
      addToast(restoredMessage(elementId, response.result), {
        appeareance: response.result.skipped.length > 0 ? 'warning' : 'success',
        autoDismiss: true,
        placement: 'top-right'
      });
    },
    [addToast, eventBridge, mutate, refresh, showDialog]
  );
};

export default useRestoreElement;
