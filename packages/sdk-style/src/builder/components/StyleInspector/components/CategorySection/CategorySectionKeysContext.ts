import { createContext } from 'react';

import type { StyleCategory } from '@plitzi/sdk-shared';

/**
 * The properties a section's one control edits, said on the section (`keys`) rather than on the control. Only for a
 * section of one control: in one of several, which property is whose is the controls' to say.
 */
const CategorySectionKeysContext = createContext<StyleCategory[] | undefined>(undefined);

export default CategorySectionKeysContext;
