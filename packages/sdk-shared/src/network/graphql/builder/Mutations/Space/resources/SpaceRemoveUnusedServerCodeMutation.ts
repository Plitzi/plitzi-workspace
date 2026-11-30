export type TSpaceRemoveUnusedServerCodeMutation = { removed: number; bytes: number };

/** The space's server code no version uses any more — not the draft, no snapshot, plugin or kept deploy — removed. */
const SpaceRemoveUnusedServerCodeMutation = /* GraphQL */ `
  mutation SpaceRemoveUnusedServerCodeMutation {
    SpaceRemoveUnusedServerCode {
      removed
      bytes
    }
  }
`;

export default SpaceRemoveUnusedServerCodeMutation;
