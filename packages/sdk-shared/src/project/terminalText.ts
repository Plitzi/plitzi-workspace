/** How many columns a character takes: two for the wide (CJK, most emoji), none for a mark that joins the one before. */
export const charWidth = (point: number): 0 | 1 | 2 => {
  if (
    (point >= 0x0300 && point <= 0x036f) ||
    (point >= 0x200b && point <= 0x200f) ||
    (point >= 0x20d0 && point <= 0x20ff) ||
    (point >= 0xfe00 && point <= 0xfe0f)
  ) {
    return 0;
  }

  return (point >= 0x1100 && point <= 0x115f) ||
    (point >= 0x2e80 && point <= 0xa4cf && point !== 0x303f) ||
    (point >= 0xac00 && point <= 0xd7a3) ||
    (point >= 0xf900 && point <= 0xfaff) ||
    (point >= 0xfe30 && point <= 0xfe4f) ||
    (point >= 0xff00 && point <= 0xff60) ||
    (point >= 0xffe0 && point <= 0xffe6) ||
    (point >= 0x1f300 && point <= 0x1f64f) ||
    (point >= 0x1f680 && point <= 0x1f6ff) ||
    (point >= 0x1f900 && point <= 0x1f9ff) ||
    (point >= 0x20000 && point <= 0x3fffd)
    ? 2
    : 1;
};

/** How many columns `text` takes on screen. */
export const textWidth = (text: string): number => {
  let sum = 0;
  for (const char of text) {
    sum += charWidth(char.codePointAt(0) ?? 0);
  }

  return sum;
};

/** `text` in lines of `room` columns at most, broken between words. */
export const wrap = (text: string, room: number): string[] => {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line !== '' && textWidth(`${line} ${word}`) > room) {
      out.push(line);
      line = word;
    } else {
      line = line === '' ? word : `${line} ${word}`;
    }
  }

  return [...out, ...(line === '' ? [] : [line])];
};

/** `text` cut to `room` columns, an ellipsis where it was cut: never a character split, never a line pushed down. */
export const clip = (text: string, room: number): string => {
  if (textWidth(text) <= room) {
    return text;
  }

  let kept = '';
  let used = 0;
  for (const char of text) {
    const width = charWidth(char.codePointAt(0) ?? 0);
    if (used + width > room - 1) {
      break;
    }

    kept += char;
    used += width;
  }

  return `${kept.trimEnd()}…`;
};
