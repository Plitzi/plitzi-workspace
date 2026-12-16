import type { Element } from '../../../../../../types';

export type TSpaceUpdatePageMutation = Element;

const SpaceUpdatePageMutation = /* GraphQL */ `
  mutation SpaceUpdatePageMutation($environment: String!, $branch: String, $page: Json!) {
    SpaceUpdatePage(environment: $environment, branch: $branch, page: $page) {
      id
      definition
      attributes
    }
  }
`;

export default SpaceUpdatePageMutation;
