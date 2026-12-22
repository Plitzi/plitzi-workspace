import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, use, useMemo, useState } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';

import ActionsContext from './ActionsContext';
import ActionForm from './components/ActionForm';
import ActionList from './components/ActionList';

import type { ActionDocument } from '@plitzi/sdk-shared';

const Actions = () => {
  const {
    actions,
    tasks,
    credentials,
    deployments,
    isLoading,
    error,
    addAction,
    updateAction,
    removeAction,
    runAction
  } = use(ActionsContext);
  const { showDialog } = useModal();
  // Kept, so the space's map can open one (`ContainerMap`); one that no longer exists opens nothing, and the list shows.
  const [editing, setEditingStored] = useStorage<string>('builder-state.actions.editing', '');
  const [isCreating, setIsCreating] = useState(false);

  const items = useMemo(() => Object.values(actions), [actions]);
  const action = editing ? (actions[editing] as (typeof actions)[string] | undefined) : undefined;
  const setEditing = useCallback((identifier?: string) => setEditingStored(identifier ?? ''), [setEditingStored]);
  const isEditing = isCreating || Boolean(action);

  const handleCreate = useCallback(() => {
    setEditing(undefined);
    setIsCreating(true);
  }, [setEditing]);

  const handleCancel = useCallback(() => {
    setEditing(undefined);
    setIsCreating(false);
  }, [setEditing]);

  const handleSubmit = useCallback(
    async (name: string, document: ActionDocument) => {
      const saved = action ? await updateAction(action.identifier, name, document) : await addAction(name, document);
      // A refused write answers nothing and reports itself with a toast — it never throws. Closing the editor on it
      // anyway discards the edits behind a modal the author watched close, which reads exactly like a save.
      if (!saved) {
        return;
      }

      handleCancel();
    },
    [action, updateAction, addAction, handleCancel]
  );

  const handleRemove = useCallback(
    async (identifier: string) => {
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>Remove action</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="px-3 py-2">
            <h4>Any step that runs this action will stop working. Remove it?</h4>
          </div>
        </Modal.Body>,
        confirmFooter('Remove', true),
        { size: 'sm' }
      );

      if (confirmed) {
        await removeAction(identifier);
      }
    },
    [showDialog, removeAction]
  );

  return (
    <>
      {isLoading && <ViewPage title="Actions" description="Loading actions…" />}
      {!isLoading && error && (
        <ViewPage title="Actions">
          <Notice tone="danger">{error}</Notice>
        </ViewPage>
      )}
      {!isLoading && !error && !isEditing && (
        <ActionList actions={items} onSelect={setEditing} onRemove={handleRemove} onCreate={handleCreate} />
      )}
      {!isLoading && !error && isEditing && (
        <ActionForm
          key={action?.identifier ?? 'new'}
          action={action}
          tasks={tasks}
          credentials={credentials}
          deployments={deployments}
          onRun={runAction}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
        />
      )}
    </>
  );
};

export default Actions;
