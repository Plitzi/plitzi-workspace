import RowAction from '@pmodules/App/components/RowAction';

import type { MouseEvent } from 'react';

export type ResourceActionsProps = { onDetails?: () => void; onRemove?: (e: MouseEvent) => void };

/** What a file's card offers, in its corner under the pointer or with the keyboard in it: the picture stays in sight. */
const ResourceActions = ({ onDetails, onRemove }: ResourceActionsProps) => (
  <div
    role="presentation"
    className="border-ui-line bg-ui-panel absolute top-1 right-1 flex rounded-md border opacity-0 shadow-sm group-focus-within:opacity-100 group-hover:opacity-100"
    onClick={event => event.stopPropagation()}
  >
    {onDetails && <RowAction icon="fa-solid fa-circle-info" title="Details" onClick={onDetails} />}
    <RowAction danger icon="fa-regular fa-trash-can" title="Delete" onClick={onRemove} />
  </div>
);

export default ResourceActions;
