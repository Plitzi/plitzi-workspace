import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback, use, useMemo, useState } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import PlanNotice from '@pmodules/Space/components/PlanNotice';

import ConnectorForm from './components/ConnectorForm';
import ConnectorList from './components/ConnectorList';
import ConnectorsContext from './ConnectorsContext';

import type { ConnectorManifestDraft } from '@plitzi/sdk-shared';

const Connectors = () => {
  const { connectors, isLoading, error, addConnector, updateConnector, removeConnector } = use(ConnectorsContext);
  const { showDialog } = useModal();
  const [editing, setEditing] = useState<string | undefined>(undefined);
  const [isCreating, setIsCreating] = useState(false);

  const items = useMemo(() => Object.values(connectors), [connectors]);
  const connector = editing ? connectors[editing] : undefined;
  const isEditing = isCreating || Boolean(connector);

  const handleCreate = useCallback(() => {
    setEditing(undefined);
    setIsCreating(true);
  }, []);

  const handleCancel = useCallback(() => {
    setEditing(undefined);
    setIsCreating(false);
  }, []);

  const handleSubmit = useCallback(
    async (name: string, manifest: ConnectorManifestDraft) => {
      if (connector) {
        await updateConnector(connector.identifier, name, manifest);
      } else {
        await addConnector(name, manifest);
      }

      handleCancel();
    },
    [connector, updateConnector, addConnector, handleCancel]
  );

  const handleRemove = useCallback(
    async (identifier: string) => {
      // Removing a connector breaks every provider element pointing at it, and those elements live on published
      // pages — this is the one destructive action in the panel.
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>Remove connector</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="px-3 py-2">
            <h4>Any element that reads through this connector will stop showing data. Remove it?</h4>
          </div>
        </Modal.Body>,
        confirmFooter('Remove', true),
        { size: 'sm' }
      );

      if (confirmed) {
        await removeConnector(identifier);
      }
    },
    [showDialog, removeConnector]
  );

  return (
    // One child for the section's one grid row: the notice and the page beside it, as Functions holds them.
    <div className="flex min-h-0 grow basis-0 flex-col">
      <PlanNotice
        atPanelEdge
        capability="connectors"
        meanwhile="You can still edit the connectors the space already has."
      />
      {isLoading && <ViewPage title="Connectors" description="Loading connectors…" />}
      {!isLoading && error && (
        <ViewPage title="Connectors">
          <Notice tone="danger">{error}</Notice>
        </ViewPage>
      )}
      {!isLoading && !error && !isEditing && (
        <ConnectorList connectors={items} onSelect={setEditing} onRemove={handleRemove} onCreate={handleCreate} />
      )}
      {!isLoading && !error && isEditing && (
        <ConnectorForm
          key={connector?.identifier ?? 'new'}
          connector={connector}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
};

export default Connectors;
