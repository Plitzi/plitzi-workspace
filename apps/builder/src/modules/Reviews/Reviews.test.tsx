import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Reviews from './Reviews';
import ReviewsContext from './ReviewsContext';

import type { ReviewsContextValue } from './ReviewsContext';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';

vi.mock('@pmodules/Notifications/components/TeamMetrics', () => ({ default: () => null }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: () => ({
    data: [
      {
        environment: 'production',
        revision: 4,
        description: 'Spring menu',
        publishedAt: '2026-12-10T10:00:00Z',
        by: null,
        domains: [],
        previewUrl: ''
      }
    ]
  })
}));

const review = (overrides: Partial<VersionReview> = {}): VersionReview => ({
  id: 'r1',
  environment: 'production',
  revision: 4,
  description: 'Spring menu',
  requestedBy: { userId: 1, name: 'ana' },
  requestedAt: 1,
  reviewers: [{ userId: 2, name: 'bruno' }],
  verdicts: [],
  status: 'open',
  waitingFor: ['1 approval of the team'],
  ...overrides
});

const draw = (overrides: Partial<ReviewsContextValue> = {}) => {
  const value: ReviewsContextValue = {
    reviews: [review()],
    policies: [],
    approvers: [
      { userId: 1, name: 'ana' },
      { userId: 2, name: 'bruno' }
    ],
    viewerId: 2,
    loading: false,
    failed: false,
    canRequest: true,
    canDecide: true,
    canManage: false,
    waitingForYou: 1,
    askFor: vi.fn(),
    focusReview: vi.fn(),
    request: vi.fn(() => Promise.resolve(true)),
    decide: vi.fn(() => Promise.resolve(true)),
    withdraw: vi.fn(() => Promise.resolve(true)),
    setPolicy: vi.fn(() => Promise.resolve(true)),
    clientLink: vi.fn(() => Promise.resolve('https://shop.test/?plitzi-review=t')),
    compare: vi.fn(),
    pageStatus: new Map(),
    refreshPages: vi.fn(),
    ...overrides
  };
  render(
    <ReviewsContext value={value}>
      <Reviews />
    </ReviewsContext>
  );

  return value;
};

describe('the Reviews panel', () => {
  it('lets a reviewer approve a version, and asks for a note before changes', async () => {
    const { decide } = draw();

    expect(screen.getByText('Version 4')).toBeTruthy();
    expect(screen.getByText('Waiting for 1 approval of the team.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ask for changes' }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith('r1', 'approved', ''));
  });

  it('never offers who asked to decide on their own review', () => {
    draw({ viewerId: 1 });

    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeTruthy();
  });

  it('asks for a review of a snapshot, of the people picked', async () => {
    const { request } = draw({ reviews: [], draft: { environment: 'production', revision: 4 }, viewerId: 1 });

    fireEvent.click(screen.getByLabelText('@bruno'));
    fireEvent.click(screen.getByRole('button', { name: 'Ask for review' }));
    await waitFor(() => expect(request).toHaveBeenCalledWith({ environment: 'production', revision: 4 }, [2], ''));
  });

  it('folds the ask behind its button, and folds it away again', () => {
    draw({ reviews: [], viewerId: 1 });

    expect(screen.queryByLabelText('Note')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ask for a review' }));
    expect(screen.getByLabelText('Note')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Note')).toBeNull();
  });

  it('says what publishing each environment takes, and lets who manages change one', async () => {
    const { setPolicy } = draw({
      canManage: true,
      gate: { included: true, requires: null, upgradeUrl: null },
      policies: [{ environment: 'production', approvals: 1, client: true }]
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Rules' }));
    expect(screen.getByText('Needs 1 approval from the team and the client’s')).toBeTruthy();
    expect(screen.getAllByText('Publishes straight away')).toHaveLength(2);

    fireEvent.click(screen.getAllByRole('button', { name: 'Change' })[2]);
    fireEvent.click(screen.getByRole('radio', { name: '2 people' }));
    await waitFor(() => expect(setPolicy).toHaveBeenCalledWith('production', 2, true));
  });

  it('shows what publishing takes to whoever may not change it, without its controls', () => {
    draw({ canManage: false, gate: { included: true, requires: null, upgradeUrl: null } });

    fireEvent.click(screen.getByRole('tab', { name: 'Rules' }));
    expect(screen.getAllByText('Publishes straight away')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
  });

  it('sets the version beside the draft to compare', () => {
    const { compare } = draw();

    fireEvent.click(screen.getByRole('button', { name: 'Compare with the draft' }));
    expect(compare).toHaveBeenCalledWith(
      expect.objectContaining({ from: { environment: 'production', revision: 4 }, to: { environment: 'main' } })
    );
  });

  // A branch's review, its branch said apart, was titled and compared as a revision of the draft.
  it('names a branch’s review as the branch, compares it with the draft as the branch, and offers no version before', () => {
    const { compare } = draw({ reviews: [review({ environment: 'main', branch: 'menu', revision: 4 })] });

    expect(screen.getByText('Branch menu at change 4')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Compare with the one before' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Compare with the draft' }));
    expect(compare).toHaveBeenCalledWith(
      expect.objectContaining({ from: { environment: 'main', branch: 'menu' }, to: { environment: 'main' } })
    );
  });

  it('compares a snapshot’s review with the one before, by its revision', () => {
    const { compare } = draw();

    fireEvent.click(screen.getByRole('button', { name: 'Compare with the one before' }));
    expect(compare).toHaveBeenCalledWith(
      expect.objectContaining({
        from: { environment: 'production', revision: 3 },
        to: { environment: 'production', revision: 4 }
      })
    );
  });
});
