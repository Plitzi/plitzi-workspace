import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

import MoreCollaborators from './MoreCollaborators';

import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';
import type { CollaboratorPlacesContextValue } from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

const person = (instanceId: string, firstName: string) =>
  ({ instanceId, color: '#200c40', user: { firstName, surName: 'Ruiz' } }) as unknown as SubscriptionCollaborator;

// A "+1" said someone else was on the space and never who: pressed, it names each, and follows from there.
describe('MoreCollaborators', () => {
  it('names who the count is of, and follows the one pressed', () => {
    const follow = vi.fn();
    const value: CollaboratorPlacesContextValue = {
      placeOf: () => undefined,
      shown: vi.fn(),
      follow,
      unfollow: vi.fn(),
      acrossPages: true,
      setAcrossPages: vi.fn(),
      following: undefined
    };
    render(
      <CollaboratorPlacesContext value={value}>
        <MoreCollaborators hidden={[person('ana', 'Ana'), person('luis', 'Luis')]} className="" />
      </CollaboratorPlacesContext>
    );

    const count = screen.getByRole('button', { name: '2 more people on this space now' });
    expect(count.textContent).toBe('+2');
    expect(screen.queryByText('Ana Ruiz')).toBeNull();

    fireEvent.click(count);
    expect(screen.getByRole('dialog', { name: '2 more people on this space now' })).toBeTruthy();
    expect(screen.getByText('Luis Ruiz')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Follow Ana Ruiz' }));
    expect(follow).toHaveBeenCalledWith('ana');
  });
});
