import clsx from 'clsx';

import ResourceContent from '../../../ResourceContent';
import ResourceActions from '../../ResourceActions';
import ResourceLoading from '../../ResourceLoading';

import type { PluginManifest } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

export type ResourcePluginProps = {
  className?: string;
  id: string;
  src: string;
  metadata?: PluginManifest;
  removing?: boolean;
  isLoading?: boolean;
  onRemove?: (e: MouseEvent) => void;
};

const ResourcePlugin = ({
  className = '',
  metadata,
  removing = false,
  isLoading = false,
  onRemove
}: ResourcePluginProps) => (
  <div
    className={clsx(
      'group border-ui-line-strong relative flex w-full overflow-hidden rounded-md border select-none [column-span:all]',
      className
    )}
  >
    <ResourceContent className={className} type="plugin" metadata={metadata} isUploaded />
    <ResourceActions onRemove={onRemove} />
    {(isLoading || removing) && <ResourceLoading />}
  </div>
);

export default ResourcePlugin;
