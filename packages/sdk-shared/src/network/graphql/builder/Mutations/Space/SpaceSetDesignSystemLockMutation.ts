export type TSpaceSetDesignSystemLockMutation = boolean;

/** The design system locked or opened, by who manages the space: locking takes the plan. */
const SpaceSetDesignSystemLockMutation = /* GraphQL */ `
  mutation SpaceSetDesignSystemLockMutation($locked: Boolean!) {
    SpaceSetDesignSystemLock(locked: $locked)
  }
`;

export default SpaceSetDesignSystemLockMutation;
