import { act, fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import LivePicture from './LivePicture';

import type { PagePicture } from '../../studio/pagePicture';

const picture = (src: string): PagePicture => ({ kind: 'image', src });

const sources = (container: HTMLElement) => [...container.querySelectorAll('img')].map(img => img.getAttribute('src'));

describe('the picture of a page being played', () => {
  it('keeps the one shown until the next is drawn, and goes straight to the last taken', () => {
    const { container, rerender } = render(<LivePicture picture={picture('a')} width={10} height={10} />);
    expect(sources(container)).toEqual(['a']);

    const [b, c] = [picture('b'), picture('c')];
    rerender(<LivePicture picture={b} width={10} height={10} />);
    expect(sources(container)).toEqual(['a', 'b']);
    rerender(<LivePicture picture={c} width={10} height={10} />);
    expect(sources(container)).toEqual(['a', 'b']);

    act(() => void fireEvent.load(container.querySelectorAll('img')[1]));
    expect(sources(container)).toEqual(['b', 'c']);
    act(() => void fireEvent.load(container.querySelectorAll('img')[1]));
    expect(sources(container)).toEqual(['c']);
  });

  it('keeps the one shown while the next is blank, however long that takes', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<LivePicture picture={picture('a')} width={10} height={10} />);
    rerender(<LivePicture picture={picture('b')} width={10} height={10} />);
    act(() => void vi.advanceTimersByTime(5000));
    vi.useRealTimers();
    expect(sources(container)).toEqual(['a', 'b']);
    expect(container.querySelectorAll('.opacity-0')).toHaveLength(1);
  });
});
