import { describe, expect, it, vi } from 'vitest';

import { followPointer } from './pointer';

describe('a press followed', () => {
  // A quick drag is let go before its last move is drawn: where it lands is where the pointer was let go.
  it('ends with the release, where the pointer was let go — with nothing when the window lets go of it', () => {
    const onEnd = vi.fn();
    followPointer({ pointerId: 1, button: 0 }, vi.fn(), onEnd);
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 300, clientY: 120 }));

    expect(onEnd).toHaveBeenCalledTimes(1);
    expect((onEnd.mock.calls[0][0] as PointerEvent).clientX).toBe(300);

    const onBlur = vi.fn();
    followPointer({ pointerId: 2, button: 0 }, vi.fn(), onBlur);
    window.dispatchEvent(new Event('blur'));

    expect(onBlur).toHaveBeenCalledWith(undefined);
  });
});
