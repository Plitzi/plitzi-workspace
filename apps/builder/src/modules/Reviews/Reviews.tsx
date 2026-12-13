import clsx from 'clsx';
import { use, useCallback, useMemo, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import { NotOnBranch } from '@pmodules/Branches';
import TeamMetrics from '@pmodules/Notifications/components/TeamMetrics';

import RequestReview from './components/RequestReview';
import ReviewCard from './components/ReviewCard';
import ReviewPolicies from './components/ReviewPolicies';
import { REVIEWS_VIEWS, reviewsInOrder, snapshotKey } from './helpers';
import ReviewsContext from './ReviewsContext';

import type { ReviewsView } from './helpers';

/**
 * The space's version reviews, in the right-hand sidebar, in three tabs: the reviews — asking for one, those still
 * deciding first — what publishing each environment takes, and how the team works. What a mail or the publish sheet
 * brings forward opens on the reviews.
 */
const Reviews = () => {
  const { reviews, focusId, draft, loading, failed, canRequest, waitingForYou } = use(ReviewsContext);
  const ordered = useMemo(() => reviewsInOrder(reviews), [reviews]);
  const [view, setView] = useState<ReviewsView>('reviews');
  const [asking, setAsking] = useState(false);
  const brought = focusId ?? (draft ? snapshotKey(draft.environment, draft.revision) : undefined);
  const [broughtSeen, setBroughtSeen] = useState(brought);
  if (brought !== broughtSeen) {
    setBroughtSeen(brought);
    if (brought !== undefined) {
      setView('reviews');
    }
  }

  const formOpen = canRequest && (asking || draft !== undefined);
  const deciding = reviews.filter(review => review.status === 'open').length;

  const tabs = useMemo(
    () =>
      REVIEWS_VIEWS.map(option => ({
        id: option.id,
        label: option.label,
        ...(option.id === 'reviews' && deciding > 0
          ? {
              mark: (
                <span
                  title={waitingForYou > 0 ? `${String(waitingForYou)} wait on you` : `${String(deciding)} waiting`}
                  className={clsx('min-w-4 rounded-full px-1 text-center text-[10px] leading-4 font-semibold', {
                    'bg-primary-600 text-white': waitingForYou > 0,
                    'bg-ui-active text-ui-fg-muted': waitingForYou === 0
                  })}
                >
                  {waitingForYou > 0 ? waitingForYou : deciding}
                </span>
              )
            }
          : {})
      })),
    [deciding, waitingForYou]
  );

  const handleAsk = useCallback(() => setAsking(true), []);

  const handleCloseForm = useCallback(() => setAsking(false), []);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-ui-line shrink-0 border-b px-2 py-1.5">
        <ViewTabs label="Show" size="xs" tabs={tabs} selected={view} onSelect={setView} />
      </div>
      <div className="flex min-h-0 grow flex-col overflow-y-auto">
        {view === 'reviews' && (
          <>
            {canRequest && !formOpen && (
              <div className="p-2">
                <PanelToolbar action={{ label: 'Ask for a review', onClick: handleAsk }} />
              </div>
            )}
            {formOpen && <RequestReview onClose={handleCloseForm} />}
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
              <ul className="border-ui-line flex flex-col border-t">
                {ordered.map(review => (
                  <ReviewCard key={review.id} review={review} focused={review.id === focusId} />
                ))}
              </ul>
            )}
          </>
        )}
        {view === 'publishing' && (
          <NotOnBranch what="The publishing rules">
            <ReviewPolicies />
          </NotOnBranch>
        )}
        {view === 'team' && <TeamMetrics />}
      </div>
    </div>
  );
};

export default Reviews;
