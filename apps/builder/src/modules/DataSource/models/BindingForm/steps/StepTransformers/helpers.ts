import { transformerFits } from '@plitzi/sdk-shared/dataSource';
import { utilityOptions } from '@plitzi/sdk-shared/dataSource/utility';

/**
 * The transformers a binding may run where it lands (`transformerFits`): a class from `styleSelector` only on a slot's
 * class in its state, the variants from `styleVariant` only on its variants. The one a row already runs stays listed, so a binding written elsewhere (an agent's, a project's)
 * still shows what it holds and can be changed.
 */
export const transformerOptionsFor = (
  category: string,
  to: string,
  current: string
): { label: string; value: string }[] =>
  utilityOptions.filter(option => option.value === current || transformerFits(option.value, category, to));
