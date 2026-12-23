import { describe, it, expect } from 'vitest';

import parseStyleSelectors from '../helpers/parseStyleSelectors';

import type { Element } from '@plitzi/sdk-shared';

describe('parseStyleSelectors', () => {
  const definitionBase: Element['definition'] = {
    label: 'Button',
    type: 'button',
    rootId: 'root',
    parentId: 'parent',
    styleSelectors: { base: 'main-layout--left icon', header: 'header-item' },
    initialState: {
      styleVariant: {
        button: { base: 'primary' },
        'main-layout--left': { base: 'collapsed' },
        icon: { base: ['sm', 'rounded'] },
        'header-item': { header: 'highlight' }
      }
    }
  };

  // The shortcut for an element without variants writes what the full parse writes: the part's class, then its own.
  it('writes each selector after its part’s class when there are no variants, as the full parse does', () => {
    const plain = { ...definitionBase, initialState: undefined };
    const emptyVariants = { ...definitionBase, initialState: { styleVariant: {} } };
    const expected = { base: 'plitzi__button main-layout--left icon', header: 'plitzi__button-header header-item' };

    expect(parseStyleSelectors(plain)).toEqual(expected);
    expect(parseStyleSelectors(emptyVariants)).toEqual(expected);
    expect(parseStyleSelectors({ ...plain, styleSelectors: { base: '' } })).toEqual({ base: 'plitzi__button' });
  });

  it('applies single variant to sub-selector', () => {
    const result = parseStyleSelectors(definitionBase);
    expect(result.base).toContain('button button--primary');
    expect(result.base).toContain('main-layout--left main-layout--left--collapsed');
  });

  it('applies multiple variants to sub-selector', () => {
    const result = parseStyleSelectors(definitionBase);
    expect(result.base).toContain('icon icon--sm icon--rounded');
  });

  it('applies variant for non-base slot', () => {
    const result = parseStyleSelectors(definitionBase);
    expect(result.header).toContain('header-item header-item--highlight');
  });

  it('does not add variant if none defined', () => {
    const def: Element['definition'] = {
      label: 'Button',
      type: 'button',
      rootId: 'root',
      parentId: 'parent',
      styleSelectors: { base: 'footer' },
      initialState: {}
    };
    const result = parseStyleSelectors(def);
    expect(result.base).toBe('plitzi__button footer');
  });

  it('works when selector is already the element type', () => {
    const def = {
      label: 'Button',
      type: 'button',
      rootId: 'root',
      parentId: 'parent',
      styleSelectors: { base: 'button' },
      initialState: {
        styleVariant: { button: { base: 'primary' } }
      }
    };
    expect(parseStyleSelectors(def).base.split(' ').sort()).toEqual(['button', 'button--primary', 'plitzi__button']);
  });

  // The class was replaced by its variant, and the button lost every rule of it: only its name was wrong.
  it('keeps a class called as the element’s type beside its variant, on any part', () => {
    const def: Element['definition'] = {
      ...definitionBase,
      styleSelectors: { base: 'button', header: 'button' },
      initialState: { styleVariant: { button: { base: 'solid', header: 'big' } } }
    };
    const { base, header } = parseStyleSelectors(def);

    expect(base.split(' ')).toEqual(['plitzi__button', 'button--solid', 'button']);
    expect(header.split(' ')).toEqual(['plitzi__button-header', 'button-header--big', 'button', 'button--big']);
  });

  it('handles selectors with no variants gracefully', () => {
    const def = {
      label: 'Button',
      type: 'button',
      rootId: 'root',
      parentId: 'parent',
      styleSelectors: { base: 'btn icon' },
      initialState: { styleVariant: { btn: { base: 'primary' } } }
    };
    const result = parseStyleSelectors(def);
    expect(result.base).toContain('btn btn--primary');
    expect(result.base).toContain('icon');
  });

  it('handles multiple slots per selector', () => {
    const def = {
      label: 'Button',
      type: 'button',
      rootId: 'root',
      parentId: 'parent',
      styleSelectors: { base: 'btn' },
      initialState: {
        styleVariant: { btn: { base: 'primary', header: 'secondary' } }
      }
    };
    const result = parseStyleSelectors(def);
    expect(result.base).toContain('btn btn--primary');
    // header variant should not apply to base slot
    expect(result.base).not.toContain('btn--secondary');
  });

  describe('edge cases', () => {
    it('handles empty styleSelectors gracefully', () => {
      const def: Element['definition'] = {
        label: 'Empty',
        type: 'empty',
        rootId: 'root',
        parentId: 'parent',
        styleSelectors: { base: '' },
        initialState: { styleVariant: {} }
      };
      const result = parseStyleSelectors(def);
      expect(result.base).toBe('plitzi__empty');
    });

    it('handles undefined styleVariant', () => {
      const def: Element['definition'] = {
        label: 'NoVariant',
        type: 'novar',
        rootId: 'root',
        parentId: 'parent',
        styleSelectors: { base: 'btn icon' }
      };
      const result = parseStyleSelectors(def);
      expect(result.base).toContain('btn');
      expect(result.base).toContain('icon');
    });

    it('handles duplicate selectors in styleSelectors', () => {
      const def: Element['definition'] = {
        label: 'Duplicate',
        type: 'dup',
        rootId: 'root',
        parentId: 'parent',
        styleSelectors: { base: 'btn btn btn' },
        initialState: { styleVariant: { btn: { base: ['primary', 'secondary'] } } }
      };
      const result = parseStyleSelectors(def);
      expect(result.base).toContain('btn btn--primary btn--secondary');
    });

    it('handles multiple slots with same variant name', () => {
      const def: Element['definition'] = {
        label: 'MultipleSlots',
        type: 'multi',
        rootId: 'root',
        parentId: 'parent',
        styleSelectors: { base: 'btn', header: 'btn' },
        initialState: {
          styleVariant: {
            btn: { base: 'primary', header: 'secondary' }
          }
        }
      };
      const result = parseStyleSelectors(def);
      expect(result.base).toContain('btn btn--primary');
      expect(result.header).toContain('btn btn--secondary');
    });

    it('handles multiple spaces in styleSelectors', () => {
      const def: Element['definition'] = {
        label: 'Spaces',
        type: 'spaced',
        rootId: 'root',
        parentId: 'parent',
        styleSelectors: { base: 'btn  icon   footer' },
        initialState: {
          styleVariant: {
            btn: { base: 'primary' },
            icon: { base: 'sm' }
          }
        }
      };
      const result = parseStyleSelectors(def);
      expect(result.base).toContain('btn btn--primary');
      expect(result.base).toContain('icon icon--sm');
      expect(result.base).toContain('footer');
    });

    it('handles selectors that match the element type with no variant', () => {
      const def: Element['definition'] = {
        label: 'MatchType',
        type: 'match',
        rootId: 'root',
        parentId: 'parent',
        styleSelectors: { base: 'match other' },
        initialState: { styleVariant: {} }
      };
      const result = parseStyleSelectors(def);
      expect(result.base).toContain('match');
      expect(result.base).toContain('other');
    });

    it('handles selector with variant undefined for that slot', () => {
      const def: Element['definition'] = {
        label: 'UndefinedSlot',
        type: 'undef',
        rootId: 'root',
        parentId: 'parent',
        styleSelectors: { base: 'btn' },
        initialState: {
          styleVariant: { btn: { header: 'secondary' } } // slot 'base' undefined
        }
      };
      const result = parseStyleSelectors(def);
      expect(result.base).toBe('plitzi__undef btn');
    });

    it('handles when other selectors contains the name of the element type', () => {
      const def: Element['definition'] = {
        label: 'Login Button',
        type: 'button',
        initialState: {
          styleVariant: {
            button: {
              base: 'primary'
            }
          }
        },
        styleSelectors: {
          base: 'form-button btn-primary'
        },
        bindings: {},
        interactions: {},
        parentId: '6459d573b6dbe8c90cf84469',
        rootId: '64599fe5e07288d4094abbed',
        items: []
      };

      const result = parseStyleSelectors(def);
      expect(result.base).toBe('plitzi__button button--primary form-button btn-primary');
    });

    it('handles when nested styleSelectors', () => {
      const def: Element['definition'] = {
        label: 'Form Control',
        type: 'formControl',
        initialState: {
          styleVariant: {
            formControl: {
              input: 'text-black'
            }
          }
        },
        styleSelectors: {
          base: '',
          label: '',
          input: '',
          error: ''
        },
        parentId: '6459d573b6dbe8c90cf84469',
        rootId: '64599fe5e07288d4094abbed'
      };

      const result = parseStyleSelectors(def);
      expect(result.base).toBe('plitzi__formControl');
      expect(result.label).toBe('plitzi__formControl-label');
      expect(result.error).toBe('plitzi__formControl-error');
      expect(result.input).toBe('plitzi__formControl-input formControl-input--text-black');
    });
  });
});
