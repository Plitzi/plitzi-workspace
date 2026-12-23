import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import useCustomAssets from './useCustomAssets';

import type { Asset } from '../../types';

const sheet = (href: string): Asset => ({
  id: href,
  type: 'link',
  params: { href, type: 'text/css', rel: 'stylesheet' }
});

describe('the assets elements register', () => {
  it('keeps each once by its address, leaves out one with none, and takes back what is named', () => {
    const { result } = renderHook(() => useCustomAssets());

    act(() => result.current.registerCustomAssets([sheet('/a.css'), sheet('/a.css'), sheet('/b.css'), sheet('')]));
    expect(Object.values(result.current.customAssets).map(asset => asset.id)).toEqual(['/a.css', '/b.css']);

    const held = result.current.customAssets;
    act(() => result.current.registerCustomAssets([]));
    expect(result.current.customAssets).toBe(held);

    act(() => result.current.unregisterCustomAssets(['/a.css', '']));
    expect(Object.values(result.current.customAssets).map(asset => asset.id)).toEqual(['/b.css']);
  });
});
