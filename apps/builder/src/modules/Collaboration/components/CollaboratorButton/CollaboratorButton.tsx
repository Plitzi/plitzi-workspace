import clsx from 'clsx';
import { use, useCallback } from 'react';

import { collaboratorTitle } from '@pmodules/Collaboration/CollaborationHelper';
import CollaboratorAvatar from '@pmodules/Collaboration/components/CollaboratorAvatar';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';

export type CollaboratorButtonProps = { collaborator: SubscriptionCollaborator };

/**
 * A collaborator in the header: pressed, the builder follows them — to the page they have open, their cursor on it,
 * and on as they work — and pressed again, stops. Followed, it says so on the builder's own colour, legible whatever
 * theirs is, in words where the bar has room for them: the canvas's own bar always names who — the avatar keeps its one edge, nothing drawn round it — and the others step back.
 */
const CollaboratorButton = ({ collaborator }: CollaboratorButtonProps) => {
  const { follow, following } = use(CollaboratorPlacesContext);
  const {
    color,
    instanceId,
    agent,
    user: { firstName, surName }
  } = collaborator;
  const title = collaboratorTitle(collaborator);
  const followed = following === instanceId;

  const handleClick = useCallback(() => follow(instanceId), [follow, instanceId]);

  return (
    <button
      type="button"
      className={clsx(
        'focus-visible:ring-primary-500 flex cursor-pointer items-center rounded-full transition-opacity outline-none focus-visible:ring-2',
        {
          'bg-primary-500/20 gap-1.5 pr-2.5': followed,
          'opacity-50 hover:opacity-100': following !== undefined && !followed
        }
      )}
      aria-label={followed ? `Stop following ${title}` : `Follow ${title}`}
      aria-pressed={followed}
      onClick={handleClick}
    >
      <CollaboratorAvatar
        color={color}
        firstName={firstName}
        surName={surName}
        agent={agent !== undefined}
        title={followed ? `Following ${title}. Click to stop (Esc)` : `${title} — follow them`}
      />
      {followed && (
        <span className="text-primary-700 dark:text-primary-200 flex items-center gap-1 text-xs font-semibold whitespace-nowrap">
          <i className="fa-solid fa-eye text-[10px]" />
          <span className="hidden min-[1920px]:inline">Following</span>
        </span>
      )}
    </button>
  );
};

export default CollaboratorButton;
