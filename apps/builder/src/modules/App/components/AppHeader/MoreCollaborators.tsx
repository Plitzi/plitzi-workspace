import clsx from 'clsx';
import { useId } from 'react';

import { collaboratorTitle } from '@pmodules/Collaboration/CollaborationHelper';
import CollaboratorButton from '@pmodules/Collaboration/components/CollaboratorButton';

import HeaderPopover from './HeaderPopover';

import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';

export type MoreCollaboratorsProps = {
  /** Those on the space the stack does not draw: who the count is of. */
  hidden: SubscriptionCollaborator[];
  className: string;
};

/**
 * How many more are on the space than the header draws — the last of the stack — and, pressed, who they are: each by
 * name, an agent said as one, followed from there as from the stack. A count alone said someone was there and never who.
 */
const MoreCollaborators = ({ hidden, className }: MoreCollaboratorsProps) => {
  const id = useId();
  const more = hidden.length;

  return (
    <div className={clsx('relative z-0 -ml-1', className)}>
      <HeaderPopover
        id={`header-more-collaborators-${id}`}
        label={`${String(more)} more people on this space now`}
        align="end"
        triggerClassName="bg-ui-raised text-ui-fg-muted ring-ui-panel hover:text-ui-fg focus-visible:ring-primary-500 flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ring-2 outline-none"
        trigger={`+${String(more)}`}
      >
        {() => (
          <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto p-2">
            {hidden.map(collaborator => (
              <li key={collaborator.instanceId} className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-0.5">
                <CollaboratorButton collaborator={collaborator} />
                <span className="text-ui-fg min-w-0 truncate text-sm">{collaboratorTitle(collaborator)}</span>
              </li>
            ))}
          </ul>
        )}
      </HeaderPopover>
    </div>
  );
};

export default MoreCollaborators;
