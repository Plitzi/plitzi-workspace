import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import BranchHoldContext from '@pmodules/Reviews/BranchHoldContext';

import useSpaceEntitlements, { useSpaceAccess } from './useSpaceEntitlements';

import type { VersionReview } from '@plitzi/sdk-shared/reviews';
import type { ReactNode } from 'react';

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({ server: { apiServer: 'https://api.test' }, userKey: 'k', webId: 'shop' })
}));

const answer = (body: unknown, ok = true) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status: ok ? 200 : 500 }));

afterEach(() => {
  vi.restoreAllMocks();
});

// The builder locks what the plan does not include — and nothing when the server says nothing.
describe('useSpaceEntitlements', () => {
  it('locks what the plan does not include, with the plan that does and the link', async () => {
    answer({
      entitlements: {
        tierLabel: 'Free',
        snapshotsKept: 0,
        analyticsDays: 7,
        capabilities: {
          snapshots: { included: false, label: 'Snapshots', requires: 'Site', upgradeUrl: 'https://p/pricing' },
          customDomain: { included: true, label: 'A custom domain' }
        }
      }
    });
    const { result } = renderHook(() => useSpaceEntitlements());

    await waitFor(() => expect(result.current.locked('snapshots')?.requires).toBe('Site'));
    expect(result.current.included('customDomain')).toBe(true);
    expect(result.current.locked('customDomain')).toBeUndefined();
  });
});

describe('useSpaceAccess', () => {
  // The answer is read once per space and kept: with no access said, the role allows everything — but a hold.
  it('offers no write to a branch a review holds — the rest as the role says', () => {
    const review = { id: 'r1', environment: 'branch:menu', status: 'open' } as VersionReview; // only what is read
    const held = ({ children }: { children: ReactNode }) => (
      <BranchHoldContext value={{ review }}>{children}</BranchHoldContext>
    );
    const { result } = renderHook(() => useSpaceAccess(), { wrapper: held });

    expect(result.current.holding).toBe(review);
    expect(['spaceUpdate', 'spaceContent', 'spaceTests'].map(permission => result.current.may(permission))).toEqual([
      false,
      false,
      false
    ]);
    expect(result.current.may('spaceView')).toBe(true);

    const free = renderHook(() => useSpaceAccess());
    expect(free.result.current.may('spaceUpdate')).toBe(true);
  });
});
