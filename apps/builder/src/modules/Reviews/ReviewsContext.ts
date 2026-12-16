import { createContext } from 'react';

import type { CommentPerson } from '@plitzi/sdk-shared/comments';
import type { TCollaborationTool } from '@plitzi/sdk-shared/network';
import type {
  PageReviewStatus,
  ReviewApprovals,
  ReviewPolicy,
  ReviewVerdict,
  VersionReview
} from '@plitzi/sdk-shared/reviews';

/** Two versions set side by side: an environment and its revision each, the draft as `main` at 0. */
export type ComparedVersions = {
  /** Each an environment's revision (its latest when none), or — with `branch` — a branch of it as it is now. */
  from: { environment: string; branch?: string; revision?: number };
  to: { environment: string; branch?: string; revision?: number };
  /** Said over the comparison: what is compared with what. */
  title: string;
};

/** A review the reader is about to ask for: a snapshot, picked in the publish sheet or the Activity. */
/** The version a review is asked of: an environment's snapshot, or — with `branch` — a branch of it at its change. */
export type ReviewDraft = { environment: string; branch?: string; revision: number };

/** The reviews the Pages panel's marks are about: a snapshot's of one environment, never a branch's. */
export type PagesReview = { environment: string; approvedId?: string; pendingId?: string };

export type ReviewsContextValue = {
  reviews: VersionReview[];
  policies: ReviewPolicy[];
  approvers: CommentPerson[];
  /** Whether the space's plans enforce the policies. */
  gate?: TCollaborationTool;
  viewerId: number | null;
  loading: boolean;
  failed: boolean;
  /** Who may: ask for a review (design), decide on one (publish), set what publishing takes (manage). */
  canRequest: boolean;
  canDecide: boolean;
  canManage: boolean;
  /** The reviews waiting on the reader's verdict. */
  waitingForYou: number;
  /** The review brought forward: a mail's link, or one just asked. */
  focusId?: string;
  draft?: ReviewDraft;
  askFor: (draft: ReviewDraft | undefined) => void;
  /** Brings a review forward in the panel: what the inbox opens. */
  focusReview: (reviewId: string) => void;
  request: (draft: ReviewDraft, reviewers: number[], note: string) => Promise<boolean>;
  decide: (reviewId: string, verdict: ReviewVerdict, note: string) => Promise<boolean>;
  withdraw: (reviewId: string) => Promise<boolean>;
  setPolicy: (environment: string, approvals: ReviewApprovals, client: boolean) => Promise<boolean>;
  /** A review link for the client to approve a version: its address, shown once — none when refused. */
  clientLink: (reviewId: string, label: string) => Promise<string | undefined>;
  compared?: ComparedVersions;
  compare: (versions: ComparedVersions | undefined) => void;
  /**
   * Where each page of the draft stands toward the reviewed environment — empty while no version was ever approved or
   * asked for, when every page would only read as a draft.
   */
  pageStatus: ReadonlyMap<string, PageReviewStatus>;
  /** What the pages' marks stand toward: the environment, and its latest approved review and the one waiting after it. */
  pagesReview?: PagesReview;
  /** Reads the pages' standing again: after the draft changed. */
  refreshPages: () => void;
};

const nothing = () => Promise.resolve(false);

const ReviewsContext = createContext<ReviewsContextValue>({
  reviews: [],
  policies: [],
  approvers: [],
  viewerId: null,
  loading: false,
  failed: false,
  canRequest: false,
  canDecide: false,
  canManage: false,
  waitingForYou: 0,
  askFor: () => undefined,
  focusReview: () => undefined,
  request: nothing,
  decide: nothing,
  withdraw: nothing,
  setPolicy: nothing,
  clientLink: () => Promise.resolve(undefined),
  compare: () => undefined,
  pageStatus: new Map(),
  refreshPages: () => undefined
});
ReviewsContext.displayName = 'ReviewsContext';

export default ReviewsContext;
