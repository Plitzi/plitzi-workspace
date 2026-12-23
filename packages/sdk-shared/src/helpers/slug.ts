/** Letters that are not a plain one with a mark on it, as the plain ones they are written with. */
const PLAIN: Readonly<Record<string, string>> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', ł: 'l', þ: 'th' };

/**
 * What a person called something, as it reads in an address: `Menú del día` is `menu-del-dia` — lowercase letters,
 * digits and one dash between words, a letter with a mark written plain. Empty when it holds none of them.
 */
export const slugOf = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}|['’]/gu, '')
    .replace(/[ßæœøđðłþ]/g, letter => PLAIN[letter])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
