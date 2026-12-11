import { useCallback, useState } from 'react';

import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import useRestoreElement from '../../hooks/useRestoreElement';

export type RestoreButtonProps = {
  /** The change it is restored from: the element comes back as it was just before it. */
  seq: number;
  elementId: string;
};

/** Gives an element back how it was before a change — offered to whoever may edit the space, nobody else. */
const RestoreButton = ({ seq, elementId }: RestoreButtonProps) => {
  const { may } = useSpaceAccess();
  const restore = useRestoreElement();
  const [busy, setBusy] = useState(false);

  const handleClick = useCallback(async () => {
    setBusy(true);
    try {
      await restore(seq, elementId);
    } finally {
      setBusy(false);
    }
  }, [elementId, restore, seq]);

  if (!may('spaceUpdate')) {
    return null;
  }

  return (
    <button
      type="button"
      className="text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg focus-visible:ring-primary-500 ml-auto shrink-0 cursor-pointer rounded px-1 text-[11px] focus:outline-none focus-visible:ring-1 disabled:cursor-wait disabled:opacity-50"
      title="Restore it as it was before this change"
      aria-label={`Restore “${elementId}” as it was before this change`}
      disabled={busy}
      onClick={handleClick}
    >
      <i className="fa-solid fa-clock-rotate-left" aria-hidden />
    </button>
  );
};

export default RestoreButton;
