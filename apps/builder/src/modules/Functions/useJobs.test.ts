import { CombinedGraphQLErrors } from '@apollo/client/core';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useJobs from './useJobs';

const network = vi.hoisted(() => ({ mutate: vi.fn(), read: vi.fn(), asked: vi.fn(), data: undefined }));

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: network.mutate }) }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: (...args: unknown[]) => {
    network.asked(...args);

    return { data: network.data, error: undefined, isLoading: false, mutate: network.read };
  }
}));

beforeEach(() => {
  vi.clearAllMocks();
  network.data = undefined;
});

describe('the runs of a job', () => {
  it('are not asked for while no job is picked', () => {
    const { result } = renderHook(() => useJobs(''));
    expect(network.asked.mock.calls[0][0]).toBeNull();
    expect(result.current).toMatchObject({ jobs: [], total: 0, error: '' });
  });

  it('are read again after a control, whatever it answered, and a refusal is said in the queue’s words', async () => {
    const { result } = renderHook(() => useJobs('import'));
    network.mutate.mockResolvedValue({ success: true });
    expect(await act(() => result.current.control('job-1', 'pause'))).toBeUndefined();
    expect(network.mutate).toHaveBeenCalledWith('SpaceControlJob', { jobId: 'job-1', control: 'pause' }, true);

    const refused = new CombinedGraphQLErrors({ errors: [{ message: 'It is already done.' }] });
    network.mutate.mockResolvedValue({ success: false, error: refused });
    expect(await act(() => result.current.control('job-1', 'cancel'))).toBe('It is already done.');

    network.mutate.mockResolvedValue({ success: false });
    expect(await act(() => result.current.control('job-1', 'cancel'))).toBe('Nothing changed');
    expect(network.read).toHaveBeenCalledTimes(3);
  });
});
