import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { ReviewsContext } from '@pmodules/Reviews';
import { FAILING, fakeStandings } from '@pmodules/Tests/tests/fakeStandings';

import BranchCard from './BranchCard';
import { branchClosed, isBranchClosed } from '../../closedBranches';

import type { BranchComparison, BranchSummary } from '@plitzi/sdk-shared/branches';
import type { VersionReview } from '@plitzi/sdk-shared/reviews';
import type { CommentsContextValue } from '@pmodules/Comments/CommentsContext';
import type { ReviewsContextValue } from '@pmodules/Reviews/ReviewsContext';
import type { Mutate } from '@pmodules/Tests/tests/fakeStandings';

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: vi.fn() }));

const comparison: BranchComparison = {
  lines: ['Changed content of link “hero-ritual”'],
  conflicts: [],
  overlaps: [],
  approved: true,
  behind: [],
  alreadyInDraft: false,
  inDraft: [],
  breaks: [],
  elements: ['hero-ritual'],
  kinds: ['element']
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

const shareLink = vi.fn();
const openPanel = vi.fn();
const query = vi.fn(() => Promise.resolve({ result: { SpaceBranchCompare: comparison } }));
const mutate = vi.fn<Mutate>(() => Promise.resolve({ result: { SpaceBranchMerge: 1 } }));

/** The space's tests: none, unless a test says otherwise. */
const tests = fakeStandings(mutate);

/** A button once it may be pressed: a merge waits for the comparison that says the branch is approved as it is. */
const enabled = async (name: string) => {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));

  return button;
};

/**
 * The card of an approved branch. Each test names its own: a branch merged and closed is known closed to the whole tab
 * (`closedBranches`), and asks nothing more after — as it should.
 */
const draw = (name: string, moved = 0, status: VersionReview['status'] = 'approved') => (
  <ReviewsContext value={{ reviews: [{ ...approved, branch: name, status }] } as unknown as ReviewsContextValue}>
    <BranchCard branch={{ ...branch, name }} tone="sky" current={false} moved={moved} onChanged={vi.fn()} />
  </ReviewsContext>
);

beforeEach(() => {
  vi.clearAllMocks();
  tests.reset();
  vi.mocked(useBuilderNetwork).mockReturnValue({ query, ...tests.network } as unknown as ReturnType<
    typeof useBuilderNetwork
  >);
});

