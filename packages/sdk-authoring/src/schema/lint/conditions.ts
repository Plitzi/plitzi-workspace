import { CONDITION_OPERATORS } from '@plitzi/sdk-shared/conditions';

import { didYouMean } from '../suggest';

import type { LintContext } from './context';
import type { ElementInteraction } from '@plitzi/sdk-shared';

/** Every rule of a condition, in its nested groups as much as at its top level. */
export const conditionRules = (group: unknown): { field: string; operator: unknown; value: unknown }[] => {
  if (typeof group !== 'object' || group === null) {
    return [];
  }

  const rule =
    'field' in group && typeof group.field === 'string'
      ? [
          {
            field: group.field,
            operator: 'operator' in group ? group.operator : undefined,
            value: 'value' in group ? group.value : undefined
          }
        ]
      : [];
  const rules = 'rules' in group && Array.isArray(group.rules) ? group.rules.flatMap(conditionRules) : [];

  return [...rule, ...rules];
};

/** What an operator is written as by someone who writes it in words: the one Plitzi has for it. */
const SAID_AS: Readonly<Record<string, string>> = {
  equal: '=',
  equals: '=',
  eq: '=',
  is: '=',
  '==': '=',
  '===': '=',
  notEqual: '!=',
  notEquals: '!=',
  ne: '!=',
  '!==': '!=',
  gt: '>',
  lt: '<',
  gte: '>=',
  lte: '<=',
  isEmpty: 'empty',
  isNotEmpty: 'notEmpty'
};

const isOperator = (value: unknown): boolean => CONDITION_OPERATORS.some(operator => operator === value);

/**
 * A `when` rule whose operator is none of Plitzi's — `equal` for `=`: the rule holds for nothing, and the step it guards
 * never runs, with nothing said. Named with the one meant, and every one there is.
 */
export const refuseUnknownOperator = (
  ctx: LintContext,
  node: ElementInteraction,
  where: string,
  hostId: string
): void => {
  for (const { field, operator } of conditionRules(node.when)) {
    if (operator === undefined || isOperator(operator)) {
      continue;
    }

    const said = typeof operator === 'string' ? operator : JSON.stringify(operator);
    const meant = Object.hasOwn(SAID_AS, said) ? ` — write '${SAID_AS[said]}'` : didYouMean(said, CONDITION_OPERATORS);
    ctx.error(
      'condition-operator-unknown',
      `${where}: step "${node.id}" asks whether \`${field}\` ${said} …, and "${said}" is no operator${meant}. A rule compares with ${CONDITION_OPERATORS.filter(
        Boolean
      )
        .map(name => `'${name}'`)
        .join(', ')}.`,
      hostId
    );
  }
};
