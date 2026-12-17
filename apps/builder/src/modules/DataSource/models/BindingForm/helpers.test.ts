import { describe, expect, it } from 'vitest';

import { keptCondition, ruleGroupOf } from './helpers';

// A binding an agent wrote holds no `when`: the form put `{}` in its place, a group with no rules, and the query builder
// took the builder down as the binding was edited.
describe('a binding’s condition in the form', () => {
  const rule = { id: 'r1', field: 'state.on', operator: '=', value: 'true' };

  it('is handed to the query builder only as a group with rules', () => {
    expect(ruleGroupOf(undefined)).toBeUndefined();
    expect(ruleGroupOf({})).toBeUndefined();
    expect(ruleGroupOf({ combinator: 'and' })).toBeUndefined();
    expect(ruleGroupOf({ combinator: 'and', rules: [] })).toEqual({ combinator: 'and', rules: [] });
  });

  it('is written only when it has a rule', () => {
    expect(keptCondition({ combinator: 'and', rules: [] })).toBeUndefined();
    expect(keptCondition({})).toBeUndefined();
    expect(keptCondition({ combinator: 'and', rules: [rule] })).toEqual({ combinator: 'and', rules: [rule] });
  });
});