describe('a branch’s card at its merge', () => {
  // Merging and closing, or merging to go on, as in git: two buttons, said apart — a box to tick was missed.
  it('merges and closes the branch, or merges it and keeps it open', async () => {
    render(draw('stays-open'));
    await enabled('Merge and close');
    // The merge's other way, behind the split button's arrow.
    fireEvent.click(screen.getByRole('button', { name: 'Other ways to merge' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Merge and keep the branch open/ }));
    await waitFor(() =>
      expect(mutate).toHaveBeenCalledWith('SpaceBranchMerge', { name: 'stays-open', close: false }, true)
    );

    cleanup();
    render(draw('closes'));
    fireEvent.click(await enabled('Merge and close'));
    await waitFor(() => expect(mutate).toHaveBeenCalledWith('SpaceBranchMerge', { name: 'closes', close: true }, true));
  });

  it('holds the merge to the space’s tests on the branch joined with the draft, or to a reason', async () => {
    tests.standing = FAILING;
    render(draw('held'));
    expect(await screen.findByText('Order a coffee')).toBeTruthy();
    expect(tests.asked).toEqual([{ environment: 'main', branch: 'held' }]);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Merge and close' }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Merge anyway…' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Why go on/u }), { target: { value: 'Closed today' } });
    fireEvent.click(await enabled('Merge and close'));
    await waitFor(() =>
      expect(mutate).toHaveBeenCalledWith(
        'SpaceBranchMerge',
        { name: 'held', close: true, despiteTests: 'Closed today' },
        true
      )
    );
  });

  // The approval arrives on its own; Merge stayed off until the builder was opened again.
  it('may be merged as soon as its review is approved', async () => {
    query.mockResolvedValueOnce({ result: { SpaceBranchCompare: { ...comparison, approved: false } } });
    const view = render(draw('approved-live', 0, 'open'));
    await waitFor(() => expect(query).toHaveBeenCalledTimes(1));

    view.rerender(draw('approved-live'));

    expect(await enabled('Merge and close')).toBeTruthy();
  });

  // Merged and closed from its card, the space moving on asked the comparison of a branch gone, and was answered 404.
  it('asks nothing more of a branch its merge closed', async () => {
    const view = render(draw('closed-here'));
    fireEvent.click(await enabled('Merge and close'));
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    const asked = query.mock.calls.length;

    await act(async () => {
      view.rerender(draw('closed-here', 1));
      await Promise.resolve();
    });

    expect(query.mock.calls.length).toBe(asked);
  });

  // Back on the draft as the branch it was on closed, the builder drew the card again from a list not read again yet.
  it('asks nothing of a branch this tab knows closed, drawn again', async () => {
    branchClosed('gone-before', branch.createdAt);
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

  // Taken for closed before the answer, one whose removal was refused left the panel for the tab's life, saying nothing.
  it('stays, saying why, when its removal is refused, and is known closed once it is removed', async () => {
    const onChanged = vi.fn();
    render(
      <ReviewsContext value={{ reviews: [] } as unknown as ReviewsContextValue}>
        <BranchCard branch={{ ...branch, name: 'kept' }} tone="sky" current={false} onChanged={onChanged} />
      </ReviewsContext>
    );
    const remove = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'More for kept' }));
      fireEvent.click(screen.getByRole('menuitem', { name: /Remove the branch/ }));
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Remove the branch' }));
        await Promise.resolve();
      });
    };
    mutate.mockResolvedValueOnce({ success: false, error: new Error('Network down') });

    await remove();
    expect(screen.getByText('The branch could not be removed.')).toBeTruthy();
    expect(isBranchClosed({ name: 'kept', createdAt: branch.createdAt })).toBe(false);
    expect(onChanged).not.toHaveBeenCalled();

    await remove();
    expect(screen.queryByText('The branch could not be removed.')).toBeNull();
    expect(isBranchClosed({ name: 'kept', createdAt: branch.createdAt })).toBe(true);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  // Nine controls at once, three of them to look at the same branch: one next step stands out, two ways to look at
  // it follow, and the rest is in its menu.
  describe('laid out as what to do next', () => {
    const asked = (overrides: Partial<BranchComparison> = {}, reviewed: VersionReview[] = []) => {
      query.mockImplementation(() =>
        Promise.resolve({ result: { SpaceBranchCompare: { ...comparison, approved: false, ...overrides } } })
      );
      render(
        <SidebarPanelContext value={{ openPanel }}>
          <CommentsContext value={{ shareLink } as unknown as CommentsContextValue}>
            <ReviewsContext value={{ reviews: reviewed } as unknown as ReviewsContextValue}>
              <BranchCard
                branch={{ ...branch, name: 'autumn', previewUrl: 'https://cafe--b-autumn.plitzi.app/' }}
                tone="sky"
                current={false}
                onChanged={vi.fn()}
              />
            </ReviewsContext>
          </CommentsContext>
        </SidebarPanelContext>
      );
    };

    // The ways to look at it follow its comparison, which lands after the card: waited for, not raced — the next step
    // is drawn before it, and on CI's slower runners the comparison was not there yet when it was looked for.
    it('offers its one next step, and the two ways to look at it', async () => {
      asked();

      expect(await screen.findByRole('button', { name: 'See changes' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Ask for review' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Merge and close' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Compare' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    });

    // See changes opened the comparison, so the list of what it changes was never in reach: it opens in place now,
    // and Compare sets it beside the draft.
    it('opens the list of what it changes in place, apart from comparing it', async () => {
      asked();
      const see = await screen.findByRole('button', { name: 'See changes' });

      expect(screen.queryByText('Changed content of link “hero-ritual”')).toBeNull();
      fireEvent.click(see);
      expect(see.getAttribute('aria-expanded')).toBe('true');
      expect(screen.getByText('Changed content of link “hero-ritual”')).toBeTruthy();
      fireEvent.click(see);
      expect(screen.queryByText('Changed content of link “hero-ritual”')).toBeNull();
    });

    it('keeps its preview, a client link and removing it in its menu', async () => {
      asked();
      fireEvent.click(await screen.findByRole('button', { name: 'More for autumn' }));

      expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual([
        expect.stringContaining('Preview in a new tab'),
        expect.stringContaining('Share with a client…'),
        expect.stringContaining('Remove the branch')
      ]);
      // Made where every review link is: Comments, on its Review links, the branch chosen there.
      fireEvent.click(screen.getByRole('menuitem', { name: /Share with a client/ }));
      expect(shareLink).toHaveBeenCalledWith('autumn');
      expect(openPanel).toHaveBeenCalledWith('comments');
    });

    it('sees its changes beside the draft, and brings the draft in on the line that says it moved on', async () => {
      asked({ behind: ['Changed the footer'] });

      expect(await screen.findByText(/The draft has moved on: 1 change to bring in/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Update' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'See changes' })).toBeTruthy();
    });

    // As in git: what was approved is not what a conflict is settled with, so the merge waits for another review.
    it.each<VersionReview['status']>(['approved', 'open'])(
      'offers a branch in conflict its update alone, whatever its review said: %s',
      async status => {
        const conflict = { key: 'element:hero@1', said: 'Wrote “A”', inDraft: 'Wrote “B”', parts: [] };
        asked({ behind: ['Changed content of link “hero-ritual”'], conflicts: [conflict] }, [
          { ...approved, branch: 'autumn', status }
        ]);
        const update = await screen.findByRole('button', { name: 'Update the branch' });

        expect((update as HTMLButtonElement).disabled).toBe(true);
        for (const name of ['Update', 'Merge and close', 'Ask for review', 'Under review: open it']) {
          expect(screen.queryByRole('button', { name })).toBeNull();
        }

        expect(screen.getByText(/withdraws its review/)).toBeTruthy();
        fireEvent.change(screen.getByRole('combobox', { name: /Version to keep/ }), { target: { value: 'main' } });
        fireEvent.click(update);
        await waitFor(() =>
          expect(mutate).toHaveBeenCalledWith(
            'SpaceBranchUpdate',
            { name: 'autumn', choices: { 'element:hero@1': 'main' } },
            true
          )
        );
      }
    );
  });
});
