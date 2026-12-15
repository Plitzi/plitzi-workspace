import { sketchTypeOf } from '@plitzi/sdk-authoring';

import { FILL_KINDS, TEXT_KINDS } from './quickStyle';

import type { SketchNode } from '@plitzi/sdk-shared/sketch';

/** The look's values a layer or an object shows in the inspector: only those that change how it is drawn. */
export type LookField =
  | 'fill'
  | 'color'
  | 'font'
  | 'fontSize'
  | 'fontWeight'
  | 'lineHeight'
  | 'textAlign'
  | 'radius'
  | 'border'
  | 'shadow'
  | 'opacity';

/**
 * Which of the look's values a layer or object takes: words their colour, font, size, weight, leading and alignment
 * (an icon its colour and size); a ground — a layer, a shape, a button, a field, a picture — its fill, corners, border
 * and shadow; all, opacity.
 * A value that changes nothing it draws is not offered: a text's fill, a layer's font.
 */
export const lookFieldsOf = (node: SketchNode): ReadonlySet<LookField> => {
  const fields = new Set<LookField>(['opacity']);
  const grounded = node.type === 'layer' || FILL_KINDS.has(node.kind);
  const worded = node.type === 'object' && (TEXT_KINDS.has(node.kind) || node.kind === 'input');
  if (grounded) {
    for (const field of ['fill', 'radius', 'border', 'shadow'] as const) {
      fields.add(field);
    }
  }

  if (worded) {
    for (const field of ['color', 'font', 'fontSize', 'fontWeight', 'lineHeight', 'textAlign'] as const) {
      fields.add(field);
    }
  }

  if (node.type === 'object' && node.kind === 'icon') {
    fields.add('color');
    fields.add('fontSize');
  }

  return fields;
};

/** A weight by its name, as a type tool says it. */
export const FONT_WEIGHTS = [
  { value: 100, label: 'Thin' },
  { value: 200, label: 'Extra light' },
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semibold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extra bold' },
  { value: 900, label: 'Black' }
] as const;

const weightName = (weight: number): string =>
  `${FONT_WEIGHTS.find(each => each.value === weight)?.label ?? 'Weight'} ${String(weight)}`;

/** How heavy words are drawn when none is set: a heading bold, the rest regular — as the floating text tools read it. */
export const defaultWeightOf = (node: SketchNode): number =>
  node.type === 'object' && node.kind === 'heading' ? 700 : 400;

/** The size words are drawn at when none is set: their kind's. */
export const defaultSizeOf = (node: SketchNode): number | undefined =>
  node.type === 'object' ? sketchTypeOf({ ...node, look: { ...node.look, fontSize: undefined } }).size : undefined;

/** The leading words are drawn at when none is set: their kind's. */
export const defaultLeadingOf = (node: SketchNode): number | undefined =>
  node.type === 'object' ? sketchTypeOf({ ...node, look: { ...node.look, lineHeight: undefined } }).leading : undefined;

/** The colour a border is drawn in when it is given a width and no colour: the space's `border`, else its first. */
export const borderFallbackOf = (colors: Readonly<Record<string, string>>): string =>
  Object.hasOwn(colors, 'border') ? 'border' : (Object.keys(colors).at(0) ?? '#d4d4d8');

/** The weights to pick from: the default first, said with what it is, then each by its name — and one set by hand. */
export const weightChoicesOf = (node: SketchNode): { value: string; label: string }[] => {
  const current = node.look.fontWeight;

  return [
    { value: '', label: `Default · ${weightName(defaultWeightOf(node))}` },
    ...FONT_WEIGHTS.map(each => ({ value: String(each.value), label: weightName(each.value) })),
    ...(current !== undefined && !FONT_WEIGHTS.some(each => each.value === current)
      ? [{ value: String(current), label: weightName(current) }]
      : [])
  ];
};

/** Shadows to pick when the space names none of its own, from a whisper to a lift. */
export const SHADOW_PRESETS = [
  { value: '0 1px 3px rgba(0, 0, 0, 0.12)', label: 'Soft' },
  { value: '0 4px 12px rgba(0, 0, 0, 0.16)', label: 'Medium' },
  { value: '0 12px 32px rgba(0, 0, 0, 0.22)', label: 'Strong' }
] as const;

/** The shadows to pick from: none, the space's by name, the presets — and one written by hand, as it is. */
export const shadowChoicesOf = (
  shadows: ReadonlySet<string>,
  current: string | undefined
): { value: string; label: string }[] => {
  const own = [...shadows].map(name => ({ value: name, label: name }));
  const listed = [...own, ...SHADOW_PRESETS];

  return [
    { value: '', label: 'None' },
    ...listed,
    ...(current && !listed.some(each => each.value === current) ? [{ value: current, label: 'As written' }] : [])
  ];
};

/** The colours to pick from: the default, the space's tokens by name — and a value picked by hand, as it is. */
export const paintChoicesOf = (
  colors: Readonly<Record<string, string>>,
  current: string | undefined
): { value: string; label: string }[] => [
  { value: '', label: 'Default' },
  ...Object.keys(colors).map(name => ({ value: name, label: name })),
  ...(current && !Object.hasOwn(colors, current) ? [{ value: current, label: current }] : [])
];

/** What a paint shows as a colour: a token's value, a value as it is, or nothing for the default. */
export const paintSwatchOf = (
  colors: Readonly<Record<string, string>>,
  paint: string | undefined
): string | undefined => (paint === undefined ? undefined : Object.hasOwn(colors, paint) ? colors[paint] : paint);

/** A colour as `<input type="color">` takes it — six hex digits — or black where it cannot be read as one. */
export const hexOf = (color: string | undefined): string => {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color ?? '');
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
  }

  return /^#[0-9a-f]{6}$/i.test(color ?? '') ? (color ?? '').toLowerCase() : '#000000';
};

/** Opacity as a person reads it: a percentage, 100 where none is set. */
export const opacityPercentOf = (opacity: number | undefined): number => Math.round((opacity ?? 1) * 100);
