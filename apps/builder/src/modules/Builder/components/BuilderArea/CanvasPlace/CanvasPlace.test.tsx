import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import BranchHoldContext from '@pmodules/Reviews/BranchHoldContext';

import CanvasPlace from './CanvasPlace';

import type { CanvasInside } from './CanvasPlace';
import type { WorkingPlaceContextValue } from '@pmodules/App/WorkingPlaceContext';
import type { BranchHold } from '@pmodules/Reviews/BranchHoldContext';

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Branches/hooks/useOpenBranches', () => ({
  default: () => ({ branches: [], tones: { autumn: 'sky' }, failed: false })
}));

const go = vi.fn();
const openPanel = vi.fn();

const draw = ({ branch, inside, held = false }: { branch?: string; inside?: CanvasInside; held?: boolean }) => {
  vi.mocked(useBuilderNetwork).mockReturnValue({
    place: { environment: 'main', ...(branch === undefined ? {} : { branch }) }
  } as unknown as ReturnType<typeof useBuilderNetwork>);

  return render(
    <WorkingPlaceContext value={{ go } as unknown as WorkingPlaceContextValue}>
      <SidebarPanelContext value={{ openPanel }}>
        <BranchHoldContext value={{ review: held ? { id: 'r1' } : undefined } as unknown as BranchHold}>
          <CanvasPlace {...(inside ? { inside } : {})} />
        </BranchHoldContext>
      </SidebarPanelContext>
    </WorkingPlaceContext>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, '', '/spaces/7/update?branch=autumn');
});

// A branch said in the header apart from the layout's own Back: two ways of saying the same — where the canvas is, and
// the way back. One breadcrumb says both, a level each.
describe('CanvasPlace', () => {
  it('says nothing on the draft’s own page', () => {
    const { container } = draw({});

    expect(container.textContent).toBe('');
  });

  it('says the branch the canvas works on, goes back to the draft, and opens the branches', () => {
    draw({ branch: 'autumn' });

    fireEvent.click(screen.getByRole('button', { name: 'Back to the draft' }));
    expect(go).toHaveBeenLastCalledWith(expect.not.stringContaining('branch=autumn'));
    fireEvent.click(screen.getByRole('button', { name: 'Draft' }));
    expect(go).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByText('autumn'));
    expect(openPanel).toHaveBeenCalledWith('branches');
  });

  it('says a branch under review is read only', () => {
    draw({ branch: 'autumn', held: true });

    expect(screen.getByText('Under review')).toBeTruthy();
  });

  it('goes up a level at a time: out of the layout to its page, before out of the branch', () => {
    const onBack = vi.fn();
    draw({ branch: 'autumn', inside: { page: 'Home', name: 'Main layout', kind: 'layout', onBack } });

    expect(screen.getByText('Main layout')).toBeTruthy();
    // A layout is many pages' shell: it is never said as the page's it was opened from.
    expect(screen.queryByText('Home')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Home' }));
    expect(onBack).toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });
});
