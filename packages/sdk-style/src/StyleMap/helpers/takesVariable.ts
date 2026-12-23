import { isStyleVariableCategory, isStyleVariableValue } from '@plitzi/sdk-shared';
import { STYLE_VARIABLE_NAME } from '@plitzi/sdk-shared/style';

import type { StyleVariableCategory, StyleVariableGroup, StyleVariables } from '@plitzi/sdk-shared';

/** Whether a variable can be written: a category there is, a name CSS takes and a value that is text, or text by scheme. */
const takesVariable = (category: unknown, name: string, value: unknown): boolean =>
  isStyleVariableCategory(category) && STYLE_VARIABLE_NAME.test(name) && isStyleVariableValue(value);

export default takesVariable;

/** Whether a variable is there to change or to take away: its own, never what every object inherits. */
export const holdsVariable = <V extends Partial<StyleVariables>>(
  variables: V,
  category: StyleVariableCategory,
  name: string
): variables is V & Record<typeof category, StyleVariableGroup> => {
  const group = isStyleVariableCategory(category) ? variables[category] : undefined;

  return group !== undefined && Object.hasOwn(group, name);
};
