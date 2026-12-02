import { describe, expect, it } from 'vitest';

import { longerStyleShape, shorthandFolds } from './collapse';
import { css, toBlocks, toResponsive } from '../css';

import type { ShorthandFold } from './collapse';
import type { CssProps } from '../types';

/** The rule set with each fold made: its longhands gone, the shorthand where the first of them was. */
const folded = (rules: CssProps, folds: readonly ShorthandFold[]): CssProps => {
  const out: CssProps = {};
  for (const [key, value] of Object.entries(rules)) {
    const fold = folds.find(each => each.replaces.includes(key));
    if (!fold) {
      out[key] = value;
    } else if (fold.replaces[0] === key) {
      out[fold.shorthand] = fold.value;
    }
  }

  return out;
};

/** Every fold offered writes the document the longhands write — the one guarantee the fold rests on. */
const expectSameRules = (rules: CssProps): ShorthandFold[] => {
  const folds = shorthandFolds(rules);
  expect(Object.entries(css(folded(rules, folds)))).toEqual(Object.entries(css(rules)));

  return folds;
};

describe('shorthandFolds', () => {
  it('folds four sides into the shortest box value', () => {
    expect(
      expectSameRules({ paddingTop: '8px', paddingRight: '8px', paddingBottom: '8px', paddingLeft: '8px' })
    ).toEqual([
      { shorthand: 'padding', value: '8px', replaces: ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] }
    ]);
    expect(
      expectSameRules({ marginTop: '0px', marginRight: 'auto', marginBottom: '0px', marginLeft: 'auto' })[0].value
    ).toBe('0px auto');
    expect(
      expectSameRules({ paddingTop: '1px', paddingRight: '2px', paddingBottom: '3px', paddingLeft: '2px' })[0].value
    ).toBe('1px 2px 3px');
    expect(
      expectSameRules({ paddingTop: '1px', paddingRight: '2px', paddingBottom: '3px', paddingLeft: '4px' })[0].value
    ).toBe('1px 2px 3px 4px');
  });

  it('keeps the spelling the rule set wrote each key in', () => {
    expect(
      expectSameRules({
        'padding-top': '4px',
        'padding-right': '4px',
        'padding-bottom': '4px',
        'padding-left': '4px'
      })[0].replaces
    ).toEqual(['padding-top', 'padding-right', 'padding-bottom', 'padding-left']);
  });

  it('folds a side of a border, and a whole border when its four sides agree', () => {
    expect(
      expectSameRules({
        borderBottomWidth: '1px',
        borderBottomStyle: 'solid',
        borderBottomColor: 'var(--border)',
        display: 'flex'
      })
    ).toEqual([
      {
        shorthand: 'border-bottom',
        value: '1px solid var(--border)',
        replaces: ['borderBottomWidth', 'borderBottomStyle', 'borderBottomColor']
      }
    ]);

    const all = Object.fromEntries(
      ['Top', 'Right', 'Bottom', 'Left'].flatMap(side => [
        [`border${side}Width`, '2px'],
        [`border${side}Style`, 'dashed'],
        [`border${side}Color`, 'red']
      ])
    );
    expect(expectSameRules(all).map(fold => [fold.shorthand, fold.value])).toEqual([['border', '2px dashed red']]);
  });

  it('folds corners, a gap and an overflow', () => {
    expect(
      expectSameRules({
        borderTopLeftRadius: '8px',
        borderTopRightRadius: '8px',
        borderBottomRightRadius: '0px',
        borderBottomLeftRadius: '0px',
        rowGap: '12px',
        columnGap: '12px',
        overflowX: 'hidden',
        overflowY: 'auto'
      }).map(fold => [fold.shorthand, fold.value])
    ).toEqual([
      ['border-radius', '8px 8px 0px 0px'],
      ['gap', '12px'],
      ['overflow', 'hidden auto']
    ]);
  });

  it('offers nothing short of every longhand a shorthand writes', () => {
    expect(shorthandFolds({ paddingTop: '8px', paddingRight: '8px', paddingBottom: '8px' })).toEqual([]);
    expect(shorthandFolds({ borderBottomWidth: '1px', borderBottomStyle: 'solid' })).toEqual([]);
  });

  it('offers nothing when the expansion would not give the same longhands back', () => {
    // A width held in a variable reads as a colour to the border's expansion: folded, the page would lose its border.
    expect(shorthandFolds({ borderTopWidth: 'var(--w)', borderTopStyle: 'solid', borderTopColor: 'red' })).toEqual([]);
  });

  it('offers nothing beside a shorthand over the same longhands, nor for a value that is not a string', () => {
    expect(
      shorthandFolds({
        padding: '4px',
        paddingTop: '8px',
        paddingRight: '8px',
        paddingBottom: '8px',
        paddingLeft: '8px'
      })
    ).toEqual([]);
    expect(shorthandFolds({ paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 })).toEqual([]);
  });

  it('offers nothing for longhands written apart or in another order: the stylesheet keeps the order written', () => {
    expect(shorthandFolds({ columnGap: '24px', rowGap: '56px' })).toEqual([]);
    expect(
      shorthandFolds({
        paddingTop: '8px',
        paddingRight: '8px',
        display: 'flex',
        paddingBottom: '8px',
        paddingLeft: '8px'
      })
    ).toEqual([]);
    expect(
      shorthandFolds({ paddingLeft: '8px', paddingTop: '8px', paddingRight: '8px', paddingBottom: '8px' })
    ).toEqual([]);
  });

  it('writes the stylesheet the longhands write, declaration for declaration', () => {
    const rules = { display: 'grid', rowGap: '56px', columnGap: '24px', width: '100%' };
    const folds = shorthandFolds(rules);
    expect(folds.map(fold => fold.shorthand)).toEqual(['gap']);
    expect(Object.entries(css(folded(rules, folds)))).toEqual(Object.entries(css(rules)));
  });

  it('never folds a longhand twice', () => {
    const rules = Object.fromEntries(
      ['Top', 'Right', 'Bottom', 'Left'].flatMap(side => [
        [`border${side}Width`, '1px'],
        [`border${side}Style`, 'solid'],
        [`border${side}Color`, side === 'Top' ? 'red' : 'blue']
      ])
    );
    const folds = expectSameRules(rules);
    const replaced = folds.flatMap(fold => fold.replaces);
    expect(new Set(replaced).size).toBe(replaced.length);
    expect(folds.map(fold => fold.shorthand)).toEqual(['border-top', 'border-right', 'border-bottom', 'border-left']);
  });
});

