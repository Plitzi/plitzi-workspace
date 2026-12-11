import Icon from '@plitzi/plitzi-ui/Icon';
import clsx from 'clsx';

import { eventIcon, eventLabel, formatTime, MUTED } from '../../helpers';
import ThreadLink from '../ThreadLink';

import type { ActivityEvent } from '../../helpers';

export type ActivityEventRowProps = { event: ActivityEvent };

/**
 * A row of the activity that is not a save: a version that went out — published, or deployed to a CDN — by whoever did
 * it, an access given or taken (its line names who), or a server action that failed or was refused, in the colour of
 * what broke.
 */
const ActivityEventRow = ({ event }: ActivityEventRowProps) => {
  const failed = event.kind === 'action';

  return (
    <li className="border-ui-line flex items-start gap-2 border-b px-3 py-2 text-xs">
      <Icon
        icon={eventIcon(event)}
        intent="custom"
        className={clsx('mt-0.5 w-3.5 shrink-0 text-center text-[11px]', {
          'text-red-600 dark:text-red-400': failed,
          'text-sky-600 dark:text-sky-400': event.kind === 'access',
          'text-primary-600 dark:text-primary-300': event.kind === 'comment',
          'text-emerald-600 dark:text-emerald-400': event.kind === 'publish'
        })}
      />
      <span className="flex min-w-0 grow flex-col gap-0.5">
        {event.kind === 'comment' && (
          <span className="text-ui-fg">
            <ThreadLink threadId={event.threadId}>{eventLabel(event)}</ThreadLink>
          </span>
        )}
        {event.kind !== 'comment' && <span className="text-ui-fg min-w-0 break-words">{eventLabel(event)}</span>}
        <span className={clsx('text-[11px]', MUTED)}>
          {event.kind === 'publish'
            ? `${event.author.name || 'Someone'} · ${formatTime(event.at)}`
            : formatTime(event.at)}
        </span>
      </span>
    </li>
  );
};

export default ActivityEventRow;
