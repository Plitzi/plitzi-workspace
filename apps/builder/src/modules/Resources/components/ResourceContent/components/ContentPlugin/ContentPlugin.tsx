import clsx from 'clsx';
import { useMemo } from 'react';

import { PLITZI_MARK_DATA_URL } from '@plitzi/sdk-shared/schema';
import { formatBytes } from '@pmodules/App/helpers/bytes';

export type ContentPluginProps = {
  className?: string;
  backgroundColor?: string;
  icon?: string;
  name?: string;
  version?: string;
  author?: string;
  size?: number;
  components?: string;
  isUploaded?: boolean;
};

const ContentPlugin = ({
  className = '',
  backgroundColor = '#4422ee',
  icon = PLITZI_MARK_DATA_URL,
  name = 'Plugin name',
  version = 'v0.0.0',
  author = 'Plitzi team',
  size = 0,
  components = 'No components',
  isUploaded = false
}: ContentPluginProps) => {
  const finalSize = useMemo(() => formatBytes(size), [size]);

  return (
    <div className={clsx('group m-2 flex flex-col gap-2 overflow-hidden', className)}>
      <div className="flex items-center gap-3">
        <div
          className="bg-ui-active flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor }}
        >
          <div className="bg-ui-panel flex items-center justify-center rounded-sm p-1">
            <img src={icon} alt="" className="h-6 w-6" />
          </div>
        </div>
        <div className="flex grow basis-0 flex-col font-bold">
          <div className="truncate">{name}</div>
          <div className="text-xs">{version}</div>
        </div>
      </div>
      <div className="inline-flex gap-1 text-sm">
        <div className="font-bold">Author:</div>
        <div className="truncate">{author}</div>
      </div>
      <div className="flex flex-col text-sm">
        <div className="font-bold">Components Availables:</div>
        <div className="truncate">{components}</div>
      </div>
      {!isUploaded && (
        <div className="inline-flex gap-1 text-xs">
          <div className="font-bold">Size:</div>
          <div className="truncate">{finalSize}</div>
        </div>
      )}
    </div>
  );
};

export default ContentPlugin;
