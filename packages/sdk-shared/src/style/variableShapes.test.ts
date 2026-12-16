import { describe, expect, it } from 'vitest';

import { styleVariableProblems, styleVariableValueProblem } from './variableShapes';

/** Style variables kept in a shape the page never reads: declared, then silently not there. */
describe('styleVariableProblems', () => {
  it('finds a category that is none, a name no var() reads, and a value that is no CSS value', () => {
    const problems = styleVariableProblems({
      colors: { ink: { default: '#000' } },
      spacing: { '--gap': '8px', gap: 8, pad: '' },
      shadow: { lift: { default: '0 1px 2px #ccc', darkMode: '0 1px 2px #000' }, none: {} }
    });

    expect(problems.map(({ code, category, name }) => [code, category, name])).toEqual([
      ['style-variable-category', 'colors', undefined],
      ['style-variable-name', 'spacing', '--gap'],
      ['style-variable-value', 'spacing', 'gap'],
      ['style-variable-value', 'spacing', 'pad'],
      ['style-variable-value', 'shadow', 'lift'],
      ['style-variable-value', 'shadow', 'none']
    ]);
  });

  it('takes text, text per scheme, and a colour written bare (its default)', () => {
    expect(
      styleVariableProblems({
        color: { ink: '#000000', paper: { default: '#ffffff', dark: '#000000' } },
        shadow: { lift: { default: '0 1px 2px #ccc', dark: '0 1px 2px #000' } },
        custom: { display: 'block' }
      })
    ).toEqual([]);
  });

  it('says why one value is no CSS value', () => {
    expect(styleVariableValueProblem('8px')).toBeUndefined();
    expect(styleVariableValueProblem(8)).toBe('is 8, not text');
    expect(styleVariableValueProblem({ default: '8px', dark: 8 })).toBe('has dark 8, not text');
  });
});
