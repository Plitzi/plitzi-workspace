import { useState } from 'react';

import { categoriesSetBy } from '../openCategories';

import type { CategoryId } from '../categoryKeys';
import type { StyleObject } from '@plitzi/sdk-shared';

export type UseOpenCategoriesProps = {
  /** What is being styled: a class, or an element that has none yet. Another one is looked at afresh. */
  subject: string;
  /** Where on it the edits go — a state, a variant, a width: its rules are others, the subject the same. */
  target: string;
  /** The rules it has there. */
  rules: StyleObject | undefined;
  /** What opens when nothing is set. */
  first: CategoryId;
};

export type OpenCategories = {
  /** The categories open by themselves; what the person folded or unfolded is asked first. */
  open: readonly CategoryId[];
  /** The next subject is this one under a new name: the class its first value makes. */
  keepFor: (subject: string) => void;
};

/**
 * Which categories open by themselves: the ones with values set, or the one to start with. Decided as the subject
 * changes and never while it is edited — a value typed or removed would fold a category under the person's hands. A
 * state, a variant or a width only opens more, for the same reason: what is open is what they were working on.
 */
const useOpenCategories = ({ subject, target, rules, first }: UseOpenCategoriesProps): OpenCategories => {
  const startingWith = (): CategoryId[] => {
    const set = categoriesSetBy(rules);

    return set.length > 0 ? set : [first];
  };
  const [decided, setDecided] = useState(() => ({ subject, target, open: startingWith() }));
  const [renamedTo, keepFor] = useState<string | undefined>(undefined);
  let current = decided;
  if (decided.subject !== subject) {
    current = { subject, target, open: subject === renamedTo ? decided.open : startingWith() };
  } else if (decided.target !== target) {
    current = { subject, target, open: [...new Set([...decided.open, ...categoriesSetBy(rules)])] };
  }

  if (current !== decided) {
    setDecided(current);
  }

  return { open: current.open, keepFor };
};

export default useOpenCategories;
