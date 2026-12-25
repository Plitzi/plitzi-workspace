import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import TidyUp from './TidyUp';
import threadOf from '../../tests/threadOf';
import WithComments from '../../tests/WithComments';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

const confirm = vi.hoisted(() => vi.fn());

vi.mock('@plitzi/sdk-style/builder', () => ({ useConfirm: () => confirm }));
vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStore: () => [[{ hero: { id: 'hero', attributes: {}, definition: { rootId: 'home' } } }, {}]]
}));

const setStatus = vi.fn();
const OLD = threadOf('old', 'addressed');
const GONE = threadOf('gone', 'open', { elementId: 'removed' });
const draw = (threads: CommentThread[]) =>
  render(
    <WithComments value={{ threads, setStatus }}>
      <TidyUp />
    </WithComments>
  );
const resolve = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Resolve them' }));
    await Promise.resolve();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  confirm.mockResolvedValue(true);
  setStatus.mockResolvedValue(true);
});

describe('the threads that look done', () => {
  it('are not offered when there are none', () => {
    draw([threadOf('a', 'open'), threadOf('b', 'addressed', { updatedAt: Date.now() })]);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('are resolved at once, once confirmed for what they are', async () => {
    draw([OLD, GONE]);
    expect(screen.getByText(/2 threads look done/)).toBeTruthy();
    confirm.mockResolvedValueOnce(false);
    await resolve();
    expect(setStatus).not.toHaveBeenCalled();

    await resolve();
    expect(confirm).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringMatching(/^1 addressed over a week ago, and 1 on elements no longer in the space/) as string
      })
    );
    expect(setStatus.mock.calls).toEqual([
      ['old', 'resolved'],
      ['gone', 'resolved']
    ]);
  });

  // Each refusal is said: ten of the same were ten notices.
  it('stop at the first one refused', async () => {
    setStatus.mockResolvedValue(false);
    draw([OLD, GONE]);
    await resolve();
    expect(setStatus).toHaveBeenCalledOnce();
    expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(false);
  });
});
