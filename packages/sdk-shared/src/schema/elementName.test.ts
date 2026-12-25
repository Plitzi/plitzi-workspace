import { describe, expect, it } from 'vitest';

import { elementNameIn } from './elementName';

import type { Element } from '../types/SchemaTypes';

const element = (
  type: string,
  attributes: Record<string, unknown> = {},
  { label = type, items }: { label?: string; items?: string[] } = {}
): Pick<Element, 'attributes' | 'definition'> => ({
  attributes,
  definition: { rootId: 'page', label, type, styleSelectors: { base: '' }, ...(items ? { items } : {}) }
});

describe('what a person calls an element', () => {
  it('is the label its author gave it, never the one the builder gave by itself', () => {
    const flat = {
      named: element('button', { content: 'Go' }, { label: 'Checkout button' }),
      bare: element('formControl', { label: 'Email' }, { label: 'Form control' })
    };
    expect(elementNameIn(flat, 'named')).toBe('Checkout button');
    expect(elementNameIn(flat, 'bare')).toBe('Email');
  });

  it('is the words it shows, its own or those of what is inside it', () => {
    const flat = {
      own: element('button', { content: 'Add to <b>basket</b>' }),
      outer: element('container', {}, { items: ['icon', 'inner'] }),
      icon: element('icon'),
      inner: element('text', { content: '  See   the menu ' })
    };
    expect(elementNameIn(flat, 'own')).toBe('Add to basket');
    expect(elementNameIn(flat, 'outer')).toBe('See the menu');
  });

  it('is its id when nothing it shows is known beforehand, and a long text is cut', () => {
    const flat = {
      bound: element('text', { content: '{{ item.name }}' }),
      long: element('paragraph', { content: 'A bakery on the corner that has baked the same loaf since 1931' }),
      loop: element('container', {}, { items: ['loop'] })
    };
    expect(elementNameIn(flat, 'bound')).toBe('bound');
    expect(elementNameIn(flat, 'gone')).toBe('gone');
    expect(elementNameIn(flat, 'loop')).toBe('loop');
    expect(elementNameIn(flat, 'long')).toMatch(/^A bakery on the corner.*…$/);
    expect(elementNameIn(flat, 'long').length).toBeLessThanOrEqual(40);
  });
});
