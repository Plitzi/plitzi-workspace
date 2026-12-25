import _ from 'lodash';
import { describe, it, expect, test } from 'vitest';

import { snakeCase } from './snakeCase';

describe('snakeCase', () => {
  it('converts strings to snake_case', () => {
    expect(snakeCase('HelloWorld')).toBe('hello_world');
    expect(snakeCase('foo bar')).toBe('foo_bar');
    expect(snakeCase('fooBar')).toBe('foo_bar');
  });

  it('handles null, undefined and empty string', () => {
    expect(snakeCase(null as unknown as string)).toBe('');
    expect(snakeCase(undefined as unknown as string)).toBe('');
    expect(snakeCase('')).toBe('');
  });

  it('behaves the same as lodash', () => {
    const values = ['HelloWorld', 'foo bar', 'fooBar', '', 'A', '1abc'];
    for (const v of values) {
      expect(snakeCase(v)).toBe(_.snakeCase(v));
    }
  });

  test('stress test: snakeCase works on large array of strings', () => {
    const arr = Array.from({ length: 10000 }, (_, i) => `HelloWorld${i}`);
    const result = arr.map(snakeCase);
    expect(result[0]).toBe('hello_world_0');
    expect(result[9999]).toBe('hello_world_9999');
    expect(Array.isArray(result)).toBe(true);
  }, 5000);
});
