import type { TCollaborationTool } from './SpaceCommentsQuery';
import type { BranchSummary } from '../../../../../branches/types';

export type TSpaceBranchesQuery = { SpaceBranches: { branches: BranchSummary[]; gate: TCollaborationTool } };

/** The space's branches, the latest made first, and whether its plans give it branches. */
const SpaceBranchesQuery = /* GraphQL */ `
  query SpaceBranchesQuery {
    SpaceBranches {
      branches {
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
        previewUrl
        changes {
          seq
          at
          by {
            userId
            name
          }
          summary
          lines
          linesLeftOut
        }
      }
      gate {
        included
        requires
        upgradeUrl
      }
    }
  }
`;

export default SpaceBranchesQuery;
