/**
 * What only a person does on the canvas, never a follow: a following moves the canvas too — it scrolls to whom it
 * follows and opens their page — so a `scroll` says nothing of who did it; a wheel, a finger, a press or a key does.
 */
const OWN_MOVES = ['wheel', 'touchmove', 'pointerdown'] as const;

/** The keys that move a page: pressed in the canvas, the person is reading it where they choose. */
const MOVING_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' '
]);

/**
 * Calls `stop` on the first move the person makes in `target` — a wheel, a finger, a press, and with `keys` a key that
 * moves a page — and answers the function that stops listening.
 */
export const onOwnMove = (target: EventTarget, stop: () => void, { keys }: { keys: boolean }): (() => void) => {
  const moved = (): void => stop();
  // Read by name: a key pressed in the canvas is the frame's `KeyboardEvent`, no instance of this window's.
  const pressed = (event: Event): void => {
    const key: unknown = Reflect.get(event, 'key');
    if (typeof key === 'string' && MOVING_KEYS.has(key)) {
      stop();
    }
  };
  OWN_MOVES.forEach(type => target.addEventListener(type, moved, { capture: true, passive: true }));
  if (keys) {
    target.addEventListener('keydown', pressed, { capture: true });
  }

  return () => {
    OWN_MOVES.forEach(type => target.removeEventListener(type, moved, { capture: true }));
    target.removeEventListener('keydown', pressed, { capture: true });
  };
};
