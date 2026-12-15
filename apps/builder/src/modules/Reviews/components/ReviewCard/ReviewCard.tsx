import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback, useEffect, useRef } from 'react';

import InboxContext from '@pmodules/Notifications/InboxContext';

import ClientLink from './components/ClientLink';
import ReviewDecision from './components/ReviewDecision';
import ReviewVerdicts from './components/ReviewVerdicts';
import { STATUS_SAID, versionTitle } from '../../helpers';
import ReviewsContext from '../../ReviewsContext';

import type { VersionReview } from '@plitzi/sdk-shared/reviews';

export type ReviewCardProps = { review: VersionReview; focused: boolean };

/**
 * A version under review: which, who asked whom, where it stands and what it still waits for, every verdict given —
 * and what the reader may do with it: compare it, decide on it, ask the client, withdraw it.
 */
const ReviewCard = ({ review, focused }: ReviewCardProps) => {
  const { viewerId, canDecide, withdraw, compare } = use(ReviewsContext);
  const card = useRef<HTMLLIElement>(null);
  const title = versionTitle(review);
  const asked = review.requestedBy.userId === viewerId;
  const live = review.status !== 'withdrawn';

  useEffect(() => {
    if (focused) {
      card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [focused]);

  const { markReadAbout } = use(InboxContext);

  // A review shown in the panel is read: the notices about it — asked of you, decided — leave the bell.
  useEffect(() => markReadAbout({ reviewId: review.id }), [markReadAbout, review.id]);

  const handleWithDraft = useCallback(
    () =>
      compare({
        from: {
          environment: review.environment,
          ...(review.branch === undefined ? { revision: review.revision } : { branch: review.branch })
        },
        to: { environment: 'main' },
        title: `${title} and the draft`
      }),
    [compare, review.branch, review.environment, review.revision, title]
  );

  const handleWithPrevious = useCallback(
    () =>
      compare({
        from: { environment: review.environment, revision: review.revision - 1 },
        to: { environment: review.environment, revision: review.revision },
        title: `${versionTitle({ ...review, revision: review.revision - 1 })} and ${title}`
      }),
    [compare, review, title]
  );

  const handleWithdraw = useCallback(() => void withdraw(review.id), [review.id, withdraw]);

  return (
    <li
      ref={card}
      className={clsx('border-ui-line flex flex-col gap-2 border-b p-3 text-xs', {
        'bg-primary-50 dark:bg-primary-400/10': focused
      })}
    >
      <span className="flex items-center gap-2">
        <span className="min-w-0 grow truncate font-medium">{title}</span>
        <span className={clsx('rounded px-1.5 py-0.5 text-[10px] font-medium', STATUS_SAID[review.status].tone)}>
          {STATUS_SAID[review.status].label}
        </span>
      </span>
      {review.description && <span className="text-ui-fg-muted">{review.description}</span>}
      <span className="text-ui-fg-subtle">
        @{review.requestedBy.name} asked{' '}
        {review.reviewers.length > 0 ? review.reviewers.map(person => `@${person.name}`).join(', ') : 'the team'}
      </span>
      {review.note && <span className="whitespace-pre-wrap">{review.note}</span>}
      {live && review.waitingFor.length > 0 && (
        <span className="text-ui-fg-muted">Waiting for {review.waitingFor.join(' and ')}.</span>
      )}
      {review.verdicts.length > 0 && <ReviewVerdicts verdicts={review.verdicts} />}
      <span className="flex flex-wrap items-center gap-1">
        {/* A branch keeps no earlier version to set beside: only a snapshot is compared with the one before. */}
        {review.branch === undefined && review.revision > 1 && (
          <Button size="xs" intent="secondary" onClick={handleWithPrevious}>
            Compare with the one before
          </Button>
        )}
        <Button size="xs" intent="secondary" onClick={handleWithDraft}>
          Compare with the draft
        </Button>
        {live && (asked || canDecide) && (
          <button
            type="button"
            className="text-ui-fg-subtle hover:text-ui-fg ml-auto cursor-pointer text-[11px]"
            onClick={handleWithdraw}
          >
            Withdraw
          </button>
        )}
      </span>
      {live && canDecide && !asked && <ReviewDecision reviewId={review.id} />}
      {review.status === 'open' && (asked || canDecide) && <ClientLink reviewId={review.id} />}
    </li>
  );
};

export default ReviewCard;
