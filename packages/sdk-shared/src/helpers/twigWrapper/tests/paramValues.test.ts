import { describe, expect, it } from 'vitest';

import { processTwig, processTwigParam, processTwigValue, resolveStepParam } from '../index';

/**
 * What a flow step is handed for a param. The type is the value's own — never guessed from what its text looks like:
 * a password typed as `1234` is text, and so is a zip code, a PIN, an id.
 */
/**
 * A value template that names its parts first: the `{% set %}` say nothing of their own, so what it stands for is still
 * the one expression after them — the list, not the list rendered as text.
 */
describe('a value template with {% set %} before its expression', () => {
  const rows = [
    { id: 'a', score: 3 },
    { id: 'b', score: 9 }
  ];

  it('is the value of its expression, for a bound value and for a step param alike', () => {
    const template = '{% set min = 5 %}{{ rows|filter(r => r.score >= min) }}';

    expect(processTwigValue(template, { rows })).toEqual([{ id: 'b', score: 9 }]);
    expect(processTwigParam(template, { rows })).toEqual([{ id: 'b', score: 9 }]);
  });

  it('tolerates the whitespace around its statements', () => {
    expect(processTwigValue('{% set n = rows|length %}\n  {{ n * 2 }}\n', { rows })).toBe(4);
  });

  it('is text when anything else is written around it', () => {
    expect(processTwigValue('{% set n = 2 %}n is {{ n }}', {})).toBe('n is 2');
  });
});

describe('a literal word alone in a template', () => {
  // Spelled as names, read as values: taken for a variable nobody set, each arrived as '' — a `json` setState given
  // `{{ null }}` to empty a key failed to parse, and the panel it closed stayed open.
  it('is the value it names, for a step param and a bound value alike', () => {
    for (const [template, value] of [
      ['{{ null }}', null],
      ['{{ none }}', null],
      ['{{ false }}', false],
      ['{{ true }}', true]
    ] as const) {
      expect([template, processTwigParam(template, {})]).toEqual([template, value]);
      expect([template, processTwigValue(template, {})]).toEqual([template, value]);
    }
  });

  it('is never read off the context, even where a key of that name exists', () => {
    expect(processTwigParam('{{ null }}', { null: 'shadow' })).toBe(null);
  });

  it('renders as text the way a variable holding it does', () => {
    expect(processTwig('{{ false }}|{{ true }}|{{ null }}', {})).toBe('false|true|');
    expect(processTwig('{{ off }}|{{ on }}', { off: false, on: true })).toBe('false|true');
  });

  it('still lets a name that only starts like one be a name', () => {
    expect(processTwigParam('{{ nullable }}', { nullable: 'yes' })).toBe('yes');
    expect(processTwigParam('{{ trueName.first }}', { trueName: { first: 'Ana' } })).toBe('Ana');
  });
});

