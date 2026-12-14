/** What a key pressed on the sketch asks for. */
export type SketchCommand =
  | {
      type:
        'delete' | 'duplicate' | 'undo' | 'redo' | 'front' | 'back' | 'deselect' | 'all' | 'group' | 'ungroup' | 'copy';
    }
  | { type: 'nudge'; dx: number; dy: number };

const ARROWS: Readonly<Record<string, [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
};

/** The command a key is, as a design tool has it (⌘ or Ctrl alike): none for a key the sketch leaves alone. */
export const commandOf = (
  e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey'>
): SketchCommand | undefined => {
  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();
  if (Object.hasOwn(ARROWS, e.key)) {
    const [dx, dy] = ARROWS[e.key];
    const step = e.shiftKey ? 10 : 1;

    return { type: 'nudge', dx: dx * step, dy: dy * step };
  }

  if (e.key === 'Delete' || e.key === 'Backspace') {
    return { type: 'delete' };
  }

  if (e.key === 'Escape') {
    return { type: 'deselect' };
  }

  if (!mod) {
    return undefined;
  }

  switch (key) {
    case 'z':
      return { type: e.shiftKey ? 'redo' : 'undo' };
    case 'y':
      return { type: 'redo' };
    case 'd':
      return { type: 'duplicate' };
    case 'g':
      return { type: e.shiftKey ? 'ungroup' : 'group' };
    case 'c':
      return { type: 'copy' };
    case 'a':
      return { type: 'all' };
    case ']':
      return { type: 'front' };
    case '[':
      return { type: 'back' };
    default:
      return undefined;
  }
};

/** A key pressed in a field is the field's: typing a "d" or a Backspace there is not a command of the sketch. */
export const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
