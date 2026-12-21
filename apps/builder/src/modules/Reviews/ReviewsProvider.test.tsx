import { render, waitFor } from '@testing-library/react';
import { use } from 'react';
import { describe, expect, it, vi } from 'vitest';

import ReviewsContext from './ReviewsContext';
import ReviewsProvider from './ReviewsProvider';

import type { ReviewsContextValue } from './ReviewsContext';

const query = vi.fn<(key: string, variables?: Record<string, unknown>) => Promise<{ success: boolean }>>(() =>
  Promise.resolve({ success: true })
);

vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast: vi.fn() }) }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ useSpaceAccess: () => ({ may: () => false }) }));
vi.mock('./components/PageStatusSync', () => ({ default: () => null }));
vi.mock('./components/CompareView', () => ({ default: () => null }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({
    query,
    mutate: vi.fn(),
    subscriptionManager: { subscribe: () => () => undefined },
    // On a branch: the builder's own place, which the panel's question must not take.
    place: { environment: 'main', branch: 'menu' }
  })
}));

describe('the reviews the builder holds', () => {
  // The panel asked with no place, and the builder's own narrowed it: the draft keeps no snapshot, so no review.
  it('asks for every review, naming no place, wherever the builder works', async () => {
    render(
      <ReviewsProvider>
        <span />
      </ReviewsProvider>
    );

    await waitFor(() => expect(query).toHaveBeenCalledWith('SpaceReviews', expect.anything(), 'network-only', true));
    const asked = query.mock.calls.find(([key]) => key === 'SpaceReviews')?.[1];
    expect(asked).toEqual({ environment: null, branch: null });
  });

  it('says its first read failed instead of loading for good', async () => {
    query.mockResolvedValueOnce({ success: false });
    const seen: { value?: ReviewsContextValue } = {};
    const Probe = () => {
      seen.value = use(ReviewsContext);

      return null;
    };
    render(
      <ReviewsProvider>
        <Probe />
      </ReviewsProvider>
    );

    await waitFor(() => expect(seen.value).toMatchObject({ loading: false, failed: true }));
  });
});
