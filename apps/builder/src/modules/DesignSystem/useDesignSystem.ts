import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import type { TSpaceDesignSystem } from '@plitzi/sdk-shared/network';

const stateOf = (response: { SpaceDesignSystem: TSpaceDesignSystem } | undefined) => response?.SpaceDesignSystem;

/**
 * The space's design system as every panel that edits it reads it — one read, shared: locked or not, enforced by its
 * plans, whether the reader may change it, and who may.
 */
const useDesignSystem = (): {
  state: TSpaceDesignSystem | undefined;
  held: boolean;
  refresh: () => Promise<unknown>;
} => {
  const { data, mutate } = useGraphQL('SpaceDesignSystem', stateOf, undefined, { revalidateOnMount: true });
  // Held back only where the lock is on, its plans enforce it, and the reader may not change it.
  const held = data !== undefined && data.locked && data.gate.included && !data.mayChange;

  return { state: data, held, refresh: mutate };
};

export default useDesignSystem;
