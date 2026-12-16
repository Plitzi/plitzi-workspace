import type { Element } from '../../../../../../types';

export type TSpaceHomePageMutation = Element;

const SpaceHomePageMutation = /* GraphQL */ `
  mutation SpaceHomePageMutation($environment: String!, $branch: String, $pageId: String!) {
    SpaceHomePage(environment: $environment, branch: $branch, pageId: $pageId) {
      id
    }
  }
`;

export default SpaceHomePageMutation;
