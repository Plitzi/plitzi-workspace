import { describe, expect, it } from 'vitest';

import { areasOverlap, boundsOf, sharedGround } from '.';

const area = (x: number, y: number, width = 10, height = 10) => ({ x, y, width, height });

describe('areasOverlap', () => {
  it('is true for two that share ground, whichever is named first', () => {
    expect(areasOverlap(area(0, 0), area(9, 9))).toBe(true);
    expect(areasOverlap(area(9, 9), area(0, 0))).toBe(true);
    expect(areasOverlap(area(0, 0, 100, 100), area(40, 40))).toBe(true);
  });

  it('is false for two that only touch, or share one axis', () => {
    expect(areasOverlap(area(0, 0), area(10, 0))).toBe(false);
    expect(areasOverlap(area(0, 0), area(0, 10))).toBe(false);
    expect(areasOverlap(area(0, 0), area(5, 50))).toBe(false);
  });

  it('counts what comes nearer than the margin', () => {
    expect(areasOverlap(area(0, 0), area(20, 0), 16)).toBe(true);
    expect(areasOverlap(area(0, 0), area(26, 0), 16)).toBe(false);
  });
});

describe('boundsOf', () => {
  it('is the rectangle around several, those left of zero included', () => {
    expect(boundsOf([area(-5, 3), area(20, -4, 5, 5)])).toEqual({ x: -5, y: -4, width: 30, height: 17 });
  });

  it('is one’s own for one, and none for none', () => {
    expect(boundsOf([area(3, 4)])).toEqual(area(3, 4));
    expect(boundsOf([])).toBeUndefined();
  });
});

describe('sharedGround', () => {
  it('is what one covers of the other, and nothing edge to edge or apart', () => {
    const area = { x: 0, y: 0, width: 100, height: 50 };

    expect(sharedGround(area, { x: 90, y: 40, width: 100, height: 50 })).toBe(100);
    expect(sharedGround(area, { x: 100, y: 0, width: 10, height: 10 })).toBe(0);
    expect(sharedGround(area, { x: 300, y: 300, width: 10, height: 10 })).toBe(0);
  });
});
