import { describe, expect, it } from 'vitest';

import { keptCondition, missingField, ruleGroupOf } from './helpers';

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

// It was saved with nothing in it, and the space check found it broken later.
describe('what a step of the binding form still needs', () => {
  it('is asked for as that step is left', () => {
    expect(missingField(0, { source: '', to: '' })?.name).toBe('source');
    expect(missingField(0, { source: 'navigation', to: '' })).toBeUndefined();
    expect(missingField(1, { source: 'navigation', to: '' })?.name).toBe('to');
    expect(missingField(1, { source: 'navigation', to: 'content' })).toBeUndefined();
  });
});
