import type { SketchObject, SketchObjectKind } from '@plitzi/sdk-shared/sketch';

/** A kind's words at their size when its look says none, and their leading. */
const TYPE: Partial<Record<SketchObjectKind, { size: number; leading: number }>> = {
  heading: { size: 40, leading: 1.2 },
  text: { size: 16, leading: 1.5 },
  button: { size: 16, leading: 1.25 },
  link: { size: 16, leading: 1.5 },
  input: { size: 16, leading: 1.5 },
  icon: { size: 24, leading: 1 }
};

/** A letter's width, on average, in ems: what a proportional sans font sets most text at. */
const LETTER = 0.52;

/** How much taller than its box words may come out before they are said not to fit: the estimate's own margin. */
const TOLERANCE = 1.15;

/** An object's words: their size and their leading. */
export const sketchTypeOf = (object: SketchObject): { size: number; leading: number } => {
  const base = TYPE[object.kind] ?? { size: 16, leading: 1.5 };

  return { size: object.look.fontSize ?? base.size, leading: object.look.lineHeight ?? base.leading };
};

/**
 * How tall an object's words come out in its width, estimated from their length at their size — the server's reading,
 * where no font is laid out; the editor measures them as they are drawn.
 */
export const sketchTextHeight = (object: SketchObject): number => {
  const words = object.text?.trim() ?? '';
  if (words === '') {
    return 0;
  }

  const { size, leading } = sketchTypeOf(object);
  const room = Math.max(1, object.box.width);
  const letter = size * LETTER;
  let lines = 0;
  for (const paragraph of words.split('\n')) {
    let line = 0;
    lines += 1;
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const width = word.length * letter;
      // A space only between words: the one after a line's last word takes no room, and counted it broke lines
      // that fit.
      const next = line === 0 ? width : line + letter + width;
      if (line > 0 && next > room) {
        lines += 1;
        line = width;
      } else {
        line = next;
      }

      while (line > room) {
        lines += 1;
        line -= room;
      }
    }
  }

  return lines * size * leading;
};

/**
 * Whether an object's words fit its box — said only when its look gives their size: without it, the space's classes
 * size them, which a server does not lay out, and a guess at them would say words do not fit that do.
 */
export const sketchTextFits = (object: SketchObject): boolean =>
  object.look.fontSize === undefined || sketchTextHeight(object) <= object.box.height * TOLERANCE;
