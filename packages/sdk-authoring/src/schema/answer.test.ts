import { describe, expect, it } from 'vitest';

import { processTwigParam } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { answerOf, answerTemplate } from './answer';

const scope = { rate: { total: 12, label: 'Say "hi"\nthere', open: false, rows: [{ id: 'a' }] } };

describe('an answer written as the object it is', () => {
  const answer = {
    ok: true,
    note: 'Total "today": {{ rate.total }}',
    said: 'He wrote {{ rate.label }}',
    total: '{{ rate.total }}',
    label: '{{ rate.label }}',
    open: '{{ rate.open }}',
    big: '{{ rate.total > 10 }}',
    list: ['{{ rate.rows }}', 1, null]
  };

  it('answers each value with its type, whatever the values hold', () => {
    expect(processTwigParam(answerTemplate(answer), scope)).toEqual({
      ok: true,
      note: 'Total "today": 12',
      said: 'He wrote Say "hi"\nthere',
      total: 12,
      label: 'Say "hi"\nthere',
      open: false,
      big: true,
      list: [[{ id: 'a' }], 1, null]
    });
  });

  it('is read back from its template, however the builder spaced it', () => {
    expect(answerOf(answerTemplate(answer))).toEqual(answer);
    expect(answerOf('{\n  "total": {{ rate.total|json_encode }},\n  "ok": true\n}')).toEqual({
      total: '{{ rate.total }}',
      ok: true
    });
  });

  it.each([
    ['a token printed bare', '{ "total": {{ rate.total }} }'],
    ['one asked as text', '{ "total": "{{ rate.total }}" }'],
    ['a value whole', '{{ rate }}'],
    ['a document that is not one', '{ "total": }']
  ])('stays a template: %s', (_what, template) => {
    expect(answerOf(template)).toBeUndefined();
  });
});
