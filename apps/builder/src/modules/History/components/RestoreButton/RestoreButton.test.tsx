import { CombinedGraphQLErrors } from '@apollo/client/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';

import RestoreButton from './RestoreButton';
import ActivityRefreshContext from '../../ActivityRefreshContext';

import type { TSpaceRestoreElementMutation } from '@plitzi/sdk-shared/network';
import type { ContextType } from 'react';

/** What the person answers the dialog: `true` to go on, nothing when they close it. */
const dialog = vi.hoisted((): { answer: true | undefined; asked: (...args: unknown[]) => void } => ({
  answer: true,
  asked: vi.fn()
}));
const toast = vi.hoisted(() => vi.fn());
const mutate = vi.hoisted(() => vi.fn());
const access = vi.hoisted(() => ({ edit: true }));

vi.mock('@plitzi/plitzi-ui/Modal', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Modal')>()),
  useModal: () => ({
    showModal: () => undefined,
    showDialog: (...args: unknown[]) => {
      dialog.asked(...args);

      return Promise.resolve(dialog.answer);
    }
  })
}));
vi.mock('@plitzi/plitzi-ui/Toast', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Toast')>()),
  useToast: () => ({ addToast: toast })
}));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate }) }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({
  useSpaceAccess: () => ({ may: (permission: string) => permission !== 'spaceUpdate' || access.edit })
}));

const emit = vi.fn(() => Promise.resolve());
const refresh = vi.fn();

const done = (over: Partial<TSpaceRestoreElementMutation> = {}) => ({
  success: true,
  result: { updated: [], restored: ['hero', 'title'], skipped: [], schema: { flat: [] }, ...over }
});

const refused = (reason: string, message: string, missing?: string[]) => ({
  success: false,
  error: new CombinedGraphQLErrors({ errors: [{ message, extensions: { reason, ...(missing ? { missing } : {}) } }] })
});

const draw = () =>
  render(
    <EventBridgeContext value={{ eventBridge: { emit } } as unknown as ContextType<typeof EventBridgeContext>}>
      <ActivityRefreshContext value={refresh}>
        <RestoreButton seq={128} elementId="title" />
      </ActivityRefreshContext>
    </EventBridgeContext>
  );

const press = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Restore “title” as it was before this change' }));

beforeEach(() => {
  vi.clearAllMocks();
  dialog.answer = true;
  access.edit = true;
});

describe('RestoreButton', () => {
  it('restores, applies the schema the server answers as already saved, and says what came back', async () => {
    mutate.mockResolvedValueOnce(done({ updated: ['title'], restored: [] }));
    draw();

    press();

    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(mutate).toHaveBeenCalledWith(
      'SpaceRestoreElement',
      { seq: 128, elementId: 'title', withAncestors: false },
      true
    );
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdate', { flat: [] }, true);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(
      '“title” is as it was before that change.',
      expect.objectContaining({ appeareance: 'success' })
    );
    expect(dialog.asked).not.toHaveBeenCalled();
  });

  it('asks before bringing back the ancestors gone with it, and brings them back when told', async () => {
    mutate
      .mockResolvedValueOnce(refused('ancestors-missing', 'Its parent is gone too', ['hero']))
      .mockResolvedValueOnce(done());
    draw();

    press();

    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(dialog.asked).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenLastCalledWith(
      'SpaceRestoreElement',
      { seq: 128, elementId: 'title', withAncestors: true },
      true
    );
    expect(toast).toHaveBeenCalledWith(
      '“title” is back, with “hero”.',
      expect.objectContaining({ appeareance: 'success' })
    );
  });

  it('restores nothing when the person says no to the ancestors', async () => {
    dialog.answer = undefined;
    mutate.mockResolvedValueOnce(refused('ancestors-missing', 'Its parent is gone too', ['hero']));
    draw();

    press();

    await waitFor(() => expect(dialog.asked).toHaveBeenCalled());
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(emit).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it('says the server’s refusal in its own words', async () => {
    mutate.mockResolvedValueOnce(refused('added-by-change', 'Element "title" did not exist before this change'));
    draw();

    press();

    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast).toHaveBeenCalledWith(
      'Element "title" did not exist before this change',
      expect.objectContaining({ appeareance: 'error' })
    );
    expect(emit).not.toHaveBeenCalled();
  });

  it('is offered to nobody who may not edit the space', () => {
    access.edit = false;
    draw();

    expect(screen.queryByRole('button')).toBeNull();
  });
});
