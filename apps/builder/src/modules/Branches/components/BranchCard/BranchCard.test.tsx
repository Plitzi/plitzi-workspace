import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { ReviewsContext } from '@pmodules/Reviews';

import BranchCard from './BranchCard';
import { branchClosed } from '../../closedBranches';

import type { BranchComparison, BranchSummary } from '@plitzi/sdk-shared/branches';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';
import type { ReviewsContextValue } from '@pmodules/Reviews/ReviewsContext';

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: vi.fn() }));

const comparison: BranchComparison = {
  lines: ['Changed content of link “hero-ritual”'],
  conflicts: [],
  overlaps: [],
  approved: true,
  behind: [],
  alreadyInDraft: false,
  inDraft: [],
  elements: ['hero-ritual']
};

const branch: BranchSummary = {
  name: 'spring',
  environment: 'main',
  createdBy: { userId: 1, name: 'ana' },
  createdAt: 1,
  seq: 3,
  changes: []
};

const approved: VersionReview = {
  id: 'r1',
  environment: 'main',
  branch: 'spring',
  revision: 3,
  requestedBy: { userId: 1, name: 'ana' },
  requestedAt: 1,
  reviewers: [{ userId: 2, name: 'bo' }],
  verdicts: [],
  status: 'approved',
  waitingFor: []
};

const query = vi.fn(() => Promise.resolve({ result: { SpaceBranchCompare: comparison } }));
const mutate = vi.fn(() => Promise.resolve({ result: { SpaceBranchMerge: 1 } }));

const draw = (moved = 0, onChanged = vi.fn()) => (
  <ReviewsContext value={{ reviews: [approved] } as unknown as ReviewsContextValue}>
    <BranchCard branch={branch} tone="sky" current={false} moved={moved} onChanged={onChanged} />
  </ReviewsContext>
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useBuilderNetwork).mockReturnValue({ query, mutate } as unknown as ReturnType<typeof useBuilderNetwork>);
});

describe('a branch’s card at its merge', () => {
  it('closes the branch with its merge unless kept open, as in git', async () => {
    render(draw());
    const close = await screen.findByLabelText('Close the branch');

    expect((close as HTMLInputElement).checked).toBe(true);
    fireEvent.click(close);
    fireEvent.click(screen.getByRole('button', { name: 'Merge into the draft' }));

    await waitFor(() =>
      expect(mutate).toHaveBeenCalledWith('SpaceBranchMerge', { name: 'spring', choices: {}, close: false }, true)
    );
  });

  // Merged and closed from its card, the space moving on asked the comparison of a branch gone, and was answered 404.
  it('asks nothing more of a branch its merge closed', async () => {
    const view = render(draw());
    fireEvent.click(await screen.findByRole('button', { name: 'Merge into the draft' }));
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    const asked = query.mock.calls.length;

    await act(async () => {
      view.rerender(draw(1));
      await Promise.resolve();
    });

    expect(query.mock.calls.length).toBe(asked);
  });

  // Back on the draft as the branch it was on closed, the builder drew the card again from a list not read again yet.
  it('asks nothing of a branch this tab knows closed, drawn again', async () => {
    branchClosed('gone-before');
    render(
      <ReviewsContext value={{ reviews: [] } as unknown as ReviewsContextValue}>
        <BranchCard branch={{ ...branch, name: 'gone-before' }} tone="sky" current={false} onChanged={vi.fn()} />
      </ReviewsContext>
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(query).not.toHaveBeenCalled();
  });
});
