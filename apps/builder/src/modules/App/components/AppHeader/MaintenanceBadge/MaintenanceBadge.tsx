import { memo } from 'react';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { maintenanceWords } from './helpers';

export type MaintenanceBadgeProps = {
  /** Opens where it is ended — given to whoever may publish, who alone may end it. */
  onOpen?: () => void;
};

/**
 * Which environments of the space are under maintenance, in the header, for as long as one is: the builder still
 * draws every page as it was, so nothing else on screen says that the space's visitors see none of them. Read from the
 * same query the Publish sheet's Maintenance tab reads, so beginning or ending one there changes it here.
 */
const MaintenanceBadge = ({ onOpen }: MaintenanceBadgeProps) => {
  const { data: entries = [] } = useGraphQL('SpaceMaintenance', data => data?.SpaceMaintenance, undefined, {
    revalidateOnMount: true
  });
  const words = maintenanceWords(entries);
  if (!words) {
    return null;
  }

  return (
    <>
      {!onOpen && (
        <span
          id="header-maintenance"
          className="flex h-8 shrink-0 items-center gap-1.5 self-center rounded-lg border border-amber-500/50 bg-amber-500/10 px-2.5 text-xs font-medium whitespace-nowrap text-amber-800 dark:text-amber-300"
          title={words.title}
        >
          <i className="fa-solid fa-person-digging text-[11px]" />
          {words.label}
        </span>
      )}
      {onOpen && (
        <button
          id="header-maintenance"
          type="button"
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 self-center rounded-lg border border-amber-500/50 bg-amber-500/10 px-2.5 text-xs font-medium whitespace-nowrap text-amber-800 outline-none hover:bg-amber-500/20 focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-amber-300"
          title={`${words.title}\nOpens the Publish sheet's Maintenance tab, to end it.`}
          onClick={onOpen}
        >
          <i className="fa-solid fa-person-digging text-[11px]" />
          {words.label}
        </button>
      )}
    </>
  );
};

export default memo(MaintenanceBadge);
