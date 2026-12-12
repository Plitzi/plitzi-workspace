import { use, useMemo } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import TeamMetrics from '@pmodules/Notifications/components/TeamMetrics';

import RequestReview from './components/RequestReview';
import ReviewCard from './components/ReviewCard';
import ReviewPolicies from './components/ReviewPolicies';
import { reviewsInOrder } from './helpers';
import ReviewsContext from './ReviewsContext';

/**
 * The space's version reviews, in the right-hand sidebar: asking for one, those still deciding first, and what
 * publishing each environment takes — what nothing reaching visitors unseen is made of.
 */
const Reviews = () => {
  const { reviews, focusId, loading, failed, canRequest, canManage } = use(ReviewsContext);
  const ordered = useMemo(() => reviewsInOrder(reviews), [reviews]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      {canRequest && <RequestReview />}
      {loading && <p className="text-ui-fg-subtle p-3 text-xs">Reading the reviews…</p>}
      {failed && <p className="p-3 text-xs text-red-600 dark:text-red-400">The reviews could not be read.</p>}
      {!loading && !failed && ordered.length === 0 && (
        <EmptyState
          size="panel"
          icon="fa-solid fa-clipboard-check"
          title="No reviews yet"
          description="Ask who may approve the space to look at a snapshot before it goes live, or at a branch before it is merged."
        />
      )}
      {ordered.length > 0 && (
        <ul className="flex flex-col">
          {ordered.map(review => (
            <ReviewCard key={review.id} review={review} focused={review.id === focusId} />
          ))}
        </ul>
      )}
      {canManage && <ReviewPolicies />}
      <TeamMetrics />
    </div>
  );
};

export default Reviews;
