import type { SpaceSecurity } from '../../../../../types';

export type TSpaceSecurityQuery = { SpaceSecurity: SpaceSecurity };

/** What the space's pages are held to: the CSP modes Plitzi holds its addresses to, and what the browsers reported. */
const SpaceSecurityQuery = /* GraphQL */ `
  query SpaceSecurityQuery {
    SpaceSecurity
  }
`;

export default SpaceSecurityQuery;
