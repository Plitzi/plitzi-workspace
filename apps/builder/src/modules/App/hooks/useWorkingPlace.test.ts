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

    expect(result.current.place).toEqual({ environment: 'main' });

    act(() => result.current.working.go('/spaces/cafe/update/home?branch=spring-menu', { follow: 'agent-4' }));

    expect(result.current.place).toEqual({ environment: 'main', branch: 'spring-menu' });
    expect(window.location.search).toBe('?branch=spring-menu');
    expect(result.current.working.follow).toBe('agent-4');
    expect(result.current.drawnKey).not.toBe(firstKey);
    expect(assign).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current.place).toEqual({ environment: 'main', branch: 'spring-menu' });
    window.history.replaceState(null, '', '/spaces/cafe/update/home');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current.place).toEqual({ environment: 'main' });
  });

  // A person following another stayed behind as they went to a branch: nothing told the room where they went.
  it('tells who listens where it goes before it moves — to a branch, to another environment, back', () => {
    window.history.replaceState(null, '', '/spaces/cafe/update/home');
    const { result } = renderHook(() => useWorkingPlace('main', vi.fn()));
    const heard: unknown[] = [];
    const stop = result.current.working.onLeave(to => heard.push(to));

    act(() => result.current.working.go('/spaces/cafe/update/home?branch=spring-menu'));
    act(() => result.current.working.go('/spaces/cafe/update/home?environment=staging'));
    expect(result.current.place).toEqual({ environment: 'staging' });
    window.history.replaceState(null, '', '/spaces/cafe/update/home');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    stop();
    act(() => result.current.working.go('/spaces/cafe/update/home?branch=late'));

    expect(heard).toEqual([
      { environment: 'main', branch: 'spring-menu' },
      { environment: 'staging' },
      { environment: 'main' }
    ]);
  });

  // Every page opened since the builder was there again: its documents read anew, its history of changes gone.
  it('stays as it is drawn as the browser goes back and forward between two pages of one place', () => {
    window.history.replaceState(null, '', '/spaces/cafe/update/home?branch=spring-menu');
    const { result } = renderHook(() => useWorkingPlace('main', vi.fn()));
    const { drawnKey, place } = result.current;
    const heard = vi.fn();
    result.current.working.onLeave(heard);

    window.history.replaceState(null, '', '/spaces/cafe/update/about?branch=spring-menu');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(result.current.drawnKey).toBe(drawnKey);
    expect(result.current.place).toBe(place);
    expect(heard).not.toHaveBeenCalled();
  });

  it('reads the place where it is, following nobody again who was let go of since', () => {
    window.history.replaceState(null, '', '/spaces/cafe/update/home');
    const { result } = renderHook(() => useWorkingPlace('main', vi.fn()));

    act(() => result.current.working.go('/spaces/cafe/update/home?branch=spring-menu', { follow: 'agent-4' }));
    act(() => result.current.working.reload());

    expect(result.current.working.follow).toBeUndefined();
    expect(result.current.place).toEqual({ environment: 'main', branch: 'spring-menu' });
  });

  it('draws the builder again where it is when read fresh, and loads another page as a page', () => {
    window.history.replaceState(null, '', '/spaces/cafe/update/home?branch=spring-menu');
    const assign = vi.fn();
    const { result } = renderHook(() => useWorkingPlace('main', assign));
    const before = result.current.drawnKey;

    act(() => result.current.working.reload());
    expect(result.current.drawnKey).not.toBe(before);
    expect(result.current.place).toEqual({ environment: 'main', branch: 'spring-menu' });

    act(() => result.current.working.go('/console'));
    expect(assign).toHaveBeenCalledWith(`${window.location.origin}/console`);
  });
});
