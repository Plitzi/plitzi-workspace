import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Icon from '@plitzi/plitzi-ui/Icon';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import ResourcesCdn from './components/ResourcesCdn';
import ResourceCdnForm from './Models/ResourceCdnForm';

import type { ResourceCdnFormValues } from './Models/ResourceCdnForm';

const Resources = () => {
  const { mutate } = useBuilderNetwork();
  const { showModal } = useModal();
  const { data, error, isLoading, mutate: mutateCdns } = useGraphQL('SpaceCdns');

  const [collapsedCache, setCollapsedCache] = useStorage<Record<string, boolean | undefined>>(
    'builder-state.resources.cdn.collapsedCache',
    {}
  );

  const handleChangeCollapse = useCallback(
    (id: string, isCollapsed: boolean) => setCollapsedCache(state => ({ ...state, [id]: isCollapsed })),
    [setCollapsedCache]
  );

  const handleClickAddCdn = useCallback(async () => {
    const response = await showModal<ResourceCdnFormValues>(
      <Modal.Header>
        <h4>New CDN provider</h4>
      </Modal.Header>,
      ({ onSubmit, onClose }) => (
        <Modal.Body>
          <ResourceCdnForm onSubmit={onSubmit} onClose={onClose} />
        </Modal.Body>
      )
    );

    if (!response) {
      return;
    }

    const { name, provider, endpoint, bucketName, region, domain } = response;
    const responseMutation = await mutate('SpaceAddCdn', {
      name,
      provider,
      endpoint,
      buckets: [{ bucketName, region, domain }]
    });
    if (!responseMutation.success) {
      return;
    }

    void mutateCdns();
  }, [mutate, mutateCdns, showModal]);

  const handleChange = useCallback(() => void mutateCdns(), [mutateCdns]);

  const handleRemove = useCallback(() => void mutateCdns(), [mutateCdns]);

  const cdns = data?.SpaceCdns.edges ?? [];

  return (
    <div className="flex w-full grow basis-0 flex-col gap-4 overflow-y-auto px-3 pt-2 pb-3">
      {!isLoading && cdns.length > 0 && (
        <PanelToolbar action={{ label: 'New CDN provider', onClick: () => void handleClickAddCdn() }}>
          <h3 className="text-ui-fg text-[13px] font-semibold">CDN providers</h3>
        </PanelToolbar>
      )}
      {error && !data && <ReadFailed what="The CDN providers" onRetry={mutateCdns} />}
      {data && cdns.length === 0 && (
        <EmptyState
          size="panel"
          icon="fa-solid fa-cloud-arrow-up"
          title="Nowhere to keep files yet"
          description="Connect a storage of yours once — an S3 or R2 bucket — and upload your images, videos and files to it from here. Until then, an image takes the address of any picture on the web."
          action={
            <Button size="sm" iconPlacement="before" onClick={handleClickAddCdn}>
              <Button.Icon icon="fa-solid fa-plus" />
              New CDN provider
            </Button>
          }
        />
      )}
      {!isLoading && (
        <div className="flex flex-col gap-4">
          {cdns.map(cdn => (
            <ResourcesCdn
              key={cdn.identifier}
              cdn={cdn}
              isCollapsed={collapsedCache[cdn.identifier] ?? true}
              onCollapse={handleChangeCollapse}
              onChange={handleChange}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}
      {isLoading && (
        <div className="flex grow flex-col items-center justify-center">
          <Icon icon="fa-solid fa-sync fa-spin fa-3x" title="Loading" />
        </div>
      )}
    </div>
  );
};

export default Resources;
