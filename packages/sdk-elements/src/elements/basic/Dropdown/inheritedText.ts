import type { CSSProperties } from 'react';

/**
 * The text an element would have inherited where it is written — the page's font, its size, its colour — for a popup
 * drawn at the space's root, which is outside the page that says them: a menu on a page in Geist opened in Times.
 */
const inheritedText = (node: Element): CSSProperties => {
  const { fontFamily, fontSize, fontWeight, fontStyle, lineHeight, letterSpacing, color } = getComputedStyle(node);

  return { display: 'contents', fontFamily, fontSize, fontWeight, fontStyle, lineHeight, letterSpacing, color };
};

export default inheritedText;
