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

/**
 * A space's variables with every colour kept as an object of its schemes (`asColorVariable`), and the names of those
 * that were bare — what a store holds itself to as it writes, whoever wrote it: the same CSS either way.
 */
export const colorVariablesAsObjects = <V extends { color?: Readonly<Record<string, unknown>> }>(
  variables: V
): { variables: V; bare: string[] } => {
  const color: Readonly<Record<string, unknown>> = variables.color ?? {};
  const bare = Object.keys(color).filter(name => {
    const value = color[name];

    return typeof value !== 'object' || value === null;
  });
  if (bare.length === 0) {
    return { variables, bare };
  }

  // Read from a stored document or a writer's: an object there is a colour's schemes, anything else a bare value.
  const fixed = Object.fromEntries(
    Object.entries(color).map(([name, value]) => [name, asColorVariable(value as StyleVariableValue)])
  );

  return { variables: { ...variables, color: fixed }, bare };
};
