import type { BranchSummary } from '../../../../../branches/types';

export type TSpaceBranchCreateMutation = BranchSummary;

/** A branch made from the draft as it is now. */
const SpaceBranchCreateMutation = /* GraphQL */ `
  mutation SpaceBranchCreateMutation($name: String!) {
    SpaceBranchCreate(name: $name) {
      name
      environment
      createdBy {
        userId
        name
      }
      createdAt
      seq
      merged {
        at
        by
      }
      merges {
        at
        by
        seq
      }
      changes {
        seq
        at
        by {
          userId
          name
        }
        summary
      }
    }
  }
`;

export default SpaceBranchCreateMutation;
