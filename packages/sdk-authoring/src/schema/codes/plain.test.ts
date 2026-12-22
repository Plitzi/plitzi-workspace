import { describe, expect, test } from 'vitest';

import { AUTHORING_CODES, AUTHORING_ONLY_CODES } from './index';
import PLAIN_WORDS, { plainWordsOf } from './plain';

const rows = Object.entries(PLAIN_WORDS);

describe('PLAIN_WORDS', () => {
  test('says only codes the builder can answer with', () => {
    const outside = rows
      .map(([code]) => code)
      .filter(code => !(code in AUTHORING_CODES) || AUTHORING_ONLY_CODES.has(code));

    expect(outside).toEqual([]);
  });

  test('is free of code: no backticks, no camelCase names, no braces', () => {
    const technical = rows
      .filter(([, { title, text }]) => /[`{}]|\b[a-z]+[A-Z]\w*/.test(`${title} ${text}`))
      .map(([code]) => code);

    expect(technical).toEqual([]);
  });

  test('has a heading that fits in a line, and says what to do in few words', () => {
    const long = rows.filter(([, { title, text }]) => title.length > 64 || text.length > 170).map(([code]) => code);
    const unfinished = rows
      .filter(([, { title, text }]) => title.endsWith('.') || !text.endsWith('.'))
      .map(([code]) => code);

    expect({ long, unfinished }).toEqual({ long: [], unfinished: [] });
  });

  test('answers nothing for a code it does not have', () => {
    expect(plainWordsOf('image-without-alt')?.title).toBe('An image has no description');
    expect(plainWordsOf('toString')).toBeUndefined();
  });
});
