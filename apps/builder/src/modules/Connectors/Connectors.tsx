import { useCallback, use, useMemo, useState } from 'react';

import { useConfirm } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import PlanNotice from '@pmodules/Space/components/PlanNotice';

import ConnectorForm from './components/ConnectorForm';
import ConnectorList from './components/ConnectorList';
import ConnectorsContext from './ConnectorsContext';

import type { ConnectorManifestDraft } from '@plitzi/sdk-shared';

const Connectors = () => {
  const { connectors, isLoading, error, addConnector, updateConnector, removeConnector } = use(ConnectorsContext);
  const confirm = useConfirm();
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
      const saved = connector
        ? await updateConnector(connector.identifier, name, manifest)
        : await addConnector(name, manifest);
      // Refused, it answers nothing and a toast says why: the form stays, with everything typed in it.
      if (saved) {
        handleCancel();
      }
    },
    [connector, updateConnector, addConnector, handleCancel]
  );

  const handleRemove = useCallback(
    async (identifier: string) => {
      // Removing a connector breaks every provider element pointing at it, and those elements live on published
      // pages — this is the one destructive action in the panel.
      const confirmed = await confirm({
        title: `Delete “${identifier}”?`,
        body: 'Any element that reads through this connector will stop showing data.',
        action: 'Delete'
      });

      if (confirmed) {
        await removeConnector(identifier);
      }
    },
    [confirm, removeConnector]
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
