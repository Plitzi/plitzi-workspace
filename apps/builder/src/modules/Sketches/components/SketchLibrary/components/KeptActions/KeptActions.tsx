import { useCallback } from 'react';

import { UNDO_KEYS } from '../../../../helpers/keys';

export type KeptActionsProps = {
  id: string;
  name: string;
  onCopyCode: (id: string) => void;
  onDelete: (id: string) => void;
};

/** A kept block's own buttons on its tile: its code copied, to paste in another sketch's library, or let go. */
const KeptActions = ({ id, name, onCopyCode, onDelete }: KeptActionsProps) => {
  const handleCopy = useCallback(() => onCopyCode(id), [id, onCopyCode]);

  const handleDelete = useCallback(() => onDelete(id), [id, onDelete]);

  return (
    <div className="absolute top-2.5 right-2.5 flex gap-1 opacity-0 group-hover/tile:opacity-100 focus-within:opacity-100">
      <button
        type="button"
        aria-label={`Copy the code of ${name}`}
        title="Copy its code, to paste it in the library of another sketch in any space"
        className="bg-ui-panel text-ui-fg-muted hover:text-ui-fg flex size-6 cursor-pointer items-center justify-center rounded-md text-xs shadow-sm"
        onClick={handleCopy}
      >
        <i className="fa-regular fa-copy" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Delete ${name} from the library`}
        title={`Delete it from this sketch's library. ${UNDO_KEYS} brings it back`}
        className="bg-ui-panel text-ui-fg-muted flex size-6 cursor-pointer items-center justify-center rounded-md text-xs shadow-sm hover:text-red-600 dark:hover:text-red-400"
        onClick={handleDelete}
      >
        <i className="fa-regular fa-trash-can" aria-hidden />
      </button>
    </div>
  );
};

export default KeptActions;
