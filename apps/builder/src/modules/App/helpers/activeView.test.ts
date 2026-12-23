import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useCanvasShown, useInSketch } from './activeView';

const kept = (left: string[]) => JSON.stringify({ popupsActive: { left } });

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

// Two tabs of the builder: one opening a panel took the other's view with it — a sketch went back to the canvas, its
// icon still lit.
describe('the view a tab shows', () => {
  it('is its own: another tab opening a panel leaves it where it is', () => {
    sessionStorage.setItem('builder-tab', kept(['sketches']));
    const { result } = renderHook(() => useInSketch());
    expect(result.current).toBe(true);

    act(() => {
      const other = JSON.stringify({ popupSidePanel: { popupsActive: { left: ['pages'] } } });
      localStorage.setItem('builder-state', other);
      window.dispatchEvent(new StorageEvent('storage', { key: 'builder-state', newValue: other }));
    });

    expect(result.current).toBe(true);
  });

  it('follows what this tab opens', () => {
    sessionStorage.setItem('builder-tab', kept(['sketches']));
    const { result } = renderHook(() => useInSketch());

    act(() => {
      window.dispatchEvent(
        new CustomEvent('customstorage-changed', { detail: { key: 'builder-tab', newValue: kept(['pages']) } })
      );
    });

    expect(result.current).toBe(false);
  });

  it('says whether there is a canvas to act on', () => {
    expect(renderHook(() => useCanvasShown()).result.current).toBe(true);

    sessionStorage.setItem('builder-tab', kept(['tests']));
    expect(renderHook(() => useCanvasShown()).result.current).toBe(true);

    sessionStorage.setItem('builder-tab', kept(['settings']));
    expect(renderHook(() => useCanvasShown()).result.current).toBe(false);
  });
});
