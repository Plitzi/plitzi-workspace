import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import clsx from 'clsx';
import { memo, useCallback, useEffect, useRef } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useSpaceQuota, { format } from '@pmodules/Space/hooks/useSpaceQuota';

import QuotaBreakdown from './QuotaBreakdown';

import type { QuotaLevel, QuotaReading } from '@pmodules/Space/hooks/useSpaceQuota';

const TEXT: Record<QuotaLevel, string> = {
  ok: 'text-ui-fg-subtle',
  near: 'text-yellow-600 dark:text-yellow-400',
  over: 'text-red-600 dark:text-red-400'
};

const ICON: Record<QuotaLevel, string> = {
  ok: 'fa-cubes',
  near: 'fa-circle-exclamation',
  over: 'fa-triangle-exclamation'
};

/** `588 / 1,000 elements`, or `588 elements` on a plan that sets no ceiling for them: what it counts, said. */
const figure = (entry: QuotaReading) => (
  <span className="font-medium">
    {format(entry.used)}
    {!entry.unlimited && <span className="opacity-60">/{format(entry.quota)}</span>}
    {/* The word from 1,536 px up; under it the figure beside its cubes, the meter's title saying what it counts. */}
    <span className="hidden font-normal opacity-60 min-[2200px]:inline"> elements</span>
  </span>
);

/**
 * What this space is being edited against, in the header where the editing happens.
 *
 * It shows the ELEMENT count, live: the number comes from the schema in the store rather than from the server, so it
 * moves with every element added or removed and someone always knows how much room is left — the whole point of
 * putting it here rather than on a dashboard.
 *
 * It stays on screen on a plan with no element ceiling, showing the count against `∞`. Hiding it there was the first
 * cut and it was wrong: "how big is this space" is a question every author has, and answering it only for the
 * accounts that are running out of room is answering it for the wrong ones.
 *
 * The colour and the warnings come from the ENFORCED ceilings only — a limit that does not exist can never be near.
 *
 * Clicking it opens the breakdown: the count answers how much room is left, and the question that follows — where it
 * went — is one nobody should have to leave the editor for.
 */
const QuotaMeter = () => {
  const { readings, enforced, worst, featured, liveElements } = useSpaceQuota();
  const { addToast } = useToast();
  const { showModal } = useModal();
  const { webId } = useBuilderNetwork();
  // Warn on the CROSSING, not on the state: the element count moves with every drag, and a toast per drag past
  // the near line is noise that teaches people to dismiss the one that matters.
  const announced = useRef<Record<string, QuotaLevel>>({});

  useEffect(() => {
    for (const entry of enforced) {
      const previous = announced.current[entry.id] ?? 'ok';
      announced.current[entry.id] = entry.level;
      if (entry.level === previous || entry.level === 'ok') {
        continue;
      }

      addToast(
        entry.level === 'over' ? (
          <div>
            <b>{entry.label}</b>{' '}
            {entry.metric === 'views'
              ? `are used up (${format(entry.used)} of ${format(entry.quota)}). Visitors read that the site is paused until the period starts again, or until its plan has more. You are not charged for going over.`
              : `is over its limit (${format(entry.used)} of ${format(entry.quota)}). You cannot publish until it is back under the limit.`}
          </div>
        ) : (
          <div>
            <b>{entry.label}</b> is at {Math.round(entry.percent ?? 0)}% of its limit ({format(entry.used)} of{' '}
            {format(entry.quota)}).
          </div>
        ),
        {
          appeareance: entry.level === 'over' ? 'error' : 'warning',
          autoDismiss: entry.level !== 'over',
          placement: 'top-right'
        }
      );
    }
  }, [enforced, addToast]);

  const handleClick = useCallback(() => {
    void showModal(
      <Modal.Header>
        <h4>Plan usage</h4>
      </Modal.Header>,
      <Modal.Body>
        <QuotaBreakdown readings={readings} spaceId={webId} liveElements={liveElements} />
      </Modal.Body>,
      undefined,
      // Two columns of breakdown on a desktop, one on a phone: it takes the room it has.
      { size: 'md', className: { card: 'max-w-4xl' } }
    );
  }, [showModal, readings, webId, liveElements]);

  if (!featured) {
    return null;
  }

  const level = worst?.level ?? 'ok';

  return (
    <div
      id="header-quota"
      role="button"
      tabIndex={0}
      title="Elements in this space. Click to see where they are used"
      className={clsx(
        'flex h-full cursor-pointer items-center gap-1.5 rounded-[5px] px-2 text-xs whitespace-nowrap select-none',
        'hover:bg-ui-hover transition-colors',
        TEXT[level]
      )}
      onClick={handleClick}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          handleClick();
        }
      }}
    >
      <i className={clsx('fa-solid text-[10px]', ICON[level])} />
      {figure(featured)}
    </div>
  );
};

export default memo(QuotaMeter);
