import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ReviewLinks from './ReviewLinks';
import WithComments from '../../tests/WithComments';

vi.mock('@pmodules/Branches/hooks/useOpenBranches', () => ({ default: () => ({ branches: [] }) }));
vi.mock('@pmodules/Branches/useWorkingBranch', () => ({ default: () => undefined }));

const draw = (linksFailed: boolean) =>
  render(
    <WithComments value={{ linksFailed }}>
      <ReviewLinks onShowThreads={vi.fn()} />
    </WithComments>
  );

describe('the review links', () => {
  it('say there are none only when that was read', () => {
    const { unmount } = draw(true);
    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
    expect(screen.queryByText(/No open links yet/)).toBeNull();
    unmount();

    draw(false);
    expect(screen.getByText(/No open links yet/)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
