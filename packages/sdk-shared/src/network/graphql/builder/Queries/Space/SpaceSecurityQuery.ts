import type { SpaceSecurity } from '../../../../../types';

export type TSpaceSecurityQuery = { SpaceSecurity: SpaceSecurity };

/** What the space's pages are held to: its script policy and what it reported, and each domain of its own. */
const SpaceSecurityQuery = /* GraphQL */ `
  query SpaceSecurityQuery {
    SpaceSecurity
  }
`;

export default SpaceSecurityQuery;
