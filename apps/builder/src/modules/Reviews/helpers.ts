import { branchNameOf, isBranchEnvironment } from '@plitzi/sdk-shared/branches';
import { ENVIRONMENT_META, revisionTitle } from '@pmodules/App/helpers/environments';

import type { Element, Environment } from '@plitzi/sdk-shared';
import type { ReviewStatus, SinceLastLooked, VersionComparison, VersionReview } from '@plitzi/sdk-shared/reviews';

/** A review put in its place in the list, the latest asked first: what a write's answer or another editor's sends. */
export const withReview = (reviews: readonly VersionReview[], review: VersionReview): VersionReview[] =>
  [...reviews.filter(each => each.id !== review.id), review].sort((a, b) => b.requestedAt - a.requestedAt);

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

/** A snapshot as a picker offers it: `production:12`, read back into its environment and revision. */
export const snapshotKey = (environment: string, revision: number): string => `${environment}:${String(revision)}`;

export const snapshotOfKey = (key: string): { environment: string; revision: number } | undefined => {
  const [environment, revision] = key.split(':');
  const number = Number(revision);

  return environment && Number.isInteger(number) && number > 0 ? { environment, revision: number } : undefined;
};

/** `Version 12`, `Staging version 3`: a review's version said as the builder says revisions everywhere. */
export const versionTitle = (environment: string, revision: number): string =>
  isBranchEnvironment(environment)
    ? `Branch ${branchNameOf(environment)} at change ${String(revision)}`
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
