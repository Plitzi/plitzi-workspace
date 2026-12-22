import clsx from 'clsx';

import type { PartStanding } from '../../skillParts';

export type PartMarkProps = { standing: PartStanding };

/** Whether a part of a skill is written, still has something in brackets, or is empty. */
const PartMark = ({ standing }: PartMarkProps) => (
  <i
    className={clsx('text-xs', {
      'fa-solid fa-circle-check text-green-600 dark:text-green-400': standing === 'written',
      'fa-solid fa-circle-half-stroke text-amber-600 dark:text-amber-400': standing === 'unfinished',
      'fa-regular fa-circle': standing === 'empty'
    })}
    aria-hidden
  />
);

export default PartMark;
