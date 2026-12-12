import type { BranchSummary, MergeChoice } from '@plitzi/sdk-shared/branches';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';

/** The Branches panel's id among the sidebar's panels. */
export const BRANCHES_PANEL_ID = 'branches';

/** The builder's address on a branch — or on the draft, for none: this address, its `branch` set or taken out. */
export const branchUrl = (href: string, name: string | undefined): string => {
  const url = new URL(href);
  if (name) {
    url.searchParams.set('branch', name);
  } else {
    url.searchParams.delete('branch');
  }

  return url.toString();
};

/** Whether every conflict has its choice: what a merge waits for. */
export const allChosen = (keys: readonly string[], choices: Readonly<Record<string, MergeChoice>>): boolean =>
  keys.every(key => Object.hasOwn(choices, key));

/** How a branch the builder was on stopped being one: merged or removed by someone, or found gone as it opened. */
export type BranchClosed = { name: string; how: 'merged' | 'removed' | 'gone'; by?: string };

const CLOSED_PARAMS = ['branchClosed', 'branchHow', 'branchBy'] as const;

/** The draft's address, carrying why the builder left the branch — said once it opens there. */
export const draftUrlAfter = (href: string, { name, how, by }: BranchClosed): string => {
  const url = new URL(branchUrl(href, undefined));
  url.searchParams.set('branchClosed', name);
  url.searchParams.set('branchHow', how);
  if (by) {
    url.searchParams.set('branchBy', by);
  }

  return url.toString();
};

/** Why the builder came back to the draft, said — and the address without it — or nothing when it did not. */
export const closedNotice = (href: string): { text: string; href: string } | undefined => {
  const url = new URL(href);
  const name = url.searchParams.get('branchClosed');
  const how = url.searchParams.get('branchHow');
  const by = url.searchParams.get('branchBy');
  if (!name) {
    return undefined;
  }

  CLOSED_PARAMS.forEach(param => url.searchParams.delete(param));
  const who = by ? ` by @${by}` : '';
  const text =
    how === 'merged'
      ? `The branch ${name} was merged into the draft${who}. You are on the draft now.`
      : how === 'removed'
        ? `The branch ${name} was removed${who}. You are on the draft now.`
        : `The branch ${name} is not open any more: it was merged or removed. You are on the draft now.`;

  return { text, href: url.toString() };
};

/**
 * Where a branch is on its way to the draft, as a person reads it: nothing changed yet, changed, put to review (or
 * changes asked there), approved as it is now — what its card's steps mark and its one main action follows.
 */
export type BranchStep = 'empty' | 'changes' | 'asked' | 'review' | 'approved';

export const BRANCH_STEPS: readonly { id: 'changes' | 'review' | 'approved' | 'merged'; label: string }[] = [
  { id: 'changes', label: 'Changes' },
  { id: 'review', label: 'Review' },
  { id: 'approved', label: 'Approved' },
  { id: 'merged', label: 'Merged' }
];

/** The review of a branch as it is now — at its latest change — none withdrawn. */
export const reviewOfBranch = (
  branch: Pick<BranchSummary, 'environment' | 'seq'>,
  reviews: readonly VersionReview[]
): VersionReview | undefined =>
  reviews.find(
    review =>
      review.environment === branch.environment && review.revision === branch.seq && review.status !== 'withdrawn'
  );

export const branchStepOf = (seq: number, review: VersionReview | undefined): BranchStep => {
  if (seq === 0) {
    return 'empty';
  }

  switch (review?.status) {
    case 'approved':
      return 'approved';
    case 'open':
      return 'review';
    case 'changes-requested':
      return 'asked';
    default:
      return 'changes';
  }
};

export type StepState = 'done' | 'current' | 'asked' | 'todo';

/** How one of the steps stands for a branch at `step`: done, the one it is at, changes asked there, or to come. */
export const stepStateOf = (id: (typeof BRANCH_STEPS)[number]['id'], step: BranchStep): StepState => {
  switch (id) {
    case 'changes':
      return step === 'empty' ? 'current' : 'done';
    case 'review':
      return step === 'approved' ? 'done' : step === 'review' ? 'current' : step === 'asked' ? 'asked' : 'todo';
    case 'approved':
      return step === 'approved' ? 'done' : 'todo';
    case 'merged':
      return step === 'approved' ? 'current' : 'todo';
  }
};
