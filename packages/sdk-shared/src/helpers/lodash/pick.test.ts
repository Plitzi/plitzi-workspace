import _ from 'lodash';
import { describe, it, expect, test } from 'vitest';

import { pick } from './pick';

describe('pick', () => {
  const obj = { a: 1, b: 2, c: 3 };

  it('pick works', () => {
    const result = pick(obj, ['a', 'c']);
    expect(result).toEqual({ a: 1, c: 3 });
  });

  it('optional values are handled correctly', () => {
    const objWithUndefined = { a: 1, b: undefined, c: 3 } as { a: number; b?: number; c: number };
    const picked = pick(objWithUndefined, ['a', 'b']);
    expect(picked).toEqual({ a: 1 });
    const objWithMissingValues = { a: 1, c: 3 } as { a: number; b?: number; c: number };
    const pickedMissing = pick(objWithMissingValues, ['a', 'b']);
    expect(pickedMissing).toEqual({ a: 1 });
  });

  it('pick with empty paths returns empty object', () => {
    const obj = { a: 1 };
    expect(pick(obj, [])).toEqual({});
  });

  it('deep cases: picks deep nested value', () => {
    const obj = {
      user: {
        name: 'john',
        address: {
          city: 'Lisbon',
          zip: 1000
        }
      },
      list: [{ id: 1, value: 'a' }]
    };
    const result = pick(obj, ['user.address.city']);
    expect(result).toEqual({
      user: {
        address: {
          city: 'Lisbon'
        }
      }
    });
  });

  it('deep cases: picks multiple deep paths', () => {
    const obj = {
      user: {
        name: 'john',
        address: {
          city: 'Lisbon',
          zip: 1000
        }
      },
      list: [{ id: 1, value: 'a' }]
    };
    const result = pick(obj, ['user.name', 'user.address.zip']);
    expect(result).toEqual({
      user: {
        name: 'john',
        address: {
          zip: 1000
        }
      }
    });
  });

  it('deep cases: supports array index paths', () => {
    const obj = {
      user: { name: 'john', address: { city: 'Lisbon', zip: 1000 } },
      list: [{ id: 1, value: 'a' }]
    };
    const result = pick(obj, ['list[0].value']);
    expect(result).toEqual({
      list: [{ value: 'a' }]
    });
  });

  it('deep cases: ignores non-existing paths', () => {
    const obj = {
      user: { name: 'john', address: { city: 'Lisbon', zip: 1000 } },
      list: [{ id: 1, value: 'a' }]
    };
    const result = pick(obj, ['user.age']);
    expect(result).toEqual({});
  });

  it('deep cases: does not mutate original object', () => {
    const obj = {
      user: { name: 'john', address: { city: 'Lisbon', zip: 1000 } },
      list: [{ id: 1, value: 'a' }]
    };
    const result = pick(obj, ['user.name']);
    expect(obj.user.name).toBe('john');
    expect(result).not.toBe(obj);
  });

  it('handles overlapping paths', () => {
    const obj = {
      user: {
        name: 'john',
        address: { city: 'Lisbon', zip: 1000 }
      }
    };
    const result = pick(obj, ['user', 'user.address.city']);
    expect(result).toEqual({
      user: {
        name: 'john',
        address: { city: 'Lisbon', zip: 1000 }
      }
    });
  });

  it('supports array path syntax form', () => {
    const obj = { a: { b: 1 } };
    const result = pick(obj, [['a', 'b']]);
    expect(result).toEqual({ a: { b: 1 } });
  });

  it('behaves the same as lodash', () => {
    const obj = { a: 1, b: { c: 2, d: 3 } };
    const result1 = pick(obj, ['a', 'b.c']);
    const result2 = _.pick(obj, ['a', 'b.c']);
    expect(result1).toEqual(result2);
    const result3 = pick(obj, ['a']);
    const result4 = _.pick(obj, ['a']);
    expect(result3).toEqual(result4);
    const result5 = pick(obj, ['b.c']);
    const result6 = _.pick(obj, ['b.c']);
    expect(result5).toEqual(result6);
    const result7 = pick(obj, ['a', 'b']);
    const result8 = _.pick(obj, ['a', 'b']);
    expect(result7).toEqual(result8);
  });

  it('extended comparison with lodash', () => {
    const obj = {
      user: {
        name: 'alice',
        credentials: { password: '1234', token: 'abcd' },
        addresses: [
          { city: 'Lisbon', zip: 1000 },
          { city: 'Porto', zip: 2000 }
        ]
      },
      items: [
        { id: 1, value: 'a' },
        { id: 2, value: 'b' }
      ],
      meta: null
    };
    const paths = ['user.name', 'user.credentials.password', 'user.addresses[0].city', 'items[1].value'];
    const result1 = pick(obj, paths);
    const result2 = _.pick(obj, paths);
    expect(result1).toEqual(result2);
    const arrayPaths = [
      ['user', 'credentials', 'password'],
      ['items', '1', 'value']
    ];
    const resultArr1 = pick(obj, arrayPaths);
    const resultArr2 = _.pick(
      obj,
      arrayPaths.map(path => path.join('.'))
    );
    expect(resultArr1).toEqual(resultArr2);

    const obj2 = {
      id1: { fullName: 'Jhon' },
      id2: { fullName: 'Peter' },
      id3: { fullName: 'Jose' }
    };

    const arrayPaths2 = ['id1', 'id3'];
    const resultArr3 = pick(obj2, arrayPaths2);
    const resultArr4 = _.pick(obj2, arrayPaths2);
    expect(resultArr3).toEqual(resultArr4);
  });

  test('stress test: pick works on large object', () => {
    const bigObj: Record<string, number> = {};
    for (let i = 0; i < 10000; i++) {
      bigObj[`key${i}`] = i;
    }
    const keys = ['key10', 'key9999', 'key5000', 'notfound'];
    const result = pick(bigObj, keys);
    expect(result).toHaveProperty('key10', 10);
    expect(result).toHaveProperty('key9999', 9999);
    expect(result).toHaveProperty('key5000', 5000);
    expect(result).not.toHaveProperty('notfound');
    expect(typeof result).toBe('object');
  }, 5000);
});
