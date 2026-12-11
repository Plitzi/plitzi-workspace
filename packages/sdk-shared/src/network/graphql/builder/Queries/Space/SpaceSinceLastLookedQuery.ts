import type { SinceLastLooked } from '../../../../../reviews/types';

export type TSpaceSinceLastLookedQuery = { SpaceSinceLastLooked: SinceLastLooked };

/** What others changed in the draft since the reader last looked. */
const SpaceSinceLastLookedQuery = /* GraphQL */ `
  query SpaceSinceLastLookedQuery {
    SpaceSinceLastLooked {
      since
      changes
      by
    }
  }
`;

export default SpaceSinceLastLookedQuery;
