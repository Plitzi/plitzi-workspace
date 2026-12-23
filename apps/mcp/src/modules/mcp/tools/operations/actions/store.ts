import { empty } from '../../../helpers';

import type { OpResult } from '../../../helpers';
import type { ActionDocumentReport } from '@plitzi/sdk-shared/actions';

/**
 * A step's params as they are stored. A trigger keeps its fields as JSON text — what the builder's editor writes — and
 * an agent writes them as the object they are: stored so, the runner read no contract and dropped every value sent.
 */
export const storedParams = (type: 'trigger' | 'task', params: Record<string, unknown>): Record<string, unknown> =>
  type === 'trigger' && typeof params.input === 'object' && params.input !== null
    ? { ...params, input: JSON.stringify(params.input) }
    : params;

/** Each thing wrong with an action, as an error of its own: where it is, and the way out the validator names. */
export const refusedAction = (errors: ActionDocumentReport['errors'], operation: string): OpResult => ({
  ...empty(),
  errors: errors.map(({ path, message, hint }) => ({
    code: 'bad-value',
    path,
    message: `Invalid action: ${path} ${message}`,
    hint: hint ?? `plitzi_describe_operation { type: "${operation}" } shows the fields a step takes`,
    validValues: []
  }))
});
