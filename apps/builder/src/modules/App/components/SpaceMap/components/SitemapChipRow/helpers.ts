/** Room kept at the row's end for the chip that counts the rest ("+2"), when not every chip fits. */
export const MORE_ROOM = 34;

/** A chip measured with the row whole: its width, and what it says — for the count's title once it is left out. */
export type MeasuredChip = { width: number; says: string };

/**
 * How many chips, in their order, fit `room` with `gap` between them — every one, or as many as leave room for the
 * count of the rest after them. A chip that draws nothing (no width) takes no room, nor a gap.
 */
export const chipsThatFit = (chips: readonly MeasuredChip[], room: number, gap: number): number => {
  const drawn = chips.filter(chip => chip.width > 0);
  const whole = drawn.reduce((sum, chip, index) => sum + chip.width + (index > 0 ? gap : 0), 0);
  if (whole <= room) {
    return chips.length;
  }

  let used = 0;
  let fit = 0;
  for (const chip of chips) {
    if (chip.width > 0) {
      const next = used + (used > 0 ? gap : 0) + chip.width;
      if (next + gap + MORE_ROOM > room) {
        break;
      }

      used = next;
    }

    fit += 1;
  }

  return fit;
};
