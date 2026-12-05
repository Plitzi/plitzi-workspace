import { describe, expect, it } from 'vitest';

import { jsonShown } from './jsonShown';

describe('a JSON param as the editor shows it', () => {
  it('is indented when it is JSON', () => {
    expect(jsonShown('{"name":{"type":"text","label":"Name"}}')).toBe(
      '{\n  "name": {\n    "type": "text",\n    "label": "Name"\n  }\n}'
    );
  });

  it('is left as it is when it is not — a template, or JSON half typed', () => {
    expect(jsonShown('{{ form.value|json_encode }}')).toBe('{{ form.value|json_encode }}');
    expect(jsonShown('{"name": ')).toBe('{"name": ');
  });
});
