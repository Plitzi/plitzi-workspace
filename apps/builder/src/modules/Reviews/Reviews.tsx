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
import { REVIEWS_VIEWS, reviewGroups, reviewsInOrder, snapshotKey } from './helpers';
import ReviewsContext from './ReviewsContext';

import type { ReviewsView } from './helpers';

const GROUP_HEADER =
  'text-ui-fg-subtle flex items-center gap-1.5 px-3 pt-3 pb-1.5 text-left text-[11px] font-semibold tracking-wide uppercase';

/**
 * The space's version reviews, in the right-hand sidebar, in three tabs: the reviews — asking for one, those still
 * deciding first — what publishing each environment takes, and how the team works. What a mail or the publish sheet
 * brings forward opens on the reviews.
 */
const Reviews = () => {
  const { reviews, focusId, draft, loading, failed, canRequest, waitingForYou, viewerId } = use(ReviewsContext);
  const ordered = useMemo(() => reviewsInOrder(reviews), [reviews]);
  const groups = useMemo(() => reviewGroups(ordered, viewerId), [ordered, viewerId]);
  // What is decided is folded, unless it is what a link or the Pages panel brought forward.
  const [showDone, setShowDone] = useState(false);
  const broughtDone =
    focusId !== undefined &&
    groups.some(group => group.id === 'done' && group.reviews.some(review => review.id === focusId));
  const [doneSeen, setDoneSeen] = useState(broughtDone);
  if (broughtDone !== doneSeen) {
    setDoneSeen(broughtDone);
    if (broughtDone) {
      setShowDone(true);
    }
  }
  const [view, setView] = useState<ReviewsView>('reviews');
  const [asking, setAsking] = useState(false);
  const brought = focusId ?? (draft ? snapshotKey(draft) : undefined);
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
        icon: option.icon,
        ...(option.id === 'reviews' && deciding > 0
          ? {
              mark: (
                <span
                  title={waitingForYou > 0 ? `${String(waitingForYou)} wait on you` : `${String(deciding)} waiting`}
                  className={clsx('min-w-4 rounded-full px-1 text-center text-[11px] leading-4 font-semibold', {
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

  const handleShowDone = useCallback(() => setShowDone(value => !value), []);

  const handleCloseForm = useCallback(() => setAsking(false), []);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3 pt-3">
        <ViewTabs label="Show" size="xs" tabs={tabs} selected={view} onSelect={setView} />
      </div>
      <div className="flex min-h-0 grow flex-col overflow-y-auto">
        {view === 'reviews' && (
          <>
            {canRequest && !formOpen && (
              <div className="px-3 pt-2 pb-3">
                <PanelToolbar action={{ label: 'Ask for a review', onClick: handleAsk }} />
              </div>
            )}
            {formOpen && <RequestReview onClose={handleCloseForm} />}
            {loading && <p className="text-ui-fg-subtle p-3 text-xs">Loading the reviews…</p>}
            {failed && <p className="p-3 text-xs text-red-600 dark:text-red-400">The reviews could not be loaded.</p>}
            {!loading && !failed && ordered.length === 0 && (
              <EmptyState
                size="panel"
                icon="fa-solid fa-clipboard-check"
                title="No reviews yet"
                description="Ask someone who can approve to check a version before it goes live, or a branch before it is merged."
              />
            )}
            {/* Grouped as a reviewer reads them: what waits on them, what still waits, and what is decided — folded. */}
            {groups.map(group =>
              group.reviews.length === 0 ? null : (
                <section key={group.id} aria-label={group.label} className="flex flex-col">
                  {group.id === 'done' ? (
                    <button type="button" aria-expanded={showDone} className={GROUP_HEADER} onClick={handleShowDone}>
                      <i
                        className={clsx('fa-solid text-[8px]', showDone ? 'fa-chevron-down' : 'fa-chevron-right')}
                        aria-hidden
                      />
                      {group.label} · {group.reviews.length}
                    </button>
                  ) : (
                    <span className={GROUP_HEADER}>
                      {group.label} · {group.reviews.length}
                    </span>
                  )}
                  {(group.id !== 'done' || showDone) && (
                    <ul className="border-ui-line flex flex-col border-t">
                      {group.reviews.map(review => (
                        <ReviewCard key={review.id} review={review} focused={review.id === focusId} />
                      ))}
                    </ul>
                  )}
                </section>
              )
            )}
          </>
        )}
        {view === 'publishing' && (
          <NotOnBranch what="Publishing rules">
            <ReviewPolicies />
          </NotOnBranch>
        )}
        {view === 'team' && <TeamMetrics />}
      </div>
    </div>
  );
};

export default Reviews;
