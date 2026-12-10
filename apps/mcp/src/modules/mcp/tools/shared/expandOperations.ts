import { operation } from '../operations';
import { expandRepeat } from '../operations/schema/elements/repeatElement';
import { expandCompact } from '../operations/style/compact';

import type { ValidationError } from '../../types';
import type { Operation } from '../operations';

/** The style ops that carry CSS per breakpoint — the ones a `compact` rule set can be written in. */
const CSS_OPS = new Set<Operation['type']>([
  'upsertDefinition',
  'upsertDefinitions',
  'patchDefinition',
  'upsertGlobalStyle',
  'patchGlobalStyle',
  'upsertIdStyle',
  'patchIdStyle'
]);

type Expanded = { op: Operation } | { errors: ValidationError[] };

/** A style op with its `compact` rule sets laid under tablet and mobile, read back through its own schema. */
const expandStyle = (op: Operation): Expanded => {
  const { type, ...fields } = op;
  const expanded =
    op.type === 'upsertDefinitions'
      ? {
          type,
          definitions: Object.fromEntries(
            Object.entries(op.definitions).map(([ref, body]) => [ref, expandCompact(body)])
          )
        }
      : { type, ...expandCompact(fields) };
  const parsed = operation.safeParse(expanded);

  return parsed.success
    ? { op: parsed.data }
    : {
        errors: parsed.error.issues.map(issue => ({
          code: 'bad-value' as const,
          path: issue.path.join('.'),
          message: `compact could not be laid under tablet and mobile: ${issue.message}`,
          hint: 'Write the rules under tablet and mobile instead.'
        }))
      };
};

const expandRepeated = (op: Extract<Operation, { type: 'repeatElement' }>): Expanded => {
  const expanded = expandRepeat(op);
  if (!expanded.element) {
    return { errors: expanded.errors };
  }

  return {
    op: {
      type: 'upsertElement',
      pageRef: op.pageRef,
      element: expanded.element,
      ...(op.parentRef === undefined ? {} : { parentRef: op.parentRef }),
      ...(op.position === undefined ? {} : { position: op.position })
    }
  };
};

/** Rewrites the sugar into the vocabulary the rest of the pipeline knows, BEFORE validation: `repeatElement`, which
 *  stands for the `upsertElement` its template + rows expand to, and a style op's `compact`, which stands for the same
 *  rules under `tablet` and `mobile`. Everything downstream (validator, dispatch, audit, versions) therefore stays
 *  unaware of them, and a row that renders a bad element is reported by the ordinary element checks.
 *
 *  One op in, one op out: the indices the agent sent are the indices every error path names, so `operations[3]`
 *  still means the fourth operation it wrote. */
export const expandOperations = (ops: Operation[]): { operations: Operation[]; errors: ValidationError[] } => {
  if (!ops.some(op => op.type === 'repeatElement' || CSS_OPS.has(op.type))) {
    return { operations: ops, errors: [] };
  }

  const operations: Operation[] = [];
  const errors: ValidationError[] = [];

  for (const [index, op] of ops.entries()) {
    const expanded = op.type === 'repeatElement' ? expandRepeated(op) : CSS_OPS.has(op.type) ? expandStyle(op) : { op };
    if ('errors' in expanded) {
      errors.push(...expanded.errors.map(error => ({ ...error, path: `operations[${String(index)}].${error.path}` })));
      continue;
    }

    operations.push(expanded.op);
  }

  return { operations, errors };
};
