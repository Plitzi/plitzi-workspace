import { createContext } from 'react';

import type { StyleCategory } from '@plitzi/sdk-shared';

export type CategorySectionContextValue = {
  /** The properties its one control edits, said on the section rather than on the control. */
  keys?: StyleCategory[];
  /** What its one control is called for a reader: the section's label. */
  name?: string;
};

/**
 * What a section says for its control. Only for a section of one control: in one of several, which property is whose,
 * and what each is called, is the controls' to say.
 */
const CategorySectionContext = createContext<CategorySectionContextValue>({});

export default CategorySectionContext;
