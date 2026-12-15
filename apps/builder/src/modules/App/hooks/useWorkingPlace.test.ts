import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import useWorkingPlace from './useWorkingPlace';

// Opening a branch loaded the whole page again — its scripts, its assets, the builder from nothing.
describe('useWorkingPlace', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/spaces/cafe/update/home');
  });

  it('moves to a branch and back in place: the address pushed, the builder drawn again, no page load', () => {
    window.history.replaceState(null, '', '/spaces/cafe/update/home');
    const assign = vi.fn();
    const { result } = renderHook(() => useWorkingPlace('main', assign));
    const firstKey = result.current.drawnKey;

    expect(result.current.documents).toBe('main');

    act(() => result.current.working.go('/spaces/cafe/update/home?branch=spring-menu', { follow: 'agent-4' }));

    expect(result.current.documents).toBe('branch:spring-menu');
    expect(window.location.search).toBe('?branch=spring-menu');
    expect(result.current.working.follow).toBe('agent-4');
    expect(result.current.drawnKey).not.toBe(firstKey);
    expect(assign).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current.documents).toBe('branch:spring-menu');
    window.history.replaceState(null, '', '/spaces/cafe/update/home');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current.documents).toBe('main');
  });

  it('draws the builder again where it is when read fresh, and loads another page as a page', () => {
    window.history.replaceState(null, '', '/spaces/cafe/update/home?branch=spring-menu');
    const assign = vi.fn();
    const { result } = renderHook(() => useWorkingPlace('main', assign));
    const before = result.current.drawnKey;

    act(() => result.current.working.reload());
    expect(result.current.drawnKey).not.toBe(before);
    expect(result.current.documents).toBe('branch:spring-menu');

    act(() => result.current.working.go('/console'));
    expect(assign).toHaveBeenCalledWith(`${window.location.origin}/console`);
  });
});
