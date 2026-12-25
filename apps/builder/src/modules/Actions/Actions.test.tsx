import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Actions from './Actions';
import ActionsContext from './ActionsContext';

import type { ActionsContextValue } from './ActionsContext';
import type { ActionDocument, SpaceAction } from '@plitzi/sdk-shared';

const { confirm, saving } = vi.hoisted(() => ({
  confirm: vi.fn(),
  saving: { document: { name: 'sign-up', nodes: {} } }
}));

vi.mock('@plitzi/sdk-style/builder', () => ({ useConfirm: () => confirm }));
// The list and the editor are tested apart: here, what opening, saving and deleting do.
vi.mock('./components/ActionList', () => ({
  default: ({
    actions,
    onSelect,
    onRemove,
    onCreate
  }: {
    actions: SpaceAction[];
    onSelect: (id: string) => void;
    onRemove: (id: string) => void;
    onCreate: () => void;
  }) => (
    <div>
      <button onClick={onCreate}>New action</button>
      {actions.map(({ identifier }) => (
        <span key={identifier}>
          <button onClick={() => onSelect(identifier)}>{`Open ${identifier}`}</button>
          <button onClick={() => onRemove(identifier)}>{`Delete ${identifier}`}</button>
        </span>
      ))}
    </div>
  )
}));
vi.mock('./components/ActionForm', () => ({
  default: ({
    action,
    onSubmit
  }: {
    action?: SpaceAction;
    onSubmit: (name: string, document: ActionDocument) => Promise<void>;
  }) => (
    <div>
      <span>{`Editing ${action?.identifier ?? 'a new one'}`}</span>
      <button onClick={() => void onSubmit('sign-up', saving.document)}>Save</button>
    </div>
  )
}));

const signUp: SpaceAction = {
  id: 1,
  identifier: 'sign-up',
  name: 'Sign up',
  document: saving.document,
  createdAt: 1,
  updatedAt: 1
};

const contextOf = (over: Partial<ActionsContextValue> = {}): ActionsContextValue => ({
  actions: { 'sign-up': signUp },
  tasks: [],
  credentials: [],
  deployments: [],
  isLoading: false,
  isReady: true,
  error: '',
  addAction: vi.fn().mockResolvedValue(signUp),
  updateAction: vi.fn().mockResolvedValue(signUp),
  removeAction: vi.fn().mockResolvedValue(true),
  runAction: vi.fn(),
  ...over
});

const draw = (value: ActionsContextValue) =>
  render(
    <ActionsContext value={value}>
      <Actions />
    </ActionsContext>
  );

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  confirm.mockResolvedValue(true);
});

describe('Actions', () => {
  it('stays in the editor when the save is refused, and goes back to the list once it is kept', async () => {
    const updateAction = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce(signUp);
    draw(contextOf({ updateAction }));
    press('Open sign-up');
    press('Save');

    await waitFor(() => expect(updateAction).toHaveBeenCalledWith('sign-up', 'sign-up', saving.document));
    expect(screen.getByText('Editing sign-up')).toBeTruthy();

    press('Save');
    await waitFor(() => expect(screen.getByRole('button', { name: 'New action' })).toBeTruthy());
  });

  it('adds a new one, never writing over the one last open', async () => {
    const value = contextOf();
    draw(value);
    press('New action');
    press('Save');

    await waitFor(() => expect(value.addAction).toHaveBeenCalledWith('sign-up', saving.document));
    expect(value.updateAction).not.toHaveBeenCalled();
  });

  it('shows the list when the one it was left on is gone', () => {
    localStorage.setItem('builder-state', JSON.stringify({ actions: { editing: 'removed' } }));
    draw(contextOf());

    expect(screen.getByRole('button', { name: 'New action' })).toBeTruthy();
  });

  it('deletes one only once it is confirmed', async () => {
    confirm.mockResolvedValueOnce(false);
    const value = contextOf();
    draw(value);
    press('Delete sign-up');
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(value.removeAction).not.toHaveBeenCalled();

    press('Delete sign-up');
    await waitFor(() => expect(value.removeAction).toHaveBeenCalledWith('sign-up'));
  });
});
