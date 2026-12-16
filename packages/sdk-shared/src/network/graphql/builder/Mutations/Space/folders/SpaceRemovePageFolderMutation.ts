import type { PageFolder } from '../../../../../../types';

export type TSpaceRemovePageFolderMutation = PageFolder;

const SpaceRemovePageFolderMutation = /* GraphQL */ `
  mutation SpaceRemovePageFolderMutation($environment: String!, $branch: String, $pageFolderId: String!) {
    SpaceRemovePageFolder(environment: $environment, branch: $branch, pageFolderId: $pageFolderId) {
      id
    }
  }
`;

export default SpaceRemovePageFolderMutation;
