import clsx from 'clsx';
import { useCallback } from 'react';

import StatusBadge from '@pmodules/App/components/StatusBadge';
import { ENVIRONMENT_META } from '@pmodules/App/helpers/environments';
import { targetWhere } from '@pmodules/App/models/PublishSheet/helpers';

import { domainStanding } from '../../helpers';

import type { SpaceTarget } from '@plitzi/sdk-shared';

export type DomainRowProps = {
  target: SpaceTarget;
  onOpen: (domain: string) => void;
};

/** One domain of the list: its name, the environment it serves, where it is hosted and where it stands — it opens it. */
const DomainRow = ({ target, onOpen }: DomainRowProps) => {
  const standing = domainStanding(target);

  const handleOpen = useCallback(() => onOpen(target.domain), [onOpen, target.domain]);

  return (
    <li>
      <button
        type="button"
        className="hover:bg-ui-hover focus-visible:outline-primary-500 flex w-full items-center gap-3 px-5 py-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
        onClick={handleOpen}
      >
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="text-ui-fg truncate text-sm font-semibold">{target.domain}</span>
          <span className="text-ui-fg-subtle flex min-w-0 items-center gap-1.5 text-xs">
            <span
              aria-hidden
              className={clsx('size-1.5 shrink-0 rounded-full', ENVIRONMENT_META[target.environment].dot)}
            />
            <span className="truncate">
              {target.ownAddress
                ? 'Always your latest saved edits'
                : `${ENVIRONMENT_META[target.environment].label} · served by ${targetWhere(target)}`}
            </span>
          </span>
        </span>
        <StatusBadge tone={standing.tone}>{standing.label}</StatusBadge>
        <i className="fa-solid fa-chevron-right text-ui-fg-subtle text-xs" aria-hidden />
      </button>
    </li>
  );
};

export default DomainRow;
