import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FAILING, fakeStandings } from '@pmodules/Tests/tests/fakeStandings';

import SnapshotForm from './SnapshotForm';

const fake = fakeStandings();
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => fake.network }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ default: () => ({ locked: () => undefined }) }));
vi.mock('@pmodules/Space/hooks/useSpaceIssues', () => ({ default: () => ({ issues: undefined }) }));
vi.mock('../../hooks/useLatestSnapshots', async importOriginal => ({
  ...(await importOriginal<typeof import('../../hooks/useLatestSnapshots')>()),
  default: () => ({ byEnvironment: {}, newest: { environment: 'production' }, loading: false })
}));
vi.mock('../../components/ChangesSummary', () => ({
  default: () => null,
  useVersionChanges: () => ({ changes: undefined, loading: false })
}));
vi.mock('../../components/VersionContents', () => ({ default: () => null }));
vi.mock('../../components/SnapshotPruneNotice', () => ({ default: () => null }));

const save = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Save version' });

describe('saving a version beside the space’s tests', () => {
  beforeEach(fake.reset);

  it('is saved whatever they come to, and says they are for publishing it', async () => {
    fake.standing = FAILING;
    const onSubmit = vi.fn();
    render(<SnapshotForm onSubmit={onSubmit} />);
    expect(await screen.findByText(/saved either way/u)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Save anyway/u })).toBeNull();

    fireEvent.click(save());
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[1]).not.toHaveProperty('despiteTests');
  });

  it('waits for them where a domain shows it as it is saved, or for a reason', async () => {
    fake.standing = FAILING;
    fake.followers = ['www.acme.com'];
    const onSubmit = vi.fn();
    render(<SnapshotForm onSubmit={onSubmit} />);
    expect(await screen.findByText(/www\.acme\.com shows each new Production version at once/u)).toBeTruthy();
    expect(save().disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Save anyway…' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Why go on/u }), { target: { value: 'Closed today' } });
    expect(save().disabled).toBe(false);
    fireEvent.click(save());
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(undefined, expect.objectContaining({ despiteTests: 'Closed today' }))
    );
  });
});
