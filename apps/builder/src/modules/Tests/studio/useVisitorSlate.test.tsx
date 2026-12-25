// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import useVisitorSlate from './useVisitorSlate';

import type { ReactNode } from 'react';

const filled = {
  state: { items: 2 },
  elements: { 'order-form': { values: { name: 'Ana' } } },
  consent: undefined
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <StoreProvider value={{ runtime: { sources: {}, ...filled } }}>{children}</StoreProvider>
);

describe('what the canvas holds of its visitor', () => {
  // Recorded after others had played, a test found the order form filled with the name one of them had typed.
  it('is emptied whole, a form’s words too, and put back as it was', () => {
    const { result } = renderHook(() => useVisitorSlate(), { wrapper });
    const kept = result.current.read();
    result.current.wipe();

    expect(result.current.read()).toEqual({ state: {}, elements: {}, consent: undefined });

    result.current.put(kept);
    expect(result.current.read()).toEqual(filled);
  });
});
