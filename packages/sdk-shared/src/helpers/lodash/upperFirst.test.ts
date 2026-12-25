import _ from 'lodash';
import { describe, it, expect, test } from 'vitest';

import { upperFirst } from './upperFirst';

describe('upperFirst', () => {
  it('capitalizes the first character', () => {
    expect(upperFirst('hello')).toBe('Hello');
    expect(upperFirst('Hello')).toBe('Hello');
  });

  it('returns empty string for null, undefined or empty', () => {
    expect(upperFirst(null as unknown as string)).toBe('');
    expect(upperFirst(undefined as unknown as string)).toBe('');
    expect(upperFirst('')).toBe('');
  });

  it('behaves the same as lodash', () => {
    const values = ['hello', 'Hello', '', 'a', '1abc'];
    for (const v of values) {
      expect(upperFirst(v)).toBe(_.upperFirst(v));
    }
  });

  test('stress test: upperFirst works on large array of strings', () => {
    const arr = Array.from({ length: 10000 }, (_, i) => `word${i}`);
    const result = arr.map(upperFirst);
    expect(result[0]).toBe('Word0');
    expect(result[9999]).toBe('Word9999');
    expect(Array.isArray(result)).toBe(true);
  }, 5000);
});
