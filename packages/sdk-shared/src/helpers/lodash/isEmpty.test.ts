import _ from 'lodash';
import { describe, it, expect, test } from 'vitest';

import { isEmpty } from './isEmpty';

describe('isEmpty', () => {
  it('handles null and undefined', () => {
    expect(isEmpty(null)).toBe(true);
    expect(isEmpty(undefined)).toBe(true);
  });

  it('handles strings', () => {
    expect(isEmpty('')).toBe(true);
    expect(isEmpty('hello')).toBe(false);
  });

  it('handles arrays', () => {
    expect(isEmpty([])).toBe(true);
    expect(isEmpty([1])).toBe(false);
  });

  it('handles objects', () => {
    expect(isEmpty({})).toBe(true);
    expect(isEmpty({ a: 1 })).toBe(false);
  });

  it('handles Map and Set', () => {
    expect(isEmpty(new Map())).toBe(true);
    expect(isEmpty(new Map([['a', 1]]))).toBe(false);
    expect(isEmpty(new Set())).toBe(true);
    expect(isEmpty(new Set([1]))).toBe(false);
  });

  it('behaves the same as lodash', () => {
    const values = [
      null,
      undefined,
      '',
      'a',
      [],
      [1],
      {},
      { a: 1 },
      new Map(),
      new Map([['a', 1]]),
      new Set(),
      new Set([1])
    ];

    for (const v of values) {
      expect(isEmpty(v)).toBe(_.isEmpty(v));
    }
  });

  it('handles Object.create(null)', () => {
    const obj = Object.create(null) as { a: number };
    expect(isEmpty(obj)).toBe(_.isEmpty(obj));

    obj.a = 1;
    expect(isEmpty(obj)).toBe(_.isEmpty(obj));
  });

  it('handles arguments object', () => {
    const getArgs = (...args: unknown[]) => args;
    const emptyArgs = getArgs();
    const filledArgs = getArgs(1, 2);

    expect(isEmpty(emptyArgs)).toBe(_.isEmpty(emptyArgs));
    expect(isEmpty(filledArgs)).toBe(_.isEmpty(filledArgs));
  });

  it('handles typed arrays', () => {
    const empty = new Uint8Array();
    const filled = new Uint8Array([1, 2]);

    expect(isEmpty(empty)).toBe(_.isEmpty(empty));
    expect(isEmpty(filled)).toBe(_.isEmpty(filled));
  });

  it('handles primitives like lodash', () => {
    expect(isEmpty(0)).toBe(!_.isEmpty(0));
    expect(isEmpty(1)).toBe(!_.isEmpty(1));
    expect(isEmpty(true)).toBe(!_.isEmpty(true));
    expect(isEmpty(false)).toBe(!_.isEmpty(false));
    expect(isEmpty(Symbol('a'))).toBe(!_.isEmpty(Symbol('a')));
  });

  it('handles Date and RegExp', () => {
    const date = new Date();
    const regex = /a/;

    expect(isEmpty(date)).toBe(_.isEmpty(date));
    expect(isEmpty(regex)).toBe(_.isEmpty(regex));
  });

  test('stress test: isEmpty works on large array and object', () => {
    const bigArr = Array.from({ length: 10000 }, () => 1);
    const bigObj: Record<string, number> = {};
    for (let i = 0; i < 10000; i++) {
      bigObj[`key${i}`] = i;
    }
    expect(isEmpty(bigArr)).toBe(false);
    expect(isEmpty(bigObj)).toBe(false);
    expect(isEmpty([])).toBe(true);
    expect(isEmpty({})).toBe(true);
  }, 5000);
});
