import { z } from 'zod';

import { meantStyleVariableName, STYLE_VARIABLE_NAME, styleVariableValueProblem } from '@plitzi/sdk-shared/style';

import { empty, fail } from '../../../../helpers';
import { styleCategory, themeValue } from '../shared';
import { styleVarsUri, styleVarUri } from '../write';

import type { Space } from '../../../../helpers';
import type { OpResult } from '../../../../helpers';
import type { Env } from '../../../../types';

export const upsertStyleVariableOp = z
  .object({
    type: z.literal('upsertStyleVariable'),
    category: styleCategory,
    name: z.string().describe('Token name without the -- prefix; referenced in CSS as var(--name)'),
    value: themeValue.describe('color: always { default, light?, dark? }; others: a string')
  })
  .describe('Create or update a design token, read in CSS as var(--name).');

export type UpsertStyleVariable = z.infer<typeof upsertStyleVariableOp>;

export const upsertStyleVariable = (space: Space, env: Env, op: UpsertStyleVariable): OpResult => {
  if (!STYLE_VARIABLE_NAME.test(op.name)) {
    return fail(
      'bad-value',
      'name',
      `"${op.name}" is no custom property's name, so var(--…) would never read it.`,
      `Write it as "${meantStyleVariableName(op.name) ?? 'brand-ink'}": letters, digits, - and _, without the --.`
    );
  }

  // Checked where it is written, not only by the tool's input schema: a batch can reach here by other paths.
  const why = styleVariableValueProblem(op.value);
  if (why) {
    return fail(
      'bad-value',
      'value',
      `The ${op.category} variable "${op.name}" ${why}: it is no CSS value.`,
      'Write a CSS value as text — "8px", never 8 — or { default, light?, dark? }, each side text.'
    );
  }

  // A colour is kept as its schemes, as the builder writes it and reads it: a bare one showed no swatch in Variables,
  // and its form opened empty.
  if (op.category === 'color' && typeof op.value !== 'object') {
    return fail(
      'bad-value',
      `value`,
      `The colour "${op.name}" is written as a bare value: a colour is an object of its schemes.`,
      `Write value: { default: "${op.value}" } — with light and dark for each scheme: { default, light, dark }.`
    );
  }

  const group = (space.style.variables[op.category] ??= {});
  group[op.name] = op.value;

  return { ...empty(), updated: 1, staleResources: [styleVarUri(env, op.category), styleVarsUri(env)] };
};
