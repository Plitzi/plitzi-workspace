import type { VersionComparison } from '../../../../../reviews/types';

export type TSpaceVersionCompareQuery = { SpaceVersionCompare: VersionComparison | null };

/** Two versions set side by side: what differs, element by element, and where each is drawn. */
const SpaceVersionCompareQuery = /* GraphQL */ `
  query SpaceVersionCompareQuery(
    $fromEnvironment: String!
    $fromRevision: Int
    $toEnvironment: String!
    $toRevision: Int
  ) {
    SpaceVersionCompare(
      fromEnvironment: $fromEnvironment
      fromRevision: $fromRevision
      toEnvironment: $toEnvironment
      toRevision: $toRevision
    ) {
      elements {
        id
        op
        label
        rootId
        rootName
      }
      lines
      styles
      fromUrl
      toUrl
    }
  }
`;

export default SpaceVersionCompareQuery;
