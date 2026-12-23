import type { Element } from '../../../../../../types';

export type TSpaceUpdatePageMutation = Element;

const SpaceUpdatePageMutation = /* GraphQL */ `
  mutation SpaceUpdatePageMutation($environment: String!, $branch: String, $page: Json!, $before: Json!) {
    SpaceUpdatePage(environment: $environment, branch: $branch, page: $page, before: $before) {
      id
      definition
      attributes
    }
  }
`;

export default SpaceUpdatePageMutation;
