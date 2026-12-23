import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import useDragElement from '@pmodules/Elements/hooks/useDragElement';
import { ResourcesListContext } from '@pmodules/Resources/components/ResourcesList/ResourcesListProvider';

import ResourceActions from '../../ResourceActions';
import ResourceLoading from '../../ResourceLoading';

import type { DragEvent, MouseEvent } from 'react';

export type ResourceMediaProps = {
  className?: string;
  id: string;
  type: 'image' | 'video';
  src: string;
  title?: string;
  removing?: boolean;
  directoryName?: string;
  isLoading?: boolean;
  onClick?: () => void;
  onRemove?: (e: MouseEvent) => void;
};

const ResourceMedia = ({
  className,
  id,
  type,
  title,
  src,
  removing = false,
  directoryName = '',
  isLoading = false,
  onClick,
  onRemove
}: ResourceMediaProps) => {
  const { onDragStart } = useDragElement({ type, attributes: { src } });
  const [isDragging, setIsDragging] = useState(false);
  const { setDraggingFile } = use(ResourcesListContext);

  const handleDragStart = useCallback(
    (e: DragEvent) => {
      onDragStart(e);
      setDraggingFile({ id, type, directoryName });
      setIsDragging(true);
    },
    [directoryName, id, onDragStart, setDraggingFile, type]
  );

  const handleDragEnd = useCallback(() => setIsDragging(false), []);

  return (
    <div
      role="presentation"
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      draggable={!isLoading}
      className={clsx(
        'group border-ui-line-strong relative flex cursor-grab overflow-hidden rounded-md border select-none',
        { 'w-full': type === 'image', 'min-h-20': type === 'video' },
        className
      )}
      onClick={onClick}
    >
      {type === 'image' && (
        <img draggable={false} src={src} alt={title} className="h-auto w-full object-cover" title={title} />
      )}
      {type === 'video' && (
        <video draggable={false} src={src} muted className="h-auto w-full object-cover" title={title} />
      )}
      {!isDragging && <ResourceActions onDetails={onClick} onRemove={onRemove} />}
      {(isLoading || removing) && <ResourceLoading />}
    </div>
  );
};

export default ResourceMedia;
