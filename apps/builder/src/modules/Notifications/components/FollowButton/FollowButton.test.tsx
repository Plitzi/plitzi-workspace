import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import FollowButton from './FollowButton';

import type { Follow } from '@plitzi/sdk-shared/notifications';

const { query, mutate } = vi.hoisted(() => ({ query: vi.fn(), mutate: vi.fn() }));

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ query, mutate }) }));

const draw = async (follows: Follow[]) => {
  query.mockResolvedValue({ success: true, result: { SpaceFollows: follows } });
  render(<FollowButton target={{ kind: 'element', id: 'hero' }} />);
  await act(() => Promise.resolve());
};
const press = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button'));
    await Promise.resolve();
  });
};
const pressed = () => screen.getByRole('button').getAttribute('aria-pressed');

beforeEach(() => vi.clearAllMocks());

it('says whether this one is followed, never another of the same name or one muted', async () => {
  await draw([
    { target: { kind: 'page', id: 'hero' }, mode: 'follow' },
    { target: { kind: 'element', id: 'hero' }, mode: 'mute' }
  ]);

  expect(pressed()).toBe('false');
});

it('follows and stops, and stays as it was when refused — said by the network', async () => {
  await draw([]);
  mutate.mockResolvedValue({ success: false, error: new Error('Down') });
  await press();
  expect(pressed()).toBe('false');

  mutate.mockResolvedValue({ success: true, result: [] });
  await press();
  expect(mutate).toHaveBeenLastCalledWith('SpaceFollow', { kind: 'element', id: 'hero', mode: 'follow' });
  expect(pressed()).toBe('true');

  await press();
  expect(mutate).toHaveBeenLastCalledWith('SpaceFollow', { kind: 'element', id: 'hero' });
  expect(pressed()).toBe('false');
});
