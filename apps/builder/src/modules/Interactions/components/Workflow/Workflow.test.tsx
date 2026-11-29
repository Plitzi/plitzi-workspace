import { act, render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import Workflow from './Workflow';

describe('Workflow', () => {
  it('should render successfully', async () => {
    const { baseElement } = render(<Workflow nodes={{}} />);

    // The provider loads its data sources from an effect and stores them a tick later; that update belongs in `act`.
    await act(async () => {
      await Promise.resolve();
    });

    expect(baseElement).toBeTruthy();
  });
});

const node = (id: string, type: 'trigger' | 'task', extra: Record<string, unknown> = {}) => ({
  id,
  type,
  title: '',
  action: type === 'trigger' ? 'call' : 'email.send',
  params: {},
  preview: {},
  elementId: '',
  beforeNode: '',
  afterNode: '',
  flowId: 't',
  enabled: true,
  ...extra
});

const definitions = [
  { action: 'call', title: 'When a page calls it', type: 'trigger' as const, params: {}, preview: {} },
  { action: 'email.send', title: 'Send an email', type: 'task' as const, params: {}, preview: {} }
];

// A server action was one long column of open cards; a step's fields could not be read beside the flow they are in.
describe('Workflow — split', () => {
  it('lists the steps by name, opens the trigger first and another step when chosen', async () => {
    const nodes = {
      t: node('t', 'trigger', { afterNode: 'a' }),
      a: node('a', 'task', { beforeNode: 't', title: 'Tell the visitor' })
    };
    const { getByRole, getAllByText } = render(
      <Workflow layout="split" stepType="task" nodes={nodes} nodeDefinitions={definitions} />
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(getByRole('button', { current: 'step' }).textContent).toContain('When a page calls it');
    await act(async () => {
      getAllByText('Tell the visitor')[0].click();
      await Promise.resolve();
    });
    expect(getByRole('button', { current: 'step' }).textContent).toContain('Tell the visitor');
    // The inspector holds the chosen step's own title, to rename it.
    expect(document.querySelector<HTMLInputElement>('input[value="Tell the visitor"]')?.value).toBe('Tell the visitor');
  });

  it('marks a step a check outside the editor found wrong', async () => {
    const nodes = { t: node('t', 'trigger', { afterNode: 'a' }), a: node('a', 'task', { beforeNode: 't' }) };
    const { getAllByTitle } = render(
      <Workflow layout="split" stepType="task" nodes={nodes} nodeDefinitions={definitions} issues={{ a: 'danger' }} />
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(getAllByTitle('Something here asks for a look')).toHaveLength(1);
  });
});
