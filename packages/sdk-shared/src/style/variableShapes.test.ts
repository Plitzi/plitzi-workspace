import { describe, expect, it } from 'vitest';

import {
  meantStyleVariableName,
  STYLE_VARIABLE_NAME,
  styleVariableProblems,
  styleVariableValueProblem
} from './variableShapes';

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

  // `--2xl` is a custom property: a scale's own step was refused, and told to be written as the name it already had.
  it('takes a name a digit leads', () => {
    expect(styleVariableProblems({ spacing: { '2xl': '48px', '50': '4px' } })).toEqual([]);
  });

  it('suggests a name that is taken, never the refused one', () => {
    const refused = ['--gap', 'brand color', '-gap', 'tamaño', 'a.b', '--2xl', ' ink ', '--', '¿?', ''];
    for (const name of refused) {
      const [problem] = styleVariableProblems({ spacing: { [name]: '8px' } });
      const suggested = /— "([^"]*)"\.$/.exec(problem.message)?.[1] ?? '';

      expect(suggested).toMatch(STYLE_VARIABLE_NAME);
      expect(suggested).not.toBe(name);
    }

    expect(refused.map(meantStyleVariableName)).toEqual([
      'gap',
      'brand-color',
      'gap',
      'tamano',
      'a-b',
      '2xl',
      'ink',
      undefined,
      undefined,
      undefined
    ]);
  });

  it('says why one value is no CSS value', () => {
    expect(styleVariableValueProblem('8px')).toBeUndefined();
    expect(styleVariableValueProblem(8)).toBe('is 8, not text');
    expect(styleVariableValueProblem({ default: '8px', dark: 8 })).toBe('has dark 8, not text');
  });
});
