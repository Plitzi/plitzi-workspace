import { column, object } from './spec';
import { words } from './words';

import type { SketchBlockPalette } from './palette';
import type { BlockLayer, BlockNode } from './spec';
import type { SketchBlockContext } from './types';

/** How far a block keeps its content from the page's sides, by how wide the page is. */
export const sideOf = (width: number): number => (width >= 1000 ? 64 : width >= 700 ? 40 : 20);

/** How wide a block's content runs: the page less its sides, never wider than reads well. */
export const contentOf = (width: number, most = 1120): number => Math.min(most, width - sideOf(width) * 2);

/** How many cards sit side by side at a content width. */
export const columnsOf = (content: number, most = 3): number =>
  content >= 900 ? most : content >= 600 ? Math.min(2, most) : 1;

/** The cards' width in a grid of `columns`, `gap` apart. */
export const cellOf = (content: number, columns: number, gap = 24): number => (content - gap * (columns - 1)) / columns;

/**
 * A band the page's width, what it holds centred in it: its padding above and below, and at its sides the page's side
 * margin — what it holds is never wider than the content, so centring keeps it there however tall the band is.
 */
export const band = (
  { width, palette }: SketchBlockContext,
  name: string,
  children: BlockNode[],
  options: { fill?: string; vertical?: number; gap?: number } = {}
): BlockLayer =>
  column(
    width,
    {
      name,
      padding: Math.min(options.vertical ?? 80, width >= 700 ? 120 : 48),
      gap: options.gap ?? 24,
      align: 'center',
      look: { fill: options.fill ?? palette.surface }
    },
    children
  );

export const headingLook = (palette: SketchBlockPalette, size: number, align: 'start' | 'center' = 'start') => ({
  color: palette.text,
  fontSize: size,
  fontWeight: 700,
  lineHeight: 1.15,
  textAlign: align
});

export const textLook = (
  palette: SketchBlockPalette,
  size = 18,
  align: 'start' | 'center' = 'start',
  muted = true
) => ({
  color: muted ? palette.muted : palette.text,
  fontSize: size,
  lineHeight: 1.5,
  textAlign: align
});

export const button = (palette: SketchBlockPalette, text: string, main = true, width = 180) =>
  object('button', width, 48, {
    text,
    look: main
      ? { fill: palette.primary, color: palette.onPrimary, radius: 10, fontWeight: 600 }
      : { fill: palette.surface, color: palette.text, radius: 10, border: { width: 1, color: palette.line } }
  });

export const card = (palette: SketchBlockPalette, width: number, children: BlockNode[], name = 'card') =>
  column(
    width,
    {
      name,
      padding: 24,
      gap: 12,
      look: { fill: palette.raised, radius: 16, border: { width: 1, color: palette.line } }
    },
    children
  );

/** A heading and a line under it, as a section opens. */
export const intro = (
  palette: SketchBlockPalette,
  content: number,
  title: string,
  line: string,
  align: 'start' | 'center'
) => [
  words('heading', title, content, headingLook(palette, content >= 600 ? 40 : 30, align)),
  words('text', line, content, textLook(palette, 18, align))
];

export const fieldOf = (palette: SketchBlockPalette, label: string, placeholder: string, width: number, height = 72) =>
  object('input', width, height, { text: label, placeholder, look: { color: palette.text } });
