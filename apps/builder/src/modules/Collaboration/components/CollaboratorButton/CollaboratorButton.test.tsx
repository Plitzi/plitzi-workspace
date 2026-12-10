import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

import CollaboratorButton from './CollaboratorButton';

import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';
import type { CollaboratorPlacesContextValue } from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

const person = (instanceId: string, firstName: string) =>
  ({ instanceId, color: '#200c40', user: { firstName, surName: 'Ruiz' } }) as unknown as SubscriptionCollaborator;

const mount = (following?: string) => {
  const follow = vi.fn();
  const value: CollaboratorPlacesContextValue = {
    placeOf: () => undefined,
    shown: vi.fn(),
    follow,
    unfollow: vi.fn(),
    acrossPages: true,
    setAcrossPages: vi.fn(),
    following
  };
  render(
    <CollaboratorPlacesContext value={value}>
      <CollaboratorButton collaborator={person('ana', 'Ana')} />
      <CollaboratorButton collaborator={person('luis', 'Luis')} />
    </CollaboratorPlacesContext>
  );

  return follow;
};

describe('CollaboratorButton', () => {
  it('follows the collaborator pressed', () => {
    const follow = mount();

    fireEvent.click(screen.getByRole('button', { name: 'Follow Ana Ruiz' }));

    expect(follow).toHaveBeenCalledWith('ana');
  });

  // Their own colour can be one the header hardly shows (a dark one on the dark theme): it is said in words too.
  it('says in the header whom the builder follows, and sets the others back', () => {
    mount('ana');

    const followed = screen.getByRole('button', { name: 'Stop following Ana Ruiz' });
    expect(followed.getAttribute('aria-pressed')).toBe('true');
    expect(followed.textContent).toContain('Following');
    expect(screen.getByRole('button', { name: 'Follow Luis Ruiz' }).className).toContain('opacity-50');
  });
});
