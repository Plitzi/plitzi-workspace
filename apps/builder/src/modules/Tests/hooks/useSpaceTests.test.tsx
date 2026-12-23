import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NetworkContext } from '@plitzi/sdk-shared/network/react';

import useSpaceTests from './useSpaceTests';

import type { NetworkContextValue } from '@plitzi/sdk-shared/network/react';
import type { ReactNode } from 'react';

const refetch = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: () => ({ data: undefined, isLoading: false, mutate: refetch })
}));

const handlers = new Map<string, () => void>();
// The network as far as the hook reads it: the channel it listens on, and the writes it never makes here.
const network = {
  mutate: vi.fn(),
  subscriptionManager: {
    subscribe: (event: string, callback: () => void) => {
      handlers.set(event, callback);

      return () => handlers.delete(event);
    }
  }
} as unknown as NetworkContextValue;
const wrapper = ({ children }: { children: ReactNode }) => <NetworkContext value={network}>{children}</NetworkContext>;

beforeEach(() => {
  handlers.clear();
  refetch.mockClear();
});

describe('the tests of a space', () => {
  it('are read again when somebody else saves them, so a save from here never drops theirs', () => {
    const { unmount } = renderHook(() => useSpaceTests(), { wrapper });
    refetch.mockClear();

    act(() => handlers.get('SPACE_UPDATE_TESTS')?.());
    expect(refetch).toHaveBeenCalledTimes(1);

    unmount();
    expect(handlers.size).toBe(0);
  });
});
