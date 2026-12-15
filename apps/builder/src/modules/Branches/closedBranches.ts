/**
 * The branches this tab knows closed — merged and closed, or removed — before the space's list says so. A branch's name
 * is never taken again, so knowing it closed holds for the tab: a card drawn again as the builder went back to the draft,
 * the list not read again yet, asked the comparison of a branch gone, and was answered 404.
 */
const closed = new Set<string>();

export const branchClosed = (name: string): void => {
  closed.add(name);
};

export const isBranchClosed = (name: string): boolean => closed.has(name);