describe('longerStyleShape', () => {
  const rules = { display: 'flex', paddingTop: '8px', fontWeight: 600 };

  it('finds a style that is `{ css }` alone, which writes the blocks the plain rules write', () => {
    expect(longerStyleShape({ css: rules })).toBe('css-only');
    expect(toBlocks({ css: rules })).toEqual(toBlocks(rules));
    expect(toBlocks({ css: { desktop: rules, mobile: { display: 'none' } } })).toEqual(
      toBlocks({ desktop: rules, mobile: { display: 'none' } })
    );
  });

  it('finds rules that are `{ desktop }` alone, which are the desktop rules', () => {
    expect(longerStyleShape({ desktop: rules })).toBe('desktop-only');
    expect(toBlocks({ desktop: rules })).toEqual(toBlocks(rules));
    expect(toResponsive({ desktop: rules })).toEqual(toResponsive(rules));
  });

  it('finds nothing in a shape that says more', () => {
    expect(longerStyleShape({ css: rules, states: { hover: { opacity: '0.5' } } })).toBeUndefined();
    expect(longerStyleShape({ desktop: rules, mobile: { display: 'none' } })).toBeUndefined();
    expect(longerStyleShape({ desktop: { fontSize: { desktop: '20px' } } })).toBeUndefined();
    expect(longerStyleShape({ display: 'flex' })).toBeUndefined();
    expect(longerStyleShape({ css: 'flex' })).toBeUndefined();
  });
});
