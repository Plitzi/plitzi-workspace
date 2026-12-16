import { z } from 'zod';

import { isSchemaVariableType, SCHEMA_VARIABLE_TYPES, schemaVariableValueKind } from '@plitzi/sdk-shared';

import { empty, fail } from '../../../../helpers';
import { scalar } from '../shared';
import { schemaVarsUri } from '../write';

import type { Space } from '../../../../helpers';
import type { OpResult } from '../../../../helpers';
import type { Env } from '../../../../types';
import type { SchemaVariable } from '@plitzi/sdk-shared';

export const upsertVariableOp = z
  .object({
    type: z.literal('upsertVariable'),
    name: z.string().describe('Variable name; referenced in content as {{name}}'),
    variableType: z.string().describe('Runtime type (text|number|switch…); NOT the `type` discriminator'),
    value: scalar,
    category: z.string().optional(),
    subValues: z.array(z.object({ when: z.unknown(), value: scalar })).optional()
  })
  .describe('Create or update a space-level schema variable (a {{name}} value shared across the space).');

export type UpsertVariable = z.infer<typeof upsertVariableOp>;

export const upsertVariable = (space: Space, env: Env, op: UpsertVariable): OpResult => {
  // A type nothing reads, or a value it does not hold: the builder opens it empty, a page reads "5" where it adds.
  if (!isSchemaVariableType(op.variableType)) {
    return fail(
      'bad-value',
      'variableType',
      `"${op.variableType}" is no variable type.`,
      `Use one of ${SCHEMA_VARIABLE_TYPES.join(', ')}.`,
      [...SCHEMA_VARIABLE_TYPES]
    );
  }

  const kind = schemaVariableValueKind(op.variableType);
  const wrong = [op.value, ...(op.subValues ?? []).map(each => each.value)].find(value => typeof value !== kind);
  if (wrong !== undefined) {
    return fail(
      'bad-value',
      'value',
      `A ${op.variableType} variable holds a ${kind}, and "${op.name}" was given ${JSON.stringify(wrong)}.`,
      `Write its value${op.subValues?.length ? ' and each sub-value' : ''} as a ${kind}${kind === 'number' ? ' (5, not "5")' : kind === 'boolean' ? ' (true, not "true")' : ' ("5", not 5)'}.`
    );
  }

  // The stored SchemaVariable is a discriminated union keyed by runtime `type`; the agent supplies it dynamically.
  // The op's fields are checked by its schema; a variable's type narrows its value by `type`, which a literal built
  // from the op's parts cannot tell the compiler.
  const variable = {
    name: op.name,
    category: op.category ?? 'general',
    type: op.variableType,
    value: op.value,
    subValues: op.subValues ?? []
  } as unknown as SchemaVariable;
  const idx = space.schema.variables.findIndex(v => v.name === op.name);
  if (idx >= 0) {
    space.schema.variables[idx] = variable;

    return { ...empty(), updated: 1, staleResources: [schemaVarsUri(env)] };
  }

  space.schema.variables.push(variable);

  return { ...empty(), created: 1, staleResources: [schemaVarsUri(env)] };
};
