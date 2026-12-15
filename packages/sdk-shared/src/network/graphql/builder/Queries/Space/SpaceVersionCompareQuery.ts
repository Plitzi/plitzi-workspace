import type { VersionComparison } from '../../../../../reviews/types';

export type TSpaceVersionCompareQuery = { SpaceVersionCompare: VersionComparison | null };

/** Two versions set side by side: what differs, element by element, and where each is drawn. */
const SpaceVersionCompareQuery = /* GraphQL */ `
  query SpaceVersionCompareQuery(
    $fromEnvironment: String!
    $fromBranch: String
    $fromRevision: Int
    $toEnvironment: String!
    $toBranch: String
    $toRevision: Int
  ) {
    SpaceVersionCompare(
      fromEnvironment: $fromEnvironment
      fromBranch: $fromBranch
      fromRevision: $fromRevision
      toEnvironment: $toEnvironment
      toBranch: $toBranch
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
