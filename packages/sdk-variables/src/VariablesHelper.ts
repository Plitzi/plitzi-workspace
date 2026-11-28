import { styleVariablesToCss } from '@plitzi/sdk-shared/style';

import type { SchemaVariableValue, StyleVariables } from '@plitzi/sdk-shared';

export { styleVariablesToCss };

const hexColorRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;
// Three channels, and an alpha after them as a number from 0 to 1 or a percentage: `rgba(0, 0, 0, 0.5)` was quoted as
// text, and a quoted colour is no colour wherever the variable is used.
const rgbColorRegex = /^rgba?\(\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*(,\s*(0|1|0?\.\d+|\d{1,3}%)\s*)?\)$/;
const hslColorRegex = /^hsla?\(\s*\d{1,3}(deg|rad|turn)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(\s*,\s*(0|0?\.\d+|1))?\s*\)$/;

const cssColorNames = new Set([
  'black',
  'white',
  'red',
  'green',
  'blue',
  'yellow',
  'cyan',
  'magenta',
  'orange',
  'purple',
  'brown',
  'pink',
  'gray',
  'lime',
  'teal',
  'navy',
  'silver',
  'maroon',
  'olive',
  'aqua',
  'fuchsia'
]);

const isColor = (value: SchemaVariableValue): boolean => {
  if (!value || typeof value !== 'string') {
    return false;
  }

  const v = value.trim().toLowerCase();

  return hexColorRegex.test(v) || rgbColorRegex.test(v) || hslColorRegex.test(v) || cssColorNames.has(v);
};

export const schemaVariablesToCss = (variables?: Record<string, SchemaVariableValue>) => {
  if (!variables) {
    return '';
  }

  return Object.keys(variables)
    .filter(key => typeof variables[key] === 'string' || typeof variables[key] === 'number')
    .map(key => {
      const value = variables[key];
      if (isColor(value)) {
        return `--${key}:${value};`;
      }

      return `--${key}:"${value}";`;
    })
    .join('\n');
};

export const styleSelectorVariablesToCss = (
  variables: Partial<StyleVariables>,
  name: string,
  tabIndentSpace: number = 2,
  includeRoot: boolean = true
) => {
  return styleVariablesToCss(variables, name, tabIndentSpace, includeRoot);
};
