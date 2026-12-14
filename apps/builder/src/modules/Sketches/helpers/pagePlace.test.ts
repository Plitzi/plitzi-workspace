import { describe, expect, it } from 'vitest';

import { MIN_PAGE_SIZE, resizedPage } from './pagePlace';

const page = { x: 100, y: 50, width: 1440, height: 900 };

describe('resizedPage', () => {
  it('grows a page by its end sides, where it sits', () => {
    expect(resizedPage(page, { x: 'end', y: 'end' }, 60, 300)).toEqual({ x: 100, y: 50, width: 1500, height: 1200 });
    expect(resizedPage(page, { y: 'end' }, 60, 300)).toEqual({ x: 100, y: 50, width: 1440, height: 1200 });
  });

  it('moves its corner by a start side, the far side kept', () => {
    expect(resizedPage(page, { x: 'start', y: 'start' }, 40, -100)).toEqual({
      x: 140,
      y: -50,
      width: 1400,
      height: 1000
    });
  });

  it('never makes a page smaller than a page reads as, its far side still kept', () => {
    expect(resizedPage(page, { x: 'start' }, 5000, 0)).toEqual({
      x: 100 + 1440 - MIN_PAGE_SIZE,
      y: 50,
      width: MIN_PAGE_SIZE,
      height: 900
    });
    expect(resizedPage(page, { y: 'end' }, 0, -5000).height).toBe(MIN_PAGE_SIZE);
  });
});
