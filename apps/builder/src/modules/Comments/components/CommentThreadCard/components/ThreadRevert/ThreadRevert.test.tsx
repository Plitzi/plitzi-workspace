import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';

import ThreadRevert from './ThreadRevert';
import threadOf from '../../../../tests/threadOf';
import WithComments from '../../../../tests/WithComments';

import type { ComponentProps } from 'react';

const said = vi.hoisted(() => ({ confirm: vi.fn(), mutate: vi.fn(), toast: vi.fn() }));

vi.mock('@plitzi/sdk-style/builder', () => ({ useConfirm: () => said.confirm }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: said.mutate }) }));
vi.mock('@plitzi/plitzi-ui/Toast', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Toast')>()),
  useToast: () => ({ addToast: said.toast })
}));

const emit = vi.fn();
const replaceThread = vi.fn();
// The one method of the bridge it reaches.
const bridge = { eventBridge: { emit } } as unknown as ComponentProps<typeof EventBridgeContext>['value'];
const draw = (changesMade?: number) =>
  render(
    <EventBridgeContext value={bridge}>
      <WithComments value={{ replaceThread }}>
        <ThreadRevert thread={threadOf('a', 'addressed', { changesMade })} />
      </WithComments>
    </EventBridgeContext>
  );
const undo = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /^Undo its/ }));
    await Promise.resolve();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  said.confirm.mockResolvedValue(true);
});

describe('undoing what was done for a thread', () => {
  it('is offered only when something was', () => {
    draw();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('puts the elements and the thread as they came back, and says what did not', async () => {
    const thread = threadOf('a', 'open');
    said.mutate.mockResolvedValue({
      success: true,
      result: { schema: { flat: {} }, thread, restored: ['hero'], removed: [], skipped: [], notUndone: ['the theme'] }
    });
    draw(2);
    said.confirm.mockResolvedValueOnce(false);
    await undo();
    expect(said.mutate).not.toHaveBeenCalled();

    await undo();
    expect(said.mutate).toHaveBeenCalledWith('SpaceCommentRevert', { threadId: 'a' }, true);
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdate', { flat: {} }, true);
    expect(replaceThread).toHaveBeenCalledWith(thread);
    expect(said.toast.mock.calls[0][0]).toContain('not undone: the theme');
  });

  it('says it was refused, and touches nothing', async () => {
    said.mutate.mockResolvedValue({ success: false, error: new Error('Down') });
    draw(1);
    await undo();
    expect(said.toast.mock.calls[0]).toEqual([
      'Its changes could not be undone.',
      expect.objectContaining({ appeareance: 'error' })
    ]);
    expect(emit).not.toHaveBeenCalled();
    expect(replaceThread).not.toHaveBeenCalled();
  });
});
