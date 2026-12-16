import { placeKey } from '@plitzi/sdk-shared/branches';
import { ENVIRONMENT_META, revisionTitle } from '@pmodules/App/helpers/environments';

import type { Element, Environment } from '@plitzi/sdk-shared';
import type {
  ReviewPolicy,
  ReviewStatus,
  SinceLastLooked,
  VersionComparison,
  VersionReview
} from '@plitzi/sdk-shared/reviews';

/** A review put in its place in the list, the latest asked first: what a write's answer or another editor's sends. */
/**
 * A review as GraphQL answers it, read as the builder holds one: a snapshot's has no branch — GraphQL says `null`, which
 * every `branch !== undefined` would read as a branch.
 */
export const reviewRead = (review: VersionReview): VersionReview => {
  const { branch, ...rest } = review as Omit<VersionReview, 'branch'> & { branch?: string | null };

  return typeof branch === 'string' ? { ...rest, branch } : rest;
};

export const withReview = (reviews: readonly VersionReview[], review: VersionReview): VersionReview[] =>
  [...reviews.filter(each => each.id !== review.id), reviewRead(review)].sort((a, b) => b.requestedAt - a.requestedAt);

/** How a review's standing reads on its card: its words and its colour. */
export const STATUS_SAID: Readonly<Record<ReviewStatus, { label: string; tone: string }>> = {
  open: { label: 'Waiting', tone: 'bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200' },
  approved: { label: 'Approved', tone: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200' },
  'changes-requested': {
    label: 'Changes asked',
    tone: 'bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200'
  },
  rejected: { label: 'Rejected', tone: 'bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-200' },
  withdrawn: { label: 'Withdrawn', tone: 'bg-ui-hover text-ui-fg-subtle' }
};

/** The reviews worth the reader's eye first: the ones still deciding, then the rest, each the latest asked first. */
export const reviewsInOrder = (reviews: readonly VersionReview[]): VersionReview[] => {
  const deciding = (review: VersionReview) => review.status === 'open' || review.status === 'changes-requested';

  return [...reviews.filter(deciding), ...reviews.filter(review => !deciding(review))];
};

/** The reviews as a reviewer reads them: what waits on them, what still decides, and what is decided. */
export const reviewGroups = (
  reviews: readonly VersionReview[],
  viewerId: number | null
): { id: 'yours' | 'waiting' | 'done'; label: string; reviews: VersionReview[] }[] => {
  const decides = (review: VersionReview) => review.status === 'open' || review.status === 'changes-requested';

  return [
    { id: 'yours', label: 'Needs your review', reviews: reviews.filter(review => waitsOn(review, viewerId)) },
    {
      id: 'waiting',
      label: 'Waiting',
      reviews: reviews.filter(review => decides(review) && !waitsOn(review, viewerId))
    },
    { id: 'done', label: 'Done', reviews: reviews.filter(review => !decides(review)) }
  ];
};

/** Whether the reader is asked to decide on a review: named in it, it still open, and not theirs. */
export const waitsOn = (review: VersionReview, viewerId: number | null): boolean =>
  viewerId !== null &&
  review.status === 'open' &&
  review.requestedBy.userId !== viewerId &&
  review.reviewers.some(person => person.userId === viewerId) &&
  !review.verdicts.some(entry => !entry.by.guest && entry.by.userId === viewerId);

/** The review a mail's link names (`?review=<id>`), read off the builder's address. */
export const reviewAsked = (search: string): string | undefined =>
  new URLSearchParams(search).get('review') ?? undefined;

/** A page's address on a version's site, to frame it for comparing: the version's address and the page's path. */
export const comparedUrl = (base: string, path: string): string => {
  const url = new URL(base);
  url.pathname = path.startsWith('/') ? path : `/${path}`;
  url.searchParams.set('plitzi-compare', '1');

  return url.toString();
};

/** A version as the builder names one: an environment's revision, or — with `branch` — a branch of it at its change. */
export type NamedVersion = { environment: string; branch?: string; revision: number };

/**
 * A version as a picker offers it — `production:12`, `main/menu:4` — read back into its environment, its branch apart,
 * and its revision.
 */
export const snapshotKey = (version: NamedVersion): string => `${placeKey(version)}:${String(version.revision)}`;

export const snapshotOfKey = (key: string): NamedVersion | undefined => {
  const [place = '', revision] = key.split(':');
  const [environment, branch] = place.split('/');
  const number = Number(revision);

  return environment && Number.isInteger(number) && number > 0
    ? { environment, ...(branch ? { branch } : {}), revision: number }
    : undefined;
};

/** `Version 12`, `Staging version 3`, `Branch menu at change 4`: a version said as the builder says them everywhere. */
export const versionTitle = ({ environment, branch, revision }: NamedVersion): string =>
  branch !== undefined
    ? `Branch ${branch} at change ${String(revision)}`
    : isEnvironment(environment)
      ? revisionTitle(environment, revision)
      : `${environment} r${String(revision)}`;

const isEnvironment = (value: string): value is Environment => Object.hasOwn(ENVIRONMENT_META, value);

/** Which elements each side of a comparison outlines: the older what went or changed, the newer what came or changed. */
export const outlined = (comparison: VersionComparison, side: 'from' | 'to'): string[] =>
  comparison.elements
    .filter(element => element.op === 'update' || element.op === (side === 'from' ? 'remove' : 'add'))
    .map(element => element.id);

/** `12 changes since you last looked, on 3 Dec — by @ana and Claude`. */
export const lastLookedWords = ({ since, changes, by }: SinceLastLooked): string => {
  const when = since
    ? new Date(since).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
    : '';
  const who =
    by.length > 0 ? ` — by ${by.slice(0, -1).join(', ')}${by.length > 1 ? ' and ' : ''}${by.at(-1) ?? ''}` : '';

  return `${String(changes)} ${changes === 1 ? 'change' : 'changes'} since you last looked${when ? `, on ${when}` : ''}${who}`;
};

/** A page as a picker names it: its name, else its label, else its id. */
export const pageNameOf = (flat: Record<string, Element>, pageId: string): string => {
  const page = Object.hasOwn(flat, pageId) ? flat[pageId] : undefined;
  const { name } = page?.attributes ?? {};

  return (typeof name === 'string' && name) || page?.definition.label || pageId;
};

/** What publishing to an environment takes as set, or nothing — publishing as it always was — when none was set. */
export const policyOf = (policies: readonly ReviewPolicy[], environment: string): ReviewPolicy =>
  policies.find(each => each.environment === environment) ?? { environment, approvals: 0, client: false };

/** What a policy asks before a version goes live, in a sentence: `Needs 1 approval from the team and the client’s`. */
export const policyWords = ({ approvals, client }: Pick<ReviewPolicy, 'approvals' | 'client'>): string => {
  const team = approvals === 1 ? '1 approval from the team' : `${String(approvals)} approvals from the team`;
  if (approvals === 0) {
    return client ? 'Needs the client’s approval' : 'Publishes straight away';
  }

  return client ? `Needs ${team} and the client’s` : `Needs ${team}`;
};

/**
 * The Reviews panel's tabs: the reviews, what publishing takes, how the team works. A word each: three fit a 320-px
 * panel whole — "Publishing rules" and "Team · 30 days" were cut short — and each view says the rest (its span).
 */
export type ReviewsView = 'reviews' | 'publishing' | 'team';

export const REVIEWS_VIEWS: readonly { id: ReviewsView; label: string }[] = [
  { id: 'reviews', label: 'Reviews' },
  { id: 'publishing', label: 'Rules' },
  { id: 'team', label: 'Team' }
];
