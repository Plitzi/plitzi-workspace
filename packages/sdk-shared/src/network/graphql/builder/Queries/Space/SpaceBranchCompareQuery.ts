import type { BranchComparison } from '../../../../../branches/types';

export type TSpaceBranchCompareQuery = { SpaceBranchCompare: BranchComparison };

/** A branch against the draft: what it changes, the conflicts to choose, the open branches changing the same. */
const SpaceBranchCompareQuery = /* GraphQL */ `
  query SpaceBranchCompareQuery($name: String!) {
    SpaceBranchCompare(name: $name) {
      lines
      conflicts {
        key
        said
        inDraft
        draftBy
        parts {
          part
          branch
          draft
        }
      }
      overlaps {
        name
        said
      }
      breaks
      approved
      behind
      alreadyInDraft
      inDraft
      elements
      kinds
    }
  }
`;

export default SpaceBranchCompareQuery;
