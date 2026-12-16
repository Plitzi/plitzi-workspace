import type { PageFolder } from '../../../../../../types';

export type TSpaceUpdatePageFolderMutation = PageFolder;

const SpaceUpdatePageFolderMutation = /* GraphQL */ `
  mutation SpaceUpdatePageFolderMutation($environment: String!, $branch: String, $pageFolder: Json!) {
    SpaceUpdatePageFolder(environment: $environment, branch: $branch, pageFolder: $pageFolder) {
      id
      name
      slug
      parentId
    }
  }
`;

export default SpaceUpdatePageFolderMutation;
