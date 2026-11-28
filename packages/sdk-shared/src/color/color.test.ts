import { describe, expect, it } from 'vitest';

import { colorScale, contrastRatio, mixColors, over, parseColor, readableOn, toHex } from '.';

describe('reading a colour', () => {
  it('reads what a value or a computed style writes', () => {
    expect(parseColor('#7c3aed')).toEqual([124, 58, 237, 1]);
    expect(parseColor('#fff')).toEqual([255, 255, 255, 1]);
    expect(parseColor('#00000080')?.[3]).toBeCloseTo(0.5, 2);
    expect(parseColor('rgb(10, 20, 30)')).toEqual([10, 20, 30, 1]);
    expect(parseColor('rgba(10 20 30 / 50%)')).toEqual([10, 20, 30, 0.5]);
    expect(parseColor('color(srgb 1 0 0 / 0.5)')).toEqual([255, 0, 0, 0.5]);
    expect(parseColor('transparent')).toEqual([0, 0, 0, 0]);
  });

  it('never guesses what it cannot read', () => {
    expect(parseColor('oklch(0.7 0.1 200)')).toBeUndefined();
    expect(parseColor('purple')).toBeUndefined();
    expect(parseColor('#12')).toBeUndefined();
  });
});

describe('comparing colours', () => {
  it('measures contrast as WCAG 2 does', () => {
    expect(contrastRatio([0, 0, 0, 1], [255, 255, 255, 1])).toBeCloseTo(21, 5);
    expect(contrastRatio([119, 119, 119, 1], [255, 255, 255, 1])).toBeCloseTo(4.48, 2);
  });

  it('lays a translucent colour over its ground', () => {
    expect(over([0, 0, 0, 0.5], [255, 255, 255, 1])).toEqual([127.5, 127.5, 127.5, 1]);
  });

  it('picks the text that reads on a ground', () => {
    expect(toHex(readableOn([124, 58, 237, 1]).color)).toBe('#ffffff');
    expect(toHex(readableOn([250, 204, 21, 1]).color)).toBe('#111111');
  });
});

describe('a colour scale', () => {
  it('runs from nearly white to nearly black, with the colour itself at 500', () => {
    const violet = parseColor('#7c3aed') ?? [0, 0, 0, 1];
    const scale = colorScale(violet);

    expect(toHex(scale[500])).toBe('#7c3aed');
    expect(contrastRatio(scale[50], [255, 255, 255, 1])).toBeLessThan(1.2);
    expect(contrastRatio(scale[950], [0, 0, 0, 1])).toBeLessThan(2);
    expect(toHex(mixColors(violet, [255, 255, 255, 1], 1))).toBe('#ffffff');
  });
});
