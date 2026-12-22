import { describe, expect, it } from 'vitest';

import dateConverter from './dateConverter';
import { transformerPaths } from '../transformerPaths';

const NOON = Date.UTC(2026, 11, 22, 12, 0, 0);
const told = (at: number, now = NOON): unknown =>
  dateConverter.callback(at / 1000, { asAge: true, isUnix: true }, {}, { time: { now } });

describe('dateConverter as an age', () => {
  it('is told by the page’s clock, never by the machine’s: the server and the browser say the same', () => {
    expect(told(NOON - 14 * 60_000)).toBe('14 minutes ago');
    expect(told(NOON - 14 * 60_000, NOON + 60_000)).toBe('15 minutes ago');
    expect(told(NOON + 3 * 3_600_000)).toBe('in about 3 hours');
  });

  it('has what happened within the clock’s minute as just past, not to come', () => {
    expect(told(NOON + 40_000)).toBe('less than a minute ago');
  });

  it('reads the clock, so it moves on while the page is open — a date it formats does not', () => {
    expect(transformerPaths({ action: 'dateConverter', params: { asAge: 'true' } })).toEqual(['time.now']);
    expect(transformerPaths({ action: 'dateConverter', params: { asAge: 'false' } })).toEqual([]);
    expect(transformerPaths({ action: 'twigTemplate', params: { template: '{{ source }} {{ state.a }}' } })).toEqual([
      'state.a'
    ]);
  });
});
