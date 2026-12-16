import type { PageFolder } from '../../../../../../types';

export type TSpaceAddPageFolderMutation = PageFolder;

const SpaceAddPageFolderMutation = /* GraphQL */ `
  mutation SpaceAddPageFolderMutation(
    $environment: String!
    $branch: String
    $name: String!
    $slug: String!
    $parentId: String
    $tenant: String
  ) {
    SpaceAddPageFolder(
      environment: $environment
      branch: $branch
      name: $name
      slug: $slug
      parentId: $parentId
      tenant: $tenant
    ) {
      id
      name
      slug
      parentId
      tenant
    }
  }
`;

export default SpaceAddPageFolderMutation;
