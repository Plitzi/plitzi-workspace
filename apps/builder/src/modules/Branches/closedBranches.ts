/**
 * The branches this tab knows closed — merged and closed, or removed — before the space's list says so: a card drawn
 * again as the builder went back to the draft, the list not read again yet, asked the comparison of a branch gone, and
 * was answered 404. Each by when it was made too: the name of one removed may be given to another.
 */
const closed = new Set<string>();

const keyOf = (name: string, createdAt: number): string => `${name}@${String(createdAt)}`;

export const branchClosed = (name: string, createdAt: number): void => {
  closed.add(keyOf(name, createdAt));
};

export const isBranchClosed = ({ name, createdAt }: { name: string; createdAt: number }): boolean =>
  closed.has(keyOf(name, createdAt));
