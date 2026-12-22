import { TIME_NOW, templatePaths } from '../helpers/twigWrapper';

import type { BindingTransformer } from '../types';

/** Whether a transformer tells a date by how long ago it was: `dateConverter` with its `asAge` box ticked, as text too. */
export const tellsAge = (action: unknown, params: unknown): boolean =>
  action === 'dateConverter' &&
  typeof params === 'object' &&
  params !== null &&
  'asAge' in params &&
  (params.asAge === true || params.asAge === 'true');

/**
 * The paths a transformer reads besides the value it is handed: what its template names, and the page's clock for an
 * age. In a template `source` is the bound value itself, not a source, and is left out.
 */
export const transformerPaths = ({ action, params }: Pick<BindingTransformer, 'action' | 'params'>): string[] => {
  if (tellsAge(action, params)) {
    return [TIME_NOW];
  }

  return action === 'twigTemplate' && typeof params.template === 'string' && params.template
    ? templatePaths(params.template).filter(path => path !== 'source' && !path.startsWith('source.'))
    : [];
};
