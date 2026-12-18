// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { onOwnMove } from './ownMoves';

/** A frame's window stands in for the canvas, as `BuilderArea` listens to it. */
const frameWindow = (): Window => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  if (!frame.contentWindow) {
    throw new Error('no frame window');
  }

  return frame.contentWindow;
};

describe('onOwnMove', () => {
  it('stops on a wheel, a finger and a press — what a follow never does', () => {
    for (const type of ['wheel', 'touchmove', 'pointerdown']) {
      const target = document.createElement('div');
      const stop = vi.fn();
      onOwnMove(target, stop, { keys: false });

      target.dispatchEvent(new Event(type));

      expect(stop).toHaveBeenCalledTimes(1);
    }
  });

  // A follow scrolls the canvas to whom it follows: a scroll says nothing of who moved it.
  it('leaves a scroll alone', () => {
    const target = document.createElement('div');
    const stop = vi.fn();
    onOwnMove(target, stop, { keys: false });

    target.dispatchEvent(new Event('scroll'));

    expect(stop).not.toHaveBeenCalled();
  });

  it('stops on a key that moves the page, pressed in the canvas, and only with keys', () => {
    const canvas = frameWindow();
    const stop = vi.fn();
    onOwnMove(canvas, stop, { keys: true });

    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(stop).not.toHaveBeenCalled();

    canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown' }));
    expect(stop).toHaveBeenCalledTimes(1);

    const area = document.createElement('div');
    const notKeys = vi.fn();
    onOwnMove(area, notKeys, { keys: false });
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown' }));
    expect(notKeys).not.toHaveBeenCalled();
  });

  it('stops listening when told', () => {
    const target = document.createElement('div');
    const stop = vi.fn();
    const off = onOwnMove(target, stop, { keys: true });

    off();
    target.dispatchEvent(new Event('wheel'));
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));

    expect(stop).not.toHaveBeenCalled();
  });
});
