import type { StatusTone } from '@pmodules/App/components/StatusBadge';

/** A count said as a state line: none yet, or how many and the rest's word. */
export const stateOf = (count: number, none: string, some: string): { label: string; tone: StatusTone } =>
  count === 0 ? { label: none, tone: 'neutral' } : { label: some, tone: 'success' };

export const plural = (count: number, one: string, many: string): string =>
  `${String(count)} ${count === 1 ? one : many}`;
