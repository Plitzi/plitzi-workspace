import Icon from '@plitzi/plitzi-ui/Icon';
import clsx from 'clsx';
import { use } from 'react';

import { SketchLink } from '@pmodules/Sketches';

import ActivityCompactContext from '../../ActivityCompactContext';
import { eventIcon, eventLabel, formatTime, MUTED } from '../../helpers';
import ReasonLine from '../ReasonLine';
import ThreadLink from '../ThreadLink';

import type { ActivityEvent } from '../../helpers';

export type ActivityEventRowProps = { event: ActivityEvent };

/**
 * A row of the activity that is not a save: a version that went out — published, or deployed to a CDN — by whoever did
 * it, an access given or taken (its line names who), or a server action that failed or was refused, in the colour of
 * what broke.
 */
const ActivityEventRow = ({ event }: ActivityEventRowProps) => {
  // What broke, or a version turned down: in red.
  const failed = event.kind === 'action' || (event.kind === 'review' && event.event === 'rejected');
  const compact = use(ActivityCompactContext);

  return (
    <li
      className={clsx('border-ui-line flex items-start gap-2 border-b px-3 text-xs', {
        'py-2': !compact,
        'py-1': compact
      })}
    >
      <Icon
        icon={eventIcon(event)}
        intent="custom"
        className={clsx('mt-0.5 w-3.5 shrink-0 text-center text-[11px]', {
          'text-red-600 dark:text-red-400': failed,
          'text-sky-600 dark:text-sky-400': event.kind === 'access',
          'text-primary-600 dark:text-primary-300': event.kind === 'comment',
          'text-emerald-700 dark:text-emerald-400': event.kind === 'publish',
          'text-amber-700 dark:text-amber-400': event.kind === 'branch',
          'text-violet-600 dark:text-violet-300': event.kind === 'review' && !failed,
          'text-ui-fg-muted': event.kind === 'sketch'
        })}
      />
      <span className={clsx('flex min-w-0 grow gap-0.5', { 'flex-col': !compact, 'items-baseline gap-2': compact })}>
        {event.kind === 'comment' && (
          <span className="text-ui-fg">
            <ThreadLink threadId={event.threadId}>{eventLabel(event)}</ThreadLink>
          </span>
        )}
        {event.kind === 'sketch' && (
          <span className="text-ui-fg">
            <SketchLink sketchId={event.sketchId}>{eventLabel(event)}</SketchLink>
          </span>
        )}
        {event.kind !== 'comment' && event.kind !== 'sketch' && (
          <span className={clsx('text-ui-fg min-w-0', { 'break-words': !compact, truncate: compact })}>
            {eventLabel(event)}
          </span>
        )}
        <span className={clsx('shrink-0 text-[11px]', MUTED, { 'ml-auto': compact })}>
          {event.kind === 'publish' || event.kind === 'branch' || event.kind === 'review' || event.kind === 'sketch'
            ? `${event.author.name || 'Someone'} · ${formatTime(event.at)}`
            : formatTime(event.at)}
        </span>
        {event.kind === 'publish' && event.reason && !compact && <ReasonLine reason={event.reason} />}
      </span>
    </li>
  );
};

export default ActivityEventRow;
