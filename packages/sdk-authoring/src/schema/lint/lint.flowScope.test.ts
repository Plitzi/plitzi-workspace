import { describe, expect, it } from 'vitest';

import { addElement, errorsOf, setFlow, step, warningsOf, withChange } from './tests/lintFixture';

import type { ElementInteraction } from '@plitzi/sdk-shared';

const submit = step('sent', 'trigger', 'onSubmit');
const saves = (input: Record<string, string>) =>
  step('saved', 'globalCallback', 'runServerAction', { elementId: 'actions', params: { input } });
const says = (more: Partial<ElementInteraction> = {}) =>
  step('said', 'globalCallback', 'addNotification', { elementId: 'space', params: { content: 'Booked' }, ...more });

const withFlow = (...flow: ElementInteraction[]) =>
  withChange(({ schema }) => {
    addElement(schema, { id: 'booking', type: 'form', attributes: { managedByInteractions: true } });
    setFlow(schema, 'booking', flow);
  });

const completed = {
  combinator: 'and' as const,
  rules: [{ id: 'r', field: 'saved.status', operator: '=' as const, value: 'completed' }]
};

describe('lintSpace / what a step reads of the ones before it', () => {
  it('template-step-unnamed — a submit’s values read without its step', () => {
    expect(errorsOf(withFlow(submit, saves({ email: '{{ values.email }}' })))).toContain('template-step-unnamed');
    expect(errorsOf(withFlow(submit, saves({ email: '{{ sent.values.email }}' })))).not.toContain(
      'template-step-unnamed'
    );
  });

  it('action-outcome-unread — it says it worked whatever the server action answered', () => {
    expect(warningsOf(withFlow(submit, saves({}), says()))).toContain('action-outcome-unread');
    expect(warningsOf(withFlow(submit, saves({}), says({ when: completed })))).not.toContain('action-outcome-unread');
  });

  it('says nothing of a flow that tells what the action answered', () => {
    const told = says({ params: { content: '{{ saved.error }}' } });

    expect(warningsOf(withFlow(submit, saves({}), told))).not.toContain('action-outcome-unread');
  });
});
