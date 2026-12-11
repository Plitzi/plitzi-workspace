import type { TCollaborationTool } from './SpaceCommentsQuery';
import type { CommentPerson } from '../../../../../comments/types';

/** A space's design system: locked or not, enforced by its plans or not, whether the reader may change it, and who may. */
export type TSpaceDesignSystem = {
  locked: boolean;
  gate: TCollaborationTool;
  mayChange: boolean;
  editors: CommentPerson[];
};

export type TSpaceDesignSystemQuery = { SpaceDesignSystem: TSpaceDesignSystem };

const SpaceDesignSystemQuery = /* GraphQL */ `
  query SpaceDesignSystemQuery {
    SpaceDesignSystem {
      locked
      gate {
        included
        requires
        upgradeUrl
      }
      mayChange
      editors {
        userId
        name
      }
    }
  }
`;

export default SpaceDesignSystemQuery;
