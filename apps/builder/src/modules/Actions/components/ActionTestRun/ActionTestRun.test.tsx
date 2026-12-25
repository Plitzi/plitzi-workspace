import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ActionTestRun from './ActionTestRun';

import type { ActionDocument, ActionRunReport, ElementInteraction } from '@plitzi/sdk-shared';

const trigger = (id: string, action: string, params: Record<string, unknown> = {}): ElementInteraction => ({
  id,
  title: action,
  action,
  type: 'trigger',
  params,
  preview: {},
  flowId: '',
  beforeNode: '',
  afterNode: '',
  enabled: true,
  elementId: ''
});

const documentOf = (...nodes: ElementInteraction[]): ActionDocument => ({
  name: 'sign-up',
  nodes: Object.fromEntries(nodes.map(node => [node.id, node]))
});

const report = (extra: Partial<ActionRunReport> = {}): ActionRunReport => ({
  runId: 'r1',
  status: 'completed',
  output: { ok: true },
  trace: [],
  steps: [],
  ...extra
});

const draw = (document: ActionDocument, onRun = vi.fn().mockResolvedValue(report())) => {
  render(<ActionTestRun document={document} disabled={false} onRun={onRun} />);

  return onRun;
};

const run = () => fireEvent.click(screen.getByRole('button', { name: /Run/ }));

const call = trigger('t', 'call', { input: '{"email":{"type":"text","label":"Email","required":true}}' });

describe('a test run of an action', () => {
  it('sends what is typed in the fields its trigger declares', async () => {
    const onRun = draw(documentOf(call));
    fireEvent.change(screen.getByPlaceholderText('text'), { target: { value: 'ana@example.com' } });
    run();

    await waitFor(() => expect(onRun).toHaveBeenCalledWith({ email: 'ana@example.com' }, 'call'));
    expect(await screen.findByText(/completed — \{"ok":true\}/)).toBeTruthy();
  });

  it('delivers a webhook’s body as its endpoint does: its keys, and the whole of it as the payload', async () => {
    const onRun = draw(documentOf(trigger('w', 'webhook')));
    fireEvent.change(screen.getByPlaceholderText('{ }'), { target: { value: '{"order":7}' } });
    run();

    await waitFor(() => expect(onRun).toHaveBeenCalledWith({ order: 7, payload: { order: 7 } }, 'webhook'));
  });

  it('says a body that is not JSON, and runs nothing', async () => {
    const onRun = draw(documentOf(trigger('w', 'webhook')));
    fireEvent.change(screen.getByPlaceholderText('{ }'), { target: { value: '{order' } });
    run();

    expect(await screen.findByText(/JSON/, { selector: 'span.text-xs' })).toBeTruthy();
    expect(onRun).not.toHaveBeenCalled();
  });

  it('says which step failed and why', async () => {
    const failed = report({
      status: 'failed',
      output: {},
      trace: [{ node: { title: 'Send the email' }, status: 'failed', result: { error: 'The mail server refused it.' } }]
    });
    draw(documentOf(call), vi.fn().mockResolvedValue(failed));
    run();

    expect(await screen.findByText('Send the email')).toBeTruthy();
    expect(screen.getByText('The mail server refused it.')).toBeTruthy();
  });

  it('runs nothing with no way in, and says what is missing', () => {
    draw(documentOf());

    expect(screen.getByText(/Nothing can start this action yet/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Run/ }).disabled).toBe(true);
  });
});
