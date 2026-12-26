import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import AppContext from '@pmodules/App/AppContext';
import { FAILING, fakeStandings } from '@pmodules/Tests/tests/fakeStandings';

import Reviews from './Reviews';
import ReviewsContext from './ReviewsContext';

import type { ReviewsContextValue } from './ReviewsContext';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';
import type { AppContextValue } from '@pmodules/App/AppContext';

const tests = fakeStandings();
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({ ...tests.network, place: { environment: 'main' } })
}));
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
    pageStatus: new Map(),
    refreshPages: vi.fn(),
    ...overrides
  };
  tests.reset();
  compareBranch.mockClear();
  compareVersion.mockClear();
  render(
    <AppContext value={{ compareBranch, compareVersion } as unknown as AppContextValue}>
      <ReviewsContext value={value}>
        <Reviews />
      </ReviewsContext>
    </AppContext>
  );

  return value;
};

const compareBranch = vi.fn();
const compareVersion = vi.fn();

/** A review's row opened: its people, its decision and its actions shown. */
const opened = (title: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(title) }));

/** An item of a review's menu, chosen. */
const fromMenu = (title: string, item: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name: `More for ${title}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
};

describe('the Reviews panel', () => {
  it('lets a reviewer approve a version, and asks for a note before changes', async () => {
    const { decide } = draw();

    expect(screen.getByText('Needs your review · 1')).toBeTruthy();
    opened('Version 4');
    expect(screen.getByText('Waiting for 1 approval of the team.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ask for changes' }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith('r1', 'approved', ''));
  });

  it('shows whoever decides how the space’s tests stand on what is reviewed, holding nothing back', async () => {
    draw();
    tests.standing = FAILING;
    opened('Version 4');

    expect(await screen.findByText('Order a coffee')).toBeTruthy();
    expect(tests.asked).toEqual([{ environment: 'production', revision: 4 }]);
    expect(screen.queryByRole('button', { name: /anyway/u })).toBeNull();
  });

  it('never offers who asked to decide on their own review, and withdraws it from its menu', () => {
    const { withdraw } = draw({ viewerId: 1 });
    opened('Version 4');

    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    fromMenu('Version 4', /Withdraw the review/);
    expect(withdraw).toHaveBeenCalledWith('r1');
  });

  // Approved, its card still offered a verdict, as though it waited on the reader to approve it again.
  it('offers no verdict on a review decided — said as who approved it', () => {
    draw({
      reviews: [
        review({
          status: 'approved',
          waitingFor: [],
          verdicts: [{ by: { userId: 2, name: 'bruno' }, verdict: 'approved', at: 1 }]
        })
      ]
    });

    fireEvent.click(screen.getByRole('button', { name: /Done · 1/ }));
    opened('Version 4');
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change your decision' })).toBeNull();
    expect(screen.getByText('approved')).toBeTruthy();
  });

  it('says a reviewer’s own verdict on a review still deciding, and lets them change it on purpose', () => {
    draw({
      reviews: [
        review({
          waitingFor: ['1 more approval'],
          verdicts: [{ by: { userId: 2, name: 'bruno' }, verdict: 'approved', at: 1 }]
        })
      ]
    });

    opened('Version 4');
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Change your decision' }));
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy();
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

  it('sets a snapshot’s review beside the draft where the canvas is, in the preview', () => {
    draw();
    opened('Version 4');

    fireEvent.click(screen.getByRole('button', { name: 'Compare with the draft' }));
    expect(compareVersion).toHaveBeenCalledWith({
      version: { environment: 'production', revision: 4, title: 'Version 4' }
    });
  });

  // A branch's review compared outside the builder, apart from how the branch's own card compares it.
  it('names a branch’s review as the branch, and compares it as its card does, in the builder', () => {
    draw({ reviews: [review({ environment: 'main', branch: 'menu', revision: 4 })] });

    expect(screen.getByText('Branch menu at change 4')).toBeDefined();
    opened('Branch menu at change 4');
    fireEvent.click(screen.getByRole('button', { name: 'Compare with the draft' }));
    expect(compareBranch).toHaveBeenCalledWith('menu');
  });

  // Compared in a view of its own, over the builder, as though it were somewhere else.
  it('compares a snapshot’s review with the one before in the preview too, from its menu', () => {
    draw();
    opened('Version 4');

    fromMenu('Version 4', /Compare with the previous one/);
    expect(compareVersion).toHaveBeenCalledWith({
      version: { environment: 'production', revision: 4, title: 'Version 4' },
      against: { environment: 'production', revision: 3, title: 'Version 3' }
    });
  });
});
