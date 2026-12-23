import { describe, expect, it } from 'vitest';

import { formWithoutSubmit } from './formWithoutSubmit';

import type { Element } from '@plitzi/sdk-shared';

const element = (
  id: string,
  type: string,
  parentId?: string,
  items: string[] = [],
  attributes: Element['attributes'] = {}
): Element => ({
  id,
  attributes,
  definition: { type, label: id, rootId: 'page', parentId, items, styleSelectors: { base: '' } }
});

describe('formWithoutSubmit', () => {
  const flat = {
    page: element('page', 'page', undefined, ['contact']),
    contact: element('contact', 'form', 'page', ['row']),
    row: element('row', 'container', 'contact', ['cancel']),
    cancel: element('cancel', 'button', 'row', [], { subType: 'button' })
  };

  it('finds the form an element is dropped in, however deep, while nothing sends it', () => {
    expect(formWithoutSubmit(flat, 'contact')).toBe(true);
    expect(formWithoutSubmit(flat, 'row')).toBe(true);
    expect(formWithoutSubmit(flat, 'page')).toBe(false);
  });

  it('leaves a form that has its button', () => {
    const sent = { ...flat, cancel: element('cancel', 'button', 'row', [], { subType: 'submit' }) };

    expect(formWithoutSubmit(sent, 'row')).toBe(false);
  });
});
