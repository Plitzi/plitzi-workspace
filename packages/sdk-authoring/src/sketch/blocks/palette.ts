import type { SketchSpace } from '../space';

/** What a block paints, by role: each the space's own token when it has one, else a plain value that reads anywhere. */
export type SketchBlockPalette = {
  /** The page's ground. */
  surface: string;
  /** A card or a band set apart from the ground. */
  raised: string;
  /** Words. */
  text: string;
  /** Words that say less: a caption, a price's period. */
  muted: string;
  /** A line between things. */
  line: string;
  /** What is pressed first: the main button. */
  primary: string;
  /** Words on `primary`. */
  onPrimary: string;
};

/**
 * The names each role is found by, in the order they are tried — the usual names of design systems (`foreground`,
 * `primary-foreground`, `card`…) — and the value used where a space has none of them.
 */
const ROLES: Record<keyof SketchBlockPalette, { names: readonly string[]; fallback: string }> = {
  surface: { names: ['background', 'surface', 'bg', 'base', 'page'], fallback: '#ffffff' },
  raised: { names: ['card', 'surface-raised', 'surface-alt', 'panel', 'muted'], fallback: '#f4f4f5' },
  text: { names: ['foreground', 'text', 'fg', 'ink', 'body', 'on-surface'], fallback: '#18181b' },
  muted: {
    names: ['muted-foreground', 'text-muted', 'subtle', 'secondary-foreground', 'text-secondary'],
    fallback: '#52525b'
  },
  line: { names: ['border', 'line', 'outline', 'divider', 'input'], fallback: '#e4e4e7' },
  primary: { names: ['primary', 'brand', 'accent', 'cta'], fallback: '#4f46e5' },
  onPrimary: {
    names: ['primary-foreground', 'on-primary', 'primary-contrast', 'cta-foreground'],
    fallback: '#ffffff'
  }
};

/** The roles a block paints with, read off the space it is put in: its tokens by name wherever they exist. */
export const sketchBlockPalette = (space: Pick<SketchSpace, 'colors'>): SketchBlockPalette => {
  const pick = (role: keyof SketchBlockPalette): string =>
    ROLES[role].names.find(name => Object.hasOwn(space.colors, name)) ?? ROLES[role].fallback;

  return {
    surface: pick('surface'),
    raised: pick('raised'),
    text: pick('text'),
    muted: pick('muted'),
    line: pick('line'),
    primary: pick('primary'),
    onPrimary: pick('onPrimary')
  };
};
