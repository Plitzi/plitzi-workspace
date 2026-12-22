import { dayOf, standingOf } from '../ServerStorage/helpers';

import type { SpaceStorage } from '@plitzi/sdk-shared';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

/** A count said as a state line: none yet, or how many and the rest's word. */
export const stateOf = (count: number, none: string, some: string): { label: string; tone: StatusTone } =>
  count === 0 ? { label: none, tone: 'neutral' } : { label: some, tone: 'success' };

export const plural = (count: number, one: string, many: string): string =>
  `${String(count)} ${count === 1 ? one : many}`;

const stateSaid = (label: string, tone: StatusTone): { label: string; tone: StatusTone } => ({ label, tone });

/** The Storage card's state: out of reach or going, full or nearly, else that there is room. */
export const storageState = (storage: SpaceStorage): { label: string; tone: StatusTone } => {
  switch (standingOf(storage)) {
    case 'closed':
      return stateSaid('Out of reach until a plan is taken again', 'danger');
    case 'ending':
      return stateSaid(`The plan ended: out of reach on ${dayOf(storage.closesAt ?? 0)}`, 'caution');
    case 'none':
      return stateSaid('Not in this plan', 'neutral');
    case 'full':
      return stateSaid('Full: saves are refused', 'danger');
    case 'nearly':
      return stateSaid('Nearly full', 'caution');
    default:
      return stateSaid(
        storage.used === 0 ? 'Nothing kept yet' : 'There is room',
        storage.used === 0 ? 'neutral' : 'success'
      );
  }
};
