/**
 * Colours as numbers: read from the CSS a value or a computed style writes, laid over one another, and compared the way
 * WCAG 2 compares them. One reading for every reader — the dev tools' contrast check, the CLI's theme check and a
 * tenant's brand — so a colour that passes one never fails another.
 */

/** Red, green and blue from 0 to 255, and the alpha from 0 to 1. */
export type Rgba = [number, number, number, number];

const CHANNELS = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i;

const SRGB = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+%?))?\)$/i;

const HEX = /^#([\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;

const opacityOf = (alpha: string | undefined): number => {
  if (alpha === undefined) {
    return 1;
  }

  return alpha.endsWith('%') ? parseFloat(alpha) / 100 : parseFloat(alpha);
};

/**
 * `rgb()`, `rgba()`, `color(srgb …)`, hex (3, 4, 6 or 8 digits) and `transparent` — what a value or a computed style
 * writes where nothing can paint one. Anything else is undefined, never a guess: a reader that needs `oklch()` or a
 * keyword paints it first (the dev tools do, on a canvas).
 */
export const parseColor = (css: string): Rgba | undefined => {
  const value = css.trim();
  const channels = CHANNELS.exec(value);
  if (channels) {
    return [Number(channels[1]), Number(channels[2]), Number(channels[3]), opacityOf(channels.at(4))];
  }

  const srgb = SRGB.exec(value);
  if (srgb) {
    return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, opacityOf(srgb.at(4))];
  }

  const hex = HEX.exec(value)?.[1];
  if (!hex) {
    return value.toLowerCase() === 'transparent' ? [0, 0, 0, 0] : undefined;
  }

  const full = hex.length <= 4 ? hex.replace(/./g, digit => digit + digit) : hex;
  const [red, green, blue] = [0, 2, 4].map(index => parseInt(full.slice(index, index + 2), 16));
  const alpha = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;

  return [red, green, blue, alpha];
};

/** One colour laid over another, as the eye sees a translucent one. */
export const over = (top: Rgba, bottom: Rgba): Rgba => {
  const alpha = top[3] + bottom[3] * (1 - top[3]);
  if (alpha === 0) {
    return [0, 0, 0, 0];
  }

  const mix = (channel: number): number => (top[channel] * top[3] + bottom[channel] * bottom[3] * (1 - top[3])) / alpha;

  return [mix(0), mix(1), mix(2), alpha];
};

const luminance = ([red, green, blue]: Rgba): number => {
  const [r, g, b] = [red, green, blue].map(channel => {
    const value = channel / 255;

    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2's contrast ratio, from 1 to 21. Alpha is not read: lay a translucent colour `over` its ground first. */
export const contrastRatio = (first: Rgba, second: Rgba): number => {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);

  return (light + 0.05) / (dark + 0.05);
};

/** WCAG AA for body text. */
export const AA_TEXT = 4.5;

/** `#rrggbb`, alpha dropped. */
export const toHex = ([red, green, blue]: Rgba): string =>
  `#${[red, green, blue]
    .map(channel =>
      Math.round(Math.min(255, Math.max(0, channel)))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;

/** `weight` of `second` mixed into `first`, channel by channel: 0 is `first`, 1 is `second`. */
export const mixColors = (first: Rgba, second: Rgba, weight: number): Rgba => {
  const w = Math.min(1, Math.max(0, weight));

  return [0, 1, 2, 3].map(channel => first[channel] * (1 - w) + second[channel] * w) as Rgba;
};

const WHITE: Rgba = [255, 255, 255, 1];
const INK: Rgba = [17, 17, 17, 1];

/** The text colour that reads best on `ground` — white or near-black — and how well it reads. */
export const readableOn = (ground: Rgba): { color: Rgba; ratio: number } => {
  const onWhite = contrastRatio(WHITE, ground);
  const onInk = contrastRatio(INK, ground);

  return onWhite >= onInk ? { color: WHITE, ratio: onWhite } : { color: INK, ratio: onInk };
};

/** The steps of a colour's scale, light to dark: `500` is the colour itself. */
export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

export type ScaleStep = (typeof SCALE_STEPS)[number];

/** How far each step is mixed towards white (below 500) or towards black (above it). */
const SCALE_MIX: Record<ScaleStep, number> = {
  50: 0.95,
  100: 0.9,
  200: 0.75,
  300: 0.6,
  400: 0.3,
  500: 0,
  600: 0.15,
  700: 0.3,
  800: 0.45,
  900: 0.6,
  950: 0.75
};

const BLACK: Rgba = [0, 0, 0, 1];

/**
 * A colour's scale, from `50` (nearly white) to `950` (nearly black), `500` being the colour — mixed in sRGB towards
 * white and black, which is what a palette of tints and shades is and what any browser draws the same.
 */
export const colorScale = (base: Rgba): Record<ScaleStep, Rgba> => {
  const opaque: Rgba = [base[0], base[1], base[2], 1];

  return Object.fromEntries(
    SCALE_STEPS.map(step => [
      step,
      step < 500 ? mixColors(opaque, WHITE, SCALE_MIX[step]) : mixColors(opaque, BLACK, SCALE_MIX[step])
    ])
  ) as Record<ScaleStep, Rgba>;
};
