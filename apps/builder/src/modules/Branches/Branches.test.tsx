import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Branches from './Branches';

const mutate = vi.fn(() => Promise.resolve({}));

vi.mock('@pmodules/Network/hooks/useActivityAdded', () => ({ default: () => undefined }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({
    mutate,
    place: { environment: 'main' },
    subscriptionManager: { subscribe: () => () => undefined }
  })
}));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: (query: string) => ({
    data: query === 'SpaceBranches' ? { branches: [], gate: { included: true } } : { changes: [], more: false },
    mutate: () => Promise.resolve()
  })
}));

describe('Branches', () => {
  beforeEach(() => mutate.mockClear());

  it('makes the branch its form names, the way Enter sends it', async () => {
    render(<Branches />);
    fireEvent.click(screen.getByRole('button', { name: 'Try a change separately' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' spring-menu ' } });
    fireEvent.submit(screen.getByRole('form', { name: 'New branch' }));

    await waitFor(() => expect(screen.queryByRole('form', { name: 'New branch' })).toBeNull());
    expect(mutate).toHaveBeenCalledWith('SpaceBranchCreate', { name: 'spring-menu' }, true);
  });

  it('asks for nothing without a name', () => {
    render(<Branches />);
    fireEvent.click(screen.getByRole('button', { name: 'Try a change separately' }));
    fireEvent.submit(screen.getByRole('form', { name: 'New branch' }));

    expect(mutate).not.toHaveBeenCalled();
  });
});
