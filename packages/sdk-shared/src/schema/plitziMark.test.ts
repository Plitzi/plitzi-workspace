import { describe, expect, it } from 'vitest';

import { DEFAULT_FAVICON, DEFAULT_FAVICON_PATH } from './pageHead';
import {
  PLITZI_MARK_DATA_URL,
  PLITZI_MARK_PIECES,
  PLITZI_MARK_SVG,
  PLITZI_MARK_VERSION,
  PLITZI_VIOLET,
  plitziGlyphSvg,
  plitziMarkSvg
} from './plitziMark';

describe('schema/plitziMark', () => {
  it('is one SVG document, square, its violet tile and its three pieces', () => {
    expect(PLITZI_MARK_SVG).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32" width="512"/);
    expect(PLITZI_MARK_SVG.endsWith('</svg>')).toBe(true);
    expect(PLITZI_MARK_SVG).toContain(`fill="${PLITZI_VIOLET}"`);
    for (const piece of Object.values(PLITZI_MARK_PIECES)) {
      expect(PLITZI_MARK_SVG).toContain(piece);
    }
  });

  it('draws its tile in whatever colour a page says, and the P alone in one ink', () => {
    expect(plitziMarkSvg({ tile: 'currentColor' })).toContain(
      '<rect width="32" height="32" rx="8.5" fill="currentColor"/>'
    );
    expect(plitziMarkSvg({ tile: 'currentColor' })).not.toContain('width="512"');
    expect(plitziGlyphSvg()).not.toContain('<rect');
    expect(plitziGlyphSvg().match(/fill="currentColor"/g)).toHaveLength(3);
    expect(plitziGlyphSvg({ ink: '#ffffff' })).toContain('fill="#ffffff"');
  });

  it('draws from its address without asking any site', () => {
    expect(decodeURIComponent(PLITZI_MARK_DATA_URL.replace('data:image/svg+xml,', ''))).toBe(PLITZI_MARK_SVG);
    expect(PLITZI_MARK_DATA_URL).not.toContain('https://cdn.');
  });

  it('is fingerprinted by its drawing, so a new drawing is a new address', () => {
    expect(PLITZI_MARK_VERSION).toMatch(/^[0-9a-z]{1,7}$/);
    expect(DEFAULT_FAVICON).toBe(`${DEFAULT_FAVICON_PATH}?v=${PLITZI_MARK_VERSION}`);
  });
});
