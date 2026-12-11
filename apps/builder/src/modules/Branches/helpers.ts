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
