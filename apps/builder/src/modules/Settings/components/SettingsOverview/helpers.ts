import type { StatusTone } from '@pmodules/App/components/StatusBadge';

export const plural = (count: number, one: string, many: string): string =>
  `${String(count)} ${count === 1 ? one : many}`;

/** A part's state line: its words, in its tone. */
export const state = (label: string, tone: StatusTone): { label: string; tone: StatusTone } => ({ label, tone });
