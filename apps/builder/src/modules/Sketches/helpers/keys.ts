import { deleteKey, shortcutOf, withModifier } from '@pmodules/Keyboard';

/** What the sketch does to what is selected, by a key, its menu or ⌘K. */
export const SKETCH_ACTIONS = [
  'undo',
  'redo',
  'copy',
  'paste',
  'duplicate',
  'delete',
  'copy-style',
  'paste-style',
  'group',
  'ungroup',
  'front',
  'back',
  'all',
  'deselect'
] as const;

export type SketchAction = (typeof SKETCH_ACTIONS)[number];

/** Each action as a person reads it, and its keys. */
export const SKETCH_ACTION_SAID: Readonly<Record<SketchAction, { label: string; keys: string }>> = {
  undo: { label: 'Undo', keys: withModifier('Z') },
  redo: { label: 'Redo', keys: shortcutOf(['mod', 'shift'], 'Z') },
  copy: { label: 'Copy', keys: withModifier('C') },
  paste: { label: 'Paste', keys: withModifier('V') },
  duplicate: { label: 'Duplicate', keys: withModifier('D') },
  delete: { label: 'Delete', keys: deleteKey },
  'copy-style': { label: 'Copy style', keys: shortcutOf(['mod', 'alt'], 'C') },
  'paste-style': { label: 'Paste style', keys: shortcutOf(['mod', 'alt'], 'V') },
  group: { label: 'Turn into a layer', keys: withModifier('G') },
  ungroup: { label: 'Ungroup the layer', keys: shortcutOf(['mod', 'shift'], 'G') },
  front: { label: 'Bring to front', keys: withModifier(']') },
  back: { label: 'Send to back', keys: withModifier('[') },
  all: { label: 'Select all', keys: withModifier('A') },
  deselect: { label: 'Deselect', keys: 'Esc' }
};

/** The keys that undo, for what says so of itself: `⌘Z brings it back`. */
export const UNDO_KEYS = SKETCH_ACTION_SAID.undo.keys;

/** The keys that show the whole sketch. */
export const FIT_KEYS = shortcutOf(['shift'], '1');

/** What a key pressed on the sketch asks for. */
export type SketchCommand =
  | {
      type: SketchAction;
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
  e: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>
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

  // ⌥ changes the letter a key types (⌥C is "ç" on a Mac): the style's keys are read off the key itself.
  if (e.altKey && (e.code === 'KeyC' || e.code === 'KeyV')) {
    return { type: e.code === 'KeyC' ? 'copy-style' : 'paste-style' };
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
