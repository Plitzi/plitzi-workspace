import type { Element } from '../../../../../../types';

export type TSpaceRemovePageMutation = Element;

const SpaceRemovePageMutation = /* GraphQL */ `
  mutation SpaceRemovePageMutation($environment: String!, $branch: String, $pageId: String!) {
    SpaceRemovePage(environment: $environment, branch: $branch, pageId: $pageId) {
      id
    }
  }
`;

export default SpaceRemovePageMutation;
