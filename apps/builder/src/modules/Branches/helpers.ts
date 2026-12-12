import type { MergeChoice } from '@plitzi/sdk-shared/branches';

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
