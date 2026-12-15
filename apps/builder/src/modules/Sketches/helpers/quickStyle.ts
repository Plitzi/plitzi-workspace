import type {
  SketchNode,
  SketchObjectKind,
  SketchOperation,
  SketchPage,
  SketchTextAlign
} from '@plitzi/sdk-shared/sketch';

/** The kinds whose words the floating tools style and write in place. */
export const TEXT_KINDS: ReadonlySet<SketchObjectKind> = new Set(['heading', 'text', 'button', 'link']);

/** The kinds whose ground the floating tools paint: a layer's too. */
export const FILL_KINDS: ReadonlySet<SketchObjectKind> = new Set(['shape', 'button', 'input', 'image']);

/** The sizes the floating tools step words through. */
const SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 56, 64, 72, 96, 128] as const;

/** The size one step from `size`: the next of `SIZES` up or down, held to the first and the last. */
export const nextSize = (size: number, step: 1 | -1): number =>
  step > 0
    ? (SIZES.find(each => each > size) ?? SIZES[SIZES.length - 1])
    : ([...SIZES].reverse().find(each => each < size) ?? SIZES[0]);

/** The alignment a click on the floating tools' alignment goes to next. */
export const TEXT_ALIGN_NEXT: Record<SketchTextAlign, SketchTextAlign> = {
  start: 'center',
  center: 'end',
  end: 'start'
};

/** A look patch written to each of `nodes`: `null` takes a field away. */
export const lookOperations = (
  page: Pick<SketchPage, 'id'>,
  nodes: readonly Pick<SketchNode, 'id'>[],
  look: Partial<
    Record<'fill' | 'color' | 'font', string | null> & Record<'fontSize' | 'fontWeight' | 'radius', number>
  > & {
    textAlign?: SketchTextAlign;
  }
): SketchOperation[] => nodes.map(node => ({ op: 'update', pageId: page.id, id: node.id, look }));

/**
 * The fonts a person picks for words: the space's own, first "Space font" (none of its own: the page's) — and the one
 * the words have when it is not among them, so a font written elsewhere is shown, never swapped for another.
 */
export const fontChoicesOf = (
  fonts: Iterable<string>,
  current: string | undefined
): { value: string; label: string }[] => {
  const own = [...fonts];

  return [
    { value: '', label: 'Space font' },
    ...own.map(font => ({ value: font, label: font })),
    ...(current && !own.includes(current) ? [{ value: current, label: current }] : [])
  ];
};
