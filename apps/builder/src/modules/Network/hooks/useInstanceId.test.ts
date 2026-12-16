import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import useInstanceId from './useInstanceId';

describe('useInstanceId', () => {
  it('is there from the first render and stays the same while the space does', () => {
    const { result, rerender } = renderHook(({ webId }) => useInstanceId(webId), { initialProps: { webId: 1 } });
    const first = result.current;

    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    rerender({ webId: 1 });
    expect(result.current).toBe(first);
  });

  it('is a new one for another space', () => {
    const { result, rerender } = renderHook(({ webId }) => useInstanceId(webId), { initialProps: { webId: 1 } });
    const first = result.current;

    rerender({ webId: 2 });
    expect(result.current).not.toBe(first);
    expect(result.current).toMatch(/^[0-9a-f-]{36}$/);
  });
});
