import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import BranchHoldContext from './BranchHoldContext';
import CompareView from './components/CompareView';
import PageStatusSync from './components/PageStatusSync';
import { reviewAsked, reviewRead, waitsOn, withReview } from './helpers';
import ReviewsContext from './ReviewsContext';

import type { ComparedVersions, PagesReview, ReviewDraft, ReviewsContextValue } from './ReviewsContext';
import type { CommentPerson } from '@plitzi/sdk-shared/comments';
import type { TCollaborationTool } from '@plitzi/sdk-shared/network';
import type {
  PageReviewStatus,
  ReviewApprovals,
  ReviewPolicy,
  ReviewVerdict,
  VersionReview
} from '@plitzi/sdk-shared/reviews';
import type { ReactNode } from 'react';

export type ReviewsProviderProps = { children: ReactNode };

/**
 * The space's version reviews for the whole builder — the panel, the publish sheet, the header's count: read once,
 * kept as the other editors change them (`SPACE_REVIEW_UPDATED`), and written through the server, whose answer is put in
 * place here since the channel does not tell the editor that asked. The comparison of two versions is drawn from here,
 * over the builder.
 */
/** Every review the space has: the panel's question names no place. */
const ALL_REVIEWS = { environment: null, branch: null };

const ReviewsProvider = ({ children }: ReviewsProviderProps) => {
  const { query, mutate, subscriptionManager, place } = useBuilderNetwork();
  const { addToast } = useToast();
  const { may } = useSpaceAccess();
  const [reviews, setReviews] = useState<VersionReview[]>([]);
  const [policies, setPolicies] = useState<ReviewPolicy[]>([]);
  const [approvers, setApprovers] = useState<CommentPerson[]>([]);
  const [gate, setGate] = useState<TCollaborationTool | undefined>();
  const [viewerId, setViewerId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [focusId, setFocusId] = useState<string | undefined>();
  const [draft, setDraft] = useState<ReviewDraft | undefined>();
  const [compared, setCompared] = useState<ComparedVersions | undefined>();
  const [pageStatus, setPageStatus] = useState<ReadonlyMap<string, PageReviewStatus>>(new Map());
  const [pagesReview, setPagesReview] = useState<PagesReview | undefined>();
  const [pagesAsked, setPagesAsked] = useState(0);

  const refreshPages = useCallback(() => setPagesAsked(count => count + 1), []);

  // The pages' standing, read again whenever a review moves or the draft changed: none before any review was asked.
  const reviewed = reviews.some(review => review.status !== 'withdrawn');
  useEffect(() => {
    if (!reviewed) {
      setPageStatus(new Map());
      setPagesReview(undefined);

      return undefined;
    }

    let live = true;
    // The draft's pages toward a published environment: never the branch a builder may be on.
    void query('SpacePageStatus', { environment: null }, 'network-only', true).then(answer => {
      if (live && answer.result) {
        const said = answer.result.SpacePageStatus;
        setPageStatus(new Map(said.pages.map(page => [page.pageId, page.status])));
        setPagesReview({
          environment: said.environment,
          ...(said.approvedReviewId ? { approvedId: said.approvedReviewId } : {}),
          ...(said.pendingReviewId ? { pendingId: said.pendingReviewId } : {})
        });
      }
    });

    return () => {
      live = false;
    };
  }, [pagesAsked, query, reviewed, reviews]);

  useEffect(() => {
    let live = true;
    // Every review — of each environment's snapshots and each branch — whatever place this builder works on: named as
    // none, or the builder's own place filtered them to its own (the draft's: no snapshot, no review).
    void query('SpaceReviews', ALL_REVIEWS, 'network-only', true).then(answer => {
      if (!live) {
        return;
      }

      setLoading(false);
      if (!answer.result) {
        setFailed(true);

        return;
      }

      const said = answer.result.SpaceReviews;
      setReviews(said.reviews.map(reviewRead));
      setPolicies(said.policies);
      setApprovers(said.approvers);
      setGate(said.gate);
      setViewerId(said.viewerId);
      setFocusId(reviewAsked(window.location.search));
    });

    return () => {
      live = false;
    };
  }, [query]);

  useEffect(
    () =>
      subscriptionManager.subscribe('SPACE_REVIEW_UPDATED', ({ review }) =>
        setReviews(list => withReview(list, review))
      ),
    [subscriptionManager]
  );

  const refused = useCallback(
    (error: unknown, fallback: string) =>
      addToast(refusalOf(error) ?? fallback, { appeareance: 'error', autoDismiss: true, placement: 'top-right' }),
    [addToast]
  );

  const placed = useCallback((review: VersionReview) => {
    setReviews(list => withReview(list, review));
    setFocusId(review.id);
  }, []);

  const request = useCallback(
    async ({ environment, branch, revision }: ReviewDraft, reviewers: number[], note: string) => {
      const answer = await mutate(
        'SpaceReviewRequest',
        // The version named whole — its environment and, apart, its branch — never the place this builder works on.
        { environment, branch: branch ?? null, revision, reviewers, ...(note.trim() ? { note } : {}) },
        true
      );
      if (!answer.result) {
        refused(answer.error, 'The review could not be asked for.');

        return false;
      }

      placed(answer.result);
      setDraft(undefined);

      return true;
    },
    [mutate, placed, refused]
  );

  const decide = useCallback(
    async (reviewId: string, verdict: ReviewVerdict, note: string) => {
      const answer = await mutate('SpaceReviewVerdict', { reviewId, verdict, ...(note.trim() ? { note } : {}) }, true);
      if (!answer.result) {
        refused(answer.error, 'The verdict could not be saved.');

        return false;
      }

      placed(answer.result);

      return true;
    },
    [mutate, placed, refused]
  );

  const withdraw = useCallback(
    async (reviewId: string) => {
      const answer = await mutate('SpaceReviewWithdraw', { reviewId }, true);
      if (!answer.result) {
        refused(answer.error, 'The review could not be withdrawn.');

        return false;
      }

      placed(answer.result);

      return true;
    },
    [mutate, placed, refused]
  );

  const setPolicy = useCallback(
    async (environment: string, approvals: ReviewApprovals, client: boolean) => {
      const answer = await mutate('SpaceReviewSetPolicy', { environment, approvals, client }, true);
      if (!answer.result) {
        refused(answer.error, 'The publishing rules could not be saved.');

        return false;
      }

      const { policy, pinned } = answer.result;
      setPolicies(list =>
        [...list.filter(each => each.environment !== environment), policy].filter(
          each => each.approvals > 0 || each.client
        )
      );
      if (pinned.length > 0) {
        addToast(
          `${pinned.join(', ')} ${pinned.length === 1 ? 'keeps' : 'keep'} the version ${pinned.length === 1 ? 'it serves' : 'they serve'}: a new snapshot of ${environment} goes live once it is approved and published.`,
          { appeareance: 'info', autoDismiss: true, placement: 'top-right' }
        );
      }

      return true;
    },
    [addToast, mutate, refused]
  );

  const clientLink = useCallback(
    async (reviewId: string, label: string) => {
      const answer = await mutate('SpaceReviewLinkCreate', { label, reviewId }, true);
      if (!answer.result) {
        refused(answer.error, 'The link could not be made.');

        return undefined;
      }

      return answer.result.url;
    },
    [mutate, refused]
  );

  const askFor = useCallback((asked: ReviewDraft | undefined) => setDraft(asked), []);

  const focusReview = useCallback((reviewId: string) => setFocusId(reviewId), []);

  const compare = useCallback((versions: ComparedVersions | undefined) => setCompared(versions), []);

  const canDecide = may('spaceApprove');
  const value = useMemo<ReviewsContextValue>(
    () => ({
      reviews,
      policies,
      approvers,
      ...(gate ? { gate } : {}),
      viewerId,
      loading,
      failed,
      canRequest: may('spaceUpdate'),
      canDecide,
      canManage: may('spaceManage'),
      waitingForYou: canDecide ? reviews.filter(review => waitsOn(review, viewerId)).length : 0,
      ...(focusId ? { focusId } : {}),
      ...(draft ? { draft } : {}),
      askFor,
      focusReview,
      request,
      decide,
      withdraw,
      setPolicy,
      clientLink,
      ...(compared ? { compared } : {}),
      compare,
      pageStatus,
      ...(pagesReview ? { pagesReview } : {}),
      refreshPages
    }),
    [
      pageStatus,
      pagesReview,
      refreshPages,
      approvers,
      askFor,
      canDecide,
      focusReview,
      clientLink,
      compare,
      compared,
      decide,
      draft,
      failed,
      focusId,
      gate,
      loading,
      may,
      policies,
      request,
      reviews,
      setPolicy,
      viewerId,
      withdraw
    ]
  );

  // The branch this builder is on, held by a review its reviewers have not decided: read only until they do.
  const hold = useMemo(
    () => ({
      review:
        place.branch === undefined
          ? undefined
          : reviews.find(review => review.branch === place.branch && review.status === 'open')
    }),
    [place.branch, reviews]
  );

  return (
    <ReviewsContext value={value}>
      <BranchHoldContext value={hold}>
        {children}
        {reviewed && <PageStatusSync />}
        {compared && <CompareView />}
      </BranchHoldContext>
    </ReviewsContext>
  );
};

export default ReviewsProvider;
