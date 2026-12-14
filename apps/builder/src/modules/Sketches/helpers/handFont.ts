import regular from '@fontsource/balsamiq-sans/files/balsamiq-sans-latin-400-normal.woff2?inline';
import bold from '@fontsource/balsamiq-sans/files/balsamiq-sans-latin-700-normal.woff2?inline';

/**
 * The handwriting a hand-drawn draft is written in, Balsamiq Sans (SIL Open Font License 1.1, `@fontsource`), carried
 * in the builder itself: the same on every machine, asked of no one else's server.
 */
export const HAND_FONT_FACES = [
  `@font-face{font-family:'Balsamiq Sans';font-style:normal;font-weight:400;font-display:swap;src:url(${regular}) format('woff2')}`,
  `@font-face{font-family:'Balsamiq Sans';font-style:normal;font-weight:700;font-display:swap;src:url(${bold}) format('woff2')}`
].join('\n');
