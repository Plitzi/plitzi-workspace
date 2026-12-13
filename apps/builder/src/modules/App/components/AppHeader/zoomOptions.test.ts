import { describe, expect, it } from 'vitest';

import { CANVAS_ZOOMS, zoomOptionsOf } from './zoomOptions';

describe('the zoom list', () => {
  it('offers the page canvas 50% to 300%, the zoom now picked', () => {
    const { options, value } = zoomOptionsOf(CANVAS_ZOOMS, 1);

    expect(options.at(0)).toEqual({ label: '50%', value: '0.50' });
    expect(options.at(-1)).toEqual({ label: '300%', value: '3.00' });
    expect(value).toBe('1.00');
  });

  it('says a zoom that is none of its levels in its place, as a wheel or a pinch leaves one', () => {
    const { options, value } = zoomOptionsOf([0.5, 1, 2], 0.83);

    expect(options.map(option => option.label)).toEqual(['50%', '83%', '100%', '200%']);
    expect(value).toBe('0.83');
  });
});
