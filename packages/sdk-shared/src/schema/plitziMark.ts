/**
 * Plitzi's mark: a P built from three pieces on a 32-unit grid — the stem, and its bowl in two — for the three ways into
 * one live document: the code, the builder and the agents. Apart, on a large mark, they read as three; at a tab's 16 px
 * their seams close and they are one P. White and two lilacs on the brand's violet, in a rounded square.
 *
 * The one drawing every surface shows: a tab that names no icon, the builder's bar, a static deploy, a mail (rasterized),
 * and the brand's own pages, which draw it in `currentColor` to follow their scheme.
 */

/** The three pieces, on the mark's 32-unit grid. */
export const PLITZI_MARK_PIECES = {
  /** The stem: the code, what the rest stands on. */
  code: 'M11.5 7A2.5 2.5 0 0 1 14 9.5v13a2.5 2.5 0 0 1-5 0v-13A2.5 2.5 0 0 1 11.5 7z',
  /** The bowl's upper half: the builder. */
  builder: 'M14.6 7h1.9a6.5 6.5 0 0 1 6.5 6.2h-3a3 3 0 0 0-3-2.7h-2.4z',
  /** The bowl's lower half: the agents. */
  agents: 'M23 13.8a6.5 6.5 0 0 1-6.5 6.2h-1.9v-3.5h2.4a3 3 0 0 0 3-2.7z'
} as const;

/** Each piece's colour on the tile. */
export const PLITZI_MARK_TONES = { code: '#ffffff', builder: '#e6e0ff', agents: '#b2a4ff' } as const;

/** The pieces' opacities where the P is drawn in one ink: the same steps the tones take. */
export const PLITZI_MARK_INK_OPACITY = { code: 1, builder: 0.84, agents: 0.6 } as const;

/** The brand's violet, the tile's colour wherever the mark cannot follow a scheme. */
export const PLITZI_VIOLET = '#5b3df5';

// `Object.keys` types its keys as strings; these are exactly the pieces' own.
const PIECES = Object.keys(PLITZI_MARK_PIECES) as (keyof typeof PLITZI_MARK_PIECES)[];

/**
 * The mark — the tile and its pieces — with the tile in `tile`: the violet as a file, `currentColor` where a page's
 * scheme decides it. `size` writes its width and height, for a file opened on its own.
 */
export const plitziMarkSvg = ({ tile = PLITZI_VIOLET, size }: { tile?: string; size?: number } = {}): string =>
  [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"${size === undefined ? '' : ` width="${String(size)}" height="${String(size)}"`}>`,
    `  <rect width="32" height="32" rx="8.5" fill="${tile}"/>`,
    ...PIECES.map(piece => `  <path d="${PLITZI_MARK_PIECES[piece]}" fill="${PLITZI_MARK_TONES[piece]}"/>`),
    '</svg>'
  ].join('\n');

/** The P alone, in one ink (`currentColor` by default), for a ground that is already the brand's or a single colour. */
export const plitziGlyphSvg = ({ ink = 'currentColor' }: { ink?: string } = {}): string =>
  [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="9 7 14 18">',
    ...PIECES.map(
      piece =>
        `  <path d="${PLITZI_MARK_PIECES[piece]}" fill="${ink}"${PLITZI_MARK_INK_OPACITY[piece] === 1 ? '' : ` fill-opacity="${String(PLITZI_MARK_INK_OPACITY[piece])}"`}/>`
    ),
    '</svg>'
  ].join('\n');

/** The mark as a file: the violet tile, 512 px when opened on its own. */
export const PLITZI_MARK_SVG = plitziMarkSvg({ size: 512 });

/** The mark as an address a page can draw it from without asking any site for it: `<img src>`, a link's icon. */
export const PLITZI_MARK_DATA_URL = `data:image/svg+xml,${encodeURIComponent(PLITZI_MARK_SVG)}`;

/** FNV-1a over the text, 32 bits, in base 36: short, and the same in a browser and on a server. */
const fingerprint = (text: string): string => {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) {
    hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193) >>> 0;
  }

  return hash.toString(36);
};

/**
 * The drawing's own fingerprint: it changes when the drawing does. The address of the mark's file carries it
 * (`DEFAULT_FAVICON`), so a new mark is a new address — no cache, the edge's or a browser's, keeps showing the old one.
 */
export const PLITZI_MARK_VERSION = fingerprint(PLITZI_MARK_SVG);
