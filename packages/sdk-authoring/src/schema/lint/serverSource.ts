import type { Element } from '@plitzi/sdk-shared';

/** What a provider names to be answered by the page server, if anything: a connector, an action or a query. */
export const serverSourceOf = ({ attributes }: Element): string | undefined =>
  ['connector', 'action', 'query'].find(key => typeof attributes[key] === 'string' && attributes[key] !== '');
