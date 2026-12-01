import Notice from '@pmodules/App/components/Notice';

import type { SpaceRuntimeSizeOption, SpaceRuntimeTooSmall } from '@plitzi/sdk-shared';

export type RuntimeTooSmallProps = {
  tooSmall: SpaceRuntimeTooSmall;
  /** Every size there is: the one that runs them all is named by its label. */
  sizes: SpaceRuntimeSizeOption[];
};

/**
 * The functions a runtime can never run at its size, said where its size is chosen. Each invocation is admitted against
 * what the runtime has beside what it holds at rest, so one that needs more fails every time — a visitor's request, a
 * flow's step — however long it waits; nothing else in the builder would show it.
 */
const RuntimeTooSmall = ({ tooSmall, sizes }: RuntimeTooSmallProps) => {
  const { functions, roomMb, size } = tooSmall;
  const fits = sizes.find(option => option.name === size);
  const which = functions.map(({ name, needsMb }) => `${name} (${String(needsMb)} MB)`).join(', ');

  return (
    <Notice tone="danger">
      {which} can never run at this size: it leaves {roomMb} MB for functions beside what the runtime holds, and every
      call to them fails. {fits && `Choose ${fits.label} or larger above.`}
      {!fits && 'No size runs them all: ask for smaller functions in their limits.'}
    </Notice>
  );
};

export default RuntimeTooSmall;
