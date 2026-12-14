/** About how wide a letter of a peer's label is, on screen, and the label's padding. */
const LETTER = 7;
const PADDING = 12;

/**
 * What of a peer's name labels what they have selected, as wide as it is drawn on screen: their name when it fits,
 * their initial when only that does, nothing on what is too small to carry one.
 */
export const peerLabelOf = (name: string, widthOnScreen: number): string | undefined => {
  const said = name.trim();
  if (said === '') {
    return undefined;
  }

  if (said.length * LETTER + PADDING <= widthOnScreen) {
    return said;
  }

  // The first letter whole, never half of one written as two code units.
  const initial = String.fromCodePoint(said.codePointAt(0) ?? 0).toUpperCase();

  return LETTER + PADDING <= widthOnScreen ? initial : undefined;
};
