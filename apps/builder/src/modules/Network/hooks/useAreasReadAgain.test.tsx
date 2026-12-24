import { act, renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useAreasReadAgain from './useAreasReadAgain';
import useGraphQL from './useGraphQL';

import type { SpaceArea } from '@plitzi/sdk-shared/network';
import type { ReactNode } from 'react';

let tell: (payload: { area: SpaceArea }) => void = () => undefined;
const query = vi.fn((name: string) => Promise.resolve({ result: { [name]: {} } }));
const network = {
  query,
  subscriptionManager: {
    subscribe: (_event: string, listener: typeof tell) => {
      tell = listener;

      return () => undefined;
    }
  }
};
vi.mock('./useBuilderNetwork', () => ({ default: () => network }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

const readings = (name: string) => query.mock.calls.filter(([asked]) => asked === name).length;

beforeEach(() => query.mockClear());

describe('useAreasReadAgain', () => {
  it('reads what is on show of an area written elsewhere again, once for a burst, and nothing else', async () => {
    renderHook(
      () => {
        useAreasReadAgain();
        useGraphQL('SpaceData');
        useGraphQL('SpaceConnectors');
      },
      { wrapper }
    );
    await waitFor(() => expect(query).toHaveBeenCalledTimes(2));

    act(() => {
      tell({ area: 'data' });
      tell({ area: 'data' });
    });

    await waitFor(() => expect(readings('SpaceData')).toBe(2));
    expect(readings('SpaceConnectors')).toBe(1);
  });
});
