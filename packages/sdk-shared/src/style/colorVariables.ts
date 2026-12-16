import type { StyleThemeValue, StyleVariableValue } from '../types';

/**
 * A colour variable as a space keeps it: always an object of its schemes, `default` what a browser with no preference
 * gets (`StyleVariables['color']`). A colour said once — a hex from a sketch's tries, a tenant's brand — is its
 * `default`, which the stylesheet writes exactly as it wrote the bare string: on `:root`, for every scheme.
 */
export const colorVariable = (value: string): StyleThemeValue => ({ default: value });

/**
 * A colour variable as a document may still hold it, read as it is kept: a bare string or number written before
 * colours were objects (an agent's, an import's) becomes its `default`; an object stays as it is. What the authoring
 * linter's fix (`color-variable-not-object`) writes back.
 */
export const asColorVariable = (value: StyleVariableValue): StyleThemeValue =>
  typeof value === 'object' ? value : colorVariable(String(value));
