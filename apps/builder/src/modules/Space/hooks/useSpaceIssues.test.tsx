import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import useSpaceIssues from './useSpaceIssues';

import type { TSpaceIssues } from '@plitzi/sdk-shared/network';

vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));

const issues: TSpaceIssues = {
  errors: [
    {
      code: 'binding-target-unknown',
      message: 'Lands on nothing',
      elementId: 'hello',
      fixable: false,
      fix: null,
      plain: null
    }
  ],
  warnings: [],
  suggestions: []
};

const mutate = vi.fn(() => Promise.resolve({ SpaceIssues: issues }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useGraphQL).mockReturnValue({
    data: { SpaceIssues: issues },
    error: undefined,
    isLoading: false,
    mutate
  });
});

describe('useSpaceIssues', () => {
  it('reads the saved space, main environment', () => {
    const { result } = renderHook(() => useSpaceIssues());

    expect(result.current.issues).toEqual(issues);
    expect(vi.mocked(useGraphQL)).toHaveBeenCalledWith(
      'SpaceIssues',
      undefined,
      { environment: 'main' },
      expect.anything()
    );
  });

  it('hands a caller that has to decide the fresh list', async () => {
    const { result } = renderHook(() => useSpaceIssues());

    await expect(result.current.refresh()).resolves.toEqual(issues);
  });
});
