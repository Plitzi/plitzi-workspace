import { describe, expect, it } from 'vitest';

import { formatJson } from './formatJson';

describe('formatJson', () => {
  it('lays a text in one line out as an editor does', () => {
    const value = { a: [1, { b: 'x, {y}: "z"' }, [], {}], c: { d: null, e: true } };

    expect(formatJson(JSON.stringify(value))).toBe(`${JSON.stringify(value, null, 2)}\n`);
    expect(formatJson('"alone"')).toBe('"alone"\n');
    expect(formatJson('[]')).toBe('[]\n');
  });

  it('changes nothing but the white space', () => {
    expect(formatJson('{"id":12345678901234567890,"price":1.0,"id":2,"u":"\\u00e9\\\\"}')).toBe(
      '{\n  "id": 12345678901234567890,\n  "price": 1.0,\n  "id": 2,\n  "u": "\\u00e9\\\\"\n}\n'
    );
  });

  it('leaves what is laid out already as it is', () => {
    const text = '{\n  "a": [\n    1,\n    2\n  ]\n}\n';

    expect(formatJson(text)).toBe(text);
  });

  it('answers nothing for a text that is not JSON', () => {
    expect(formatJson('{"a":')).toBeUndefined();
  });
});