describe('processTwigParam', () => {
  it('hands on one expression’s value exactly as it is', () => {
    expect(processTwigParam('{{ password }}', { password: '1234' })).toBe('1234');
    expect(processTwigParam('{{ flag }}', { flag: 'true' })).toBe('true');
    expect(processTwigParam('{{ count }}', { count: 3 })).toBe(3);
    expect(processTwigParam('{{ on }}', { on: false })).toBe(false);
    expect(processTwigParam('{{ doc }}', { doc: { a: 1 } })).toEqual({ a: 1 });
    expect(processTwigParam('  {{ rows|filter(r => r.open) }}  ', { rows: [{ open: true }, { open: false }] })).toEqual(
      [{ open: true }]
    );
  });

  it('reads a value that is not there as an empty string, as it renders', () => {
    expect(processTwigParam('{{ missing }}', {})).toBe('');
  });

  // The author wrote JSON on purpose: the param is the value it encodes.
  it('hands on the value a JSON filter encodes', () => {
    expect(processTwigParam('{{ saved|json_encode }}', { saved: { id: 7 } })).toEqual({ id: 7 });
    expect(processTwigParam('{{ name|to_json }}', { name: 'Ada' })).toBe('Ada');
  });

  it('reads text around the tokens as a JSON document only when it is one', () => {
    expect(processTwigParam('{ "id": "{{ id }}" }', { id: '0012' })).toEqual({ id: '0012' });
    expect(processTwigParam('[{{ a }}, {{ b }}]', { a: 1, b: 2 })).toEqual([1, 2]);
    expect(processTwigParam('{{ a }}{{ b }}', { a: '1', b: '2' })).toBe('12');
    expect(processTwigParam('{{ size }}px', { size: 4 })).toBe('4px');
  });

  it('escapes what lands inside a JSON string, so whatever a visitor typed keeps the document one', () => {
    const typed = { city: 'Say "hi"\nto C:\\ and me' };
    expect(processTwigParam('{"city":"{{ values.city }}","kg":{{ kg }}}', { values: typed, kg: 3 })).toEqual({
      city: typed.city,
      kg: 3
    });
    expect(processTwigParam('{ "note": "said \\"{{ word }}\\" twice" }', { word: 'a"b' })).toEqual({
      note: 'said "a"b" twice'
    });
    expect(
      processTwigParam('{% if bad %}{"ok": false, "message": "{{ bad }}"}{% else %}{"ok": true}{% endif %}', {
        bad: 'The "5pm" slot is gone'
      })
    ).toEqual({ ok: false, message: 'The "5pm" slot is gone' });
    expect(
      processTwigParam('[{% for n in names %}"{{ n }}"{% if not loop.last %},{% endif %}{% endfor %}]', {
        names: ['a"', 'b\\']
      })
    ).toEqual(['a"', 'b\\']);
  });

  it('prints a value outside the strings as the JSON value it is', () => {
    expect(
      processTwigParam('{"rows": {{ rows }}, "label": "{{ label }}"}', { rows: [{ a: '"' }], label: 'x' })
    ).toEqual({ rows: [{ a: '"' }], label: 'x' });
  });

  it('leaves prose with quotes as text', () => {
    expect(processTwigParam('She said "{{ word }}"', { word: 'a"b' })).toBe('She said "a"b"');
  });

  it('renders tags as the text they make', () => {
    expect(processTwigParam('{% if on %}yes{% endif %}', { on: true })).toBe('yes');
  });

  it('leaves text with no template alone', () => {
    expect(processTwigParam('1234', {})).toBe('1234');
  });
});

/** The one resolver both sides use: what the server used to skip was any template `hasValidToken` does not call a token. */
describe('resolveStepParam', () => {
  const scope = { run: { id: 'r1', done: true }, next: '{{ run.id }}' };

  it('runs a template that is not a plain name — an object, a condition', () => {
    expect(resolveStepParam('{{ { "id": run.id, "done": run.done }|json_encode }}', scope)).toEqual({
      id: 'r1',
      done: true
    });
    expect(resolveStepParam("{{ run.done ? 'yes' : 'no' }}", scope)).toBe('yes');
  });

  /**
   * What a param resolves to is data, read once: a visitor's review that read `{{ clients.value|json_encode }}`, handed
   * from one step to the next, was evaluated again against the run and came back with the clients another step had read.
   */
  it('reads what the scope holds as data, never as a template — a visitor’s token included', () => {
    expect(resolveStepParam('{{ next }}', scope)).toBe('{{ run.id }}');
    const typed = { review: 'Great! {{ clients|json_encode }}', clients: [{ email: 'ana@example.com' }] };
    expect(resolveStepParam('{{ review }}', typed)).toBe('Great! {{ clients|json_encode }}');
    expect(resolveStepParam('{"text": "{{ review }}"}', typed)).toEqual({ text: 'Great! {{ clients|json_encode }}' });
  });

  it('does not evaluate braces inside what it resolved when they are not a token', () => {
    expect(resolveStepParam('{{ typed }}', { typed: 'see {% if x %}this{% endif %}' })).toBe(
      'see {% if x %}this{% endif %}'
    );
  });
});
