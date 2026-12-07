import type { Migration, MigrationPlace } from '../types';

const lineOf = (text: string, index: number): number => text.slice(0, index).split('\n').length;

/** Each call of `name(…)`'s arguments as written: from its `(` to the `)` that closes it. */
const callsOf = (text: string, name: string): { start: number; body: string }[] =>
  [...text.matchAll(new RegExp(`\\b${name}\\s*\\(`, 'g'))].map(match => {
    const start = match.index + match[0].length;
    let depth = 1;
    let at = start;
    while (at < text.length && depth > 0) {
      depth += text[at] === '(' ? 1 : text[at] === ')' ? -1 : 0;
      at += 1;
    }

    return { start, body: text.slice(start, at - 1) };
  });

/** A key among an object's options — written out (`images:`) or shorthand (`images,`). */
const keyOf = (key: string): RegExp => new RegExp(`\\b${key}\\s*(?::|,|\\})`, 'g');

/** Where a server's options are written: the project's `serverOptions.ts`, or a server started by hand. */
const SERVER_OPTIONS = /\bProjectServerOptions\b|\b(?:createServer|createPlatform|serveProject)\s*\(/;

const placesOf = (text: string, start: number, body: string, key: string, what: string): MigrationPlace[] =>
  [...body.matchAll(keyOf(key))].map(match => ({ line: lineOf(text, start + match.index), what }));

/**
 * sdk-server resizes no picture any more: `images` is gone from its options, and the `image` element takes no `sizes`
 * nor `resize` — each was read only by that resizing. Whether a picture is asked of its host at the size it is drawn
 * (`w=` on most image hosts) or an image CDN goes in front is the author's, so each place is said and none written.
 */
export const picturesNotResized: Migration = {
  id: 'picturesNotResized',
  since: '0.39.35',
  scope: 'always',
  start:
    () =>
    ({ text }) => {
      const options = SERVER_OPTIONS.test(text)
        ? [...text.matchAll(keyOf('images'))].map((match): MigrationPlace => ({
            line: lineOf(text, match.index),
            what: "the server resizes no picture any more: remove `images` (and `sharp`, if nothing else uses it) — ask the picture's host for the size it is drawn at (`w=` on most image hosts), or put an image CDN in front"
          }))
        : [];
      const images = callsOf(text, 'image').flatMap(({ start, body }) => [
        ...placesOf(
          text,
          start,
          body,
          'sizes',
          "an image takes no `sizes` any more: nothing makes the sizes it chose between — remove it, and ask the picture's host for the size it is drawn at"
        ),
        ...placesOf(
          text,
          start,
          body,
          'resize',
          'an image takes no `resize` any more: no picture is resized — remove it'
        )
      ]);

      return Promise.resolve([...options, ...images].sort((a, b) => a.line - b.line));
    }
};
