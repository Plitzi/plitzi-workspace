import { describe, expect, it } from 'vitest';

import { sketchTextFits, sketchTextHeight } from './measure';

import type { SketchObject } from '@plitzi/sdk-shared/sketch';

const heading = (text: string, width: number, height: number, fontSize: number): SketchObject => ({
  id: 'title',
  parentId: 'home',
  type: 'object',
  kind: 'heading',
  text,
  box: { x: 0, y: 0, width, height, rotation: 0 },
  z: 1,
  version: 1,
  look: { fontSize, lineHeight: 1.1 }
});

describe('how tall words come out', () => {
  // "Paseos felices para" is 19 letters at 60px: 593px, which fit 620 — the space after its last word counted, it
  // was broken onto a third line, and a box that holds the heading was said not to.
  it('counts a space between words, never after a line’s last', () => {
    const title = heading('Paseos felices para perros felices', 620, 160, 60);

    expect(sketchTextHeight(title)).toBeCloseTo(2 * 60 * 1.1);
    expect(sketchTextFits(title)).toBe(true);
  });

  it('still says words do not fit a box too small for them', () => {
    expect(sketchTextFits(heading('Paseos felices para perros felices', 620, 60, 60))).toBe(false);
    expect(sketchTextFits(heading('Paseos felices para perros felices', 300, 160, 60))).toBe(false);
  });

  it('breaks a word longer than the line it is in', () => {
    expect(sketchTextHeight(heading('Supercalifragilístico', 100, 40, 20))).toBeGreaterThan(20 * 1.1 * 2);
  });
});
