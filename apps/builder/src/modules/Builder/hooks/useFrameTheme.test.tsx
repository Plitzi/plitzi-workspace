import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import useFrameTheme from './useFrameTheme';

import type { ColorScheme } from '@plitzi/sdk-shared/types';

const mountFrame = (): HTMLIFrameElement => {
  const frame = document.createElement('iframe');
  document.body.append(frame);

  return frame;
};

const rootOf = (frame: HTMLIFrameElement): HTMLElement | undefined => frame.contentDocument?.documentElement;

describe('useFrameTheme', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('puts the canvas’s theme on the frame’s root, the other one off, as it changes', () => {
    const frame = mountFrame();
    const { rerender } = renderHook(({ theme }: { theme: ColorScheme }) => useFrameTheme({ current: frame }, theme), {
      initialProps: { theme: 'dark' }
    });

    expect(rootOf(frame)?.classList.contains('dark')).toBe(true);

    rerender({ theme: 'light' });

    expect(rootOf(frame)?.classList.contains('light')).toBe(true);
    expect(rootOf(frame)?.classList.contains('dark')).toBe(false);
  });

  it('puts it on again when the frame loads a document of its own', () => {
    const frame = mountFrame();
    renderHook(() => useFrameTheme({ current: frame }, 'dark'));
    rootOf(frame)?.classList.remove('dark');

    frame.dispatchEvent(new Event('load'));

    expect(rootOf(frame)?.classList.contains('dark')).toBe(true);
  });
});
