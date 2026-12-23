import Heading from '@plitzi/plitzi-ui/Heading';
import Icon from '@plitzi/plitzi-ui/Icon';
import Input from '@plitzi/plitzi-ui/Input';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useState, use, useCallback } from 'react';

import { PluginsContext } from '@plitzi/sdk-shared/plugins/react';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { useConfirm } from '@plitzi/sdk-style/builder';
import CopyButton from '@pmodules/App/components/CopyButton';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { mainPluginOf, pluginUsage } from '../../helpers';
import ResourceContent from '../ResourceContent';
import PluginInUse from './components/PluginInUse';
import ResourceFile from './subTypes/ResourceFile';
import ResourceMedia from './subTypes/ResourceMedia';
import ResourcePlugin from './subTypes/ResourcePlugin/ResourcePlugin';
import ResourceSnippet from './subTypes/ResourceSnippet';

import type { PluginManifest, ResourceType as TResourceType } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

export type ResourceProps = {
  className?: string;
  id: string;
  cdnIdentifier: string;
  bucketIdentifier: string;
  type?: TResourceType;
  src?: string;
  title?: string;
  metadata?: PluginManifest;
  directoryName?: string;
  isLoading?: boolean;
  onRemove?: (id: string) => void;
};

const Resource = ({
  className = '',
  id,
  cdnIdentifier,
  bucketIdentifier,
  type = 'image',
  src = '',
  title = '',
  metadata,
  directoryName = '',
  isLoading = false,
  onRemove
}: ResourceProps) => {
  const { mutate } = useBuilderNetwork();
  const { plugins } = use(PluginsContext);
  // Read when a removal is asked for, not subscribed to: every card in the list would re-render on every edit.
  const getSchemaFlat = useBuilderStoreGetter('schema.flat');
  const { showModal } = useModal();
  const confirm = useConfirm();
  const [removing, setRemoving] = useState(false);

  const handleClick = useCallback(() => {
    void showModal(
      <Modal.Header size="sm" alignItems="center">
        <h4 className="font-bold">Resource details</h4>
      </Modal.Header>,
      <Modal.Body direction="row" gap={4} size="sm">
        <div className="flex">
          <div className="flex flex-col">
            <Heading as="h5" className="mb-1">
              Preview
            </Heading>
            <div className="group border-ui-line-strong relative rounded-sm border p-1">
              <ResourceContent className="h-24 w-24 rounded-sm" type={type} src={src} title={title} />
              {(type === 'image' || type === 'video') && (
                <a
                  target="_blank"
                  href={src}
                  rel="noreferrer"
                  title="Open in a new tab"
                  aria-label="Open in a new tab"
                  className="absolute top-2 right-2 rounded-sm opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <Icon
                    icon="fa-solid fa-arrow-up-right-from-square"
                    className="bg-ui-raised rounded-sm p-1"
                    size="custom"
                  />
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="flex grow basis-0 flex-col overflow-hidden">
          <Heading as="h5" className="mb-1">
            Information
          </Heading>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <Heading as="h6" className="w-12.5 text-end font-bold">
                Title:
              </Heading>
              <div className="truncate text-xs" title={title}>
                {title}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Heading as="h6" className="w-12.5 text-end font-bold">
                Type:
              </Heading>
              <div className="text-xs">{type}</div>
            </div>
            <div className="flex items-center gap-2">
              <Heading as="h6" className="w-12.5 text-end font-bold">
                Url:
              </Heading>
              <Input value={src} size="xs" className="grow basis-0" readOnly />
              <CopyButton value={src} label="Copy URL" />
            </div>
          </div>
        </div>
      </Modal.Body>,
      undefined,
      { className: { card: 'min-w-[500px]' } }
    );
  }, [showModal, src, title, type]);

  const handleClickRemove = useCallback(
    async (e: MouseEvent) => {
      e.stopPropagation();
      const plugin = type === 'plugin' && metadata ? mainPluginOf(plugins, metadata.root) : undefined;
      const usage = plugin ? pluginUsage(getSchemaFlat(), plugin) : [];
      const response = await confirm({
        title: `Delete “${title}”?`,
        body: <PluginInUse usage={usage} />,
        action: 'Delete'
      });

      if (response) {
        setRemoving(true);
        await mutate('SpaceRemoveResource', { identifier: id, cdnIdentifier, bucketIdentifier });
        setRemoving(false);
        onRemove?.(id);
      }
    },
    [title, type, metadata, plugins, getSchemaFlat, confirm, id, mutate, cdnIdentifier, bucketIdentifier, onRemove]
  );

  const sharedProps = {
    className,
    id,
    cdnIdentifier,
    title,
    removing,
    directoryName,
    isLoading,
    onClick: handleClick,
    onRemove: handleClickRemove
  };

  switch (type) {
    case 'snippet':
      return <ResourceSnippet {...sharedProps} src={src} />;

    case 'image':
    case 'video':
      return <ResourceMedia {...sharedProps} type={type} src={src} />;

    case 'plugin':
      return <ResourcePlugin {...sharedProps} src={src} metadata={metadata} />;

    default:
      return <ResourceFile {...sharedProps} type={type} />;
  }
};

export default Resource;
