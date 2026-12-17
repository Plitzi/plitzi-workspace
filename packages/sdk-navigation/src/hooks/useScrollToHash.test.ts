import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HASH_WAIT_MS, useScrollToHash } from './useScrollToHash';

const scrolled = vi.fn<(id: string, how?: ScrollIntoViewOptions) => void>();

const section = (id: string) => {
  const element = document.createElement('section');
  element.id = id;
  document.body.append(element);

  return element;
};

describe('useScrollToHash', () => {
  beforeEach(() => {
    // jsdom lays nothing out, so it has no scrolling to do: what matters is which element was asked to.
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element, how?: boolean | ScrollIntoViewOptions) {
      if (typeof how === 'object') {
        scrolled(this.id, how);
      } else {
        scrolled(this.id);
      }
    };
    scrolled.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    vi.useRealTimers();
  });

  it('lands on the section a fragment names, at once and at its top unless the link says otherwise', () => {
    section('plans');
    renderHook(() => useScrollToHash({ hash: '#plans', enabled: true }));
    renderHook(() => useScrollToHash({ hash: '#plans', enabled: true, behavior: 'smooth', block: 'center' }));

    expect(scrolled).toHaveBeenNthCalledWith(1, 'plans', { behavior: 'auto', block: 'start' });
    expect(scrolled).toHaveBeenNthCalledWith(2, 'plans', { behavior: 'smooth', block: 'center' });
  });

  it('waits for a section that renders once its data arrives', async () => {
    renderHook(() => useScrollToHash({ hash: '#plans', enabled: true }));
    expect(scrolled).not.toHaveBeenCalled();

    section('plans');
    await act(async () => {
      await Promise.resolve();
    });

    expect(scrolled).toHaveBeenCalledWith('plans', { behavior: 'auto', block: 'start' });
  });

  it('leaves somebody who started scrolling on their own where they are', async () => {
    renderHook(() => useScrollToHash({ hash: '#plans', enabled: true }));
    window.dispatchEvent(new Event('wheel'));

    section('plans');
    await act(async () => {
      await Promise.resolve();
    });

    expect(scrolled).not.toHaveBeenCalled();
  });

  it('stops waiting after a while', async () => {
    renderHook(() => useScrollToHash({ hash: '#plans', enabled: true }));
    act(() => {
      vi.advanceTimersByTime(HASH_WAIT_MS + 1);
    });

    section('plans');
    await act(async () => {
      await Promise.resolve();
    });

    expect(scrolled).not.toHaveBeenCalled();
  });

  it('does nothing where navigation is not the visitor’s, nor without a fragment', () => {
    section('plans');
    renderHook(() => useScrollToHash({ hash: '#plans', enabled: false }));
    renderHook(() => useScrollToHash({ hash: '', enabled: true }));

    expect(scrolled).not.toHaveBeenCalled();
  });

  it('reads an escaped fragment, and one that does not decode as written', () => {
    section('café');
    section('100%');
    renderHook(() => useScrollToHash({ hash: '#caf%C3%A9', enabled: true }));
    renderHook(() => useScrollToHash({ hash: '#100%', enabled: true }));

    expect(scrolled.mock.calls.map(([id]) => id)).toEqual(['café', '100%']);
  });

  // The builder's canvas is an iframe its code does not run in: the section was looked for in the builder's document.
  it('looks for the section in the window the space is drawn in', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const view = frame.contentWindow;
    const inside = view?.document.createElement('section');
    if (!view || !inside) {
      throw new Error('jsdom gave the iframe no window');
    }

    inside.id = 'plans';
    view.document.body.append(inside);
    inside.scrollIntoView = () => {
      scrolled(`frame:${inside.id}`);
    };
    renderHook(() => useScrollToHash({ hash: '#plans', enabled: true, view: () => view }));

    expect(scrolled).toHaveBeenCalledWith('frame:plans');
  });
});
