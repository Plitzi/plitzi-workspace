import type { RuleGroup } from '@plitzi/plitzi-ui/QueryBuilder';

/**
 * A binding's condition as the query builder takes it: a group with its rules, or none. A binding written without one
 * — by an agent over MCP, by authoring, or saved here untouched — holds no `when`, and the form's empty object in its
 * place was a group with no rules, which the builder could not draw: editing such a binding took the builder down.
 */
export const ruleGroupOf = (when: unknown): RuleGroup | undefined =>
  typeof when === 'object' && when !== null && Array.isArray((when as { rules?: unknown }).rules)
    ? (when as RuleGroup)
    : undefined;

/** A condition worth keeping: one rule at least. An empty group is no condition, and is not written. */
export const keptCondition = (when: unknown): RuleGroup | undefined => {
  const group = ruleGroupOf(when);

  return group && group.rules.length > 0 ? group : undefined;
};
