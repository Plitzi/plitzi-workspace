import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

import FollowingBar from './FollowingBar';

import type { CollaboratorPlacesContextValue } from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';

vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStore: () => [[{ instanceId: 'ana', color: '#f00', user: { firstName: 'Ana', surName: 'Ruiz' } }]]
}));

const mount = (value: Partial<CollaboratorPlacesContextValue>) => {
  const context: CollaboratorPlacesContextValue = {
    placeOf: () => undefined,
    shown: vi.fn(),
    follow: vi.fn(),
    unfollow: vi.fn(),
    acrossPages: true,
    setAcrossPages: vi.fn(),
    ...value
  };
  render(
    <CollaboratorPlacesContext value={context}>
      <FollowingBar />
    </CollaboratorPlacesContext>
  );

  return context;
};

describe('FollowingBar', () => {
  it('shows nothing while nobody is followed', () => {
    mount({});

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says whom the canvas follows, lets it keep to the page open, and stops', () => {
    const context = mount({ following: 'ana' });

    expect(screen.getByRole('status').textContent).toContain('Following Ana Ruiz');

    fireEvent.click(screen.getByLabelText('Onto other pages'));
    expect(context.setAcrossPages).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(context.unfollow).toHaveBeenCalled();
  });
});
