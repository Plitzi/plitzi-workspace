import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Integrations from './Integrations';

import type { SpaceSlack, SpaceWebhook } from '@plitzi/sdk-shared/notifications';

const { query, mutate, access } = vi.hoisted(() => ({
  query: vi.fn(),
  mutate: vi.fn(),
  access: { manages: true }
}));

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ query, mutate }) }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({
  useSpaceAccess: () => ({ may: () => access.manages })
}));

const HOOK: SpaceWebhook = {
  id: 'w1',
  url: 'https://example.com/hook',
  events: ['comment.opened'],
  enabled: true,
  createdAt: 1,
  lastDelivery: { at: Date.now(), ok: false, error: 'connection refused' }
};
const DOWN = { success: false, error: new Error('Down') };

let kept: { webhooks: SpaceWebhook[]; slack: SpaceSlack | null };

const draw = async () => {
  render(<Integrations />);
  await act(() => Promise.resolve());
};
const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
    await Promise.resolve();
  });
};
const readsOf = (key: string) => query.mock.calls.filter(([asked]) => asked === key).length;

beforeEach(() => {
  vi.clearAllMocks();
  access.manages = true;
  kept = { webhooks: [HOOK], slack: null };
  query.mockImplementation((key: string) =>
    Promise.resolve(key === 'SpaceIntegrations' ? { success: true, result: { SpaceIntegrations: kept } } : DOWN)
  );
});

describe('where the space’s events go', () => {
  it('is for who manages the space: nothing is asked for anyone else', async () => {
    access.manages = false;
    await draw();

    expect(screen.getByRole('status').textContent).toContain('Only people who manage the space');
    expect(query).not.toHaveBeenCalled();
  });

  // Read as none, a webhook that is there would be made again.
  it('says it could not be read, instead of offering an empty list', async () => {
    query.mockResolvedValue(DOWN);
    await draw();

    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
    expect(screen.queryByLabelText('New webhook')).toBeNull();
  });

  it('makes a webhook and shows its secret until closed', async () => {
    await draw();
    fireEvent.change(screen.getByLabelText('New webhook'), { target: { value: ' https://example.com/new ' } });
    fireEvent.click(document.getElementById('new-webhook-comment.opened') as HTMLElement);
    mutate.mockResolvedValue({ success: true, result: { webhook: HOOK, secret: 'whsec_1' } });
    await press('Add webhook');

    const [, asked] = mutate.mock.calls[0] as [string, { url: string; events: string[] }];
    expect(asked.url).toBe('https://example.com/new');
    expect(asked.events).not.toContain('comment.opened');
    expect(screen.getByText('whsec_1')).toBeTruthy();
    expect(readsOf('SpaceIntegrations')).toBe(2);
  });

  it('says why one was refused, and keeps what was typed', async () => {
    await draw();
    fireEvent.change(screen.getByLabelText('New webhook'), { target: { value: 'https://10.0.0.1' } });
    mutate.mockResolvedValue(DOWN);
    await press('Add webhook');

    expect(screen.getByText('The webhook could not be created.')).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('New webhook').value).toBe('https://10.0.0.1');
  });

  it('says how a webhook’s last send went, and does what is asked of it out loud', async () => {
    await draw();
    expect(screen.getByText(/connection refused/)).toBeTruthy();
    mutate.mockResolvedValue({ success: true, result: 1 });
    await press('Send a test');
    fireEvent.click(screen.getByLabelText('On'));
    await act(() => Promise.resolve());
    await press('Remove');

    // Not silent: a refusal of any of them is said by the network, in the server's words.
    expect(mutate.mock.calls).toEqual([
      ['SpaceWebhookPing', { id: 'w1' }],
      ['SpaceWebhookUpdate', { id: 'w1', enabled: false }],
      ['SpaceWebhookRemove', { id: 'w1' }]
    ]);
  });

  it('never says nothing was sent when its deliveries could not be read', async () => {
    await draw();
    await press('Deliveries');
    expect(screen.getByText('The deliveries could not be loaded.')).toBeTruthy();
    expect(screen.queryByText('Nothing sent yet.')).toBeNull();

    await press('Hide deliveries');
    query.mockResolvedValue({ success: true, result: { SpaceWebhookDeliveries: [] } });
    await press('Deliveries');
    expect(screen.getByText('Nothing sent yet.')).toBeTruthy();
  });

  it('keeps the Slack channel, and takes it away', async () => {
    kept.slack = { url: 'https://hooks.slack.com/a', events: ['release.published'] };
    await draw();
    const slack = within(screen.getByRole('region', { name: 'Slack' }));
    expect(slack.getByLabelText<HTMLInputElement>('Incoming webhook').value).toBe('https://hooks.slack.com/a');

    mutate.mockResolvedValue({ success: true, result: null });
    await act(async () => {
      fireEvent.click(slack.getByRole('button', { name: 'Remove' }));
      await Promise.resolve();
    });
    expect(mutate).toHaveBeenCalledWith('SpaceSetSlack', { url: '', events: [] }, true);
    expect(slack.getByLabelText<HTMLInputElement>('Incoming webhook').value).toBe('');
  });
});
