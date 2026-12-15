import type { Element } from '../../../../../../types';

export type TSpaceAddPageMutation = Element;

const SpaceAddPageMutation = /* GraphQL */ `
  mutation SpaceAddPageMutation(
    $environment: String!
    $branch: String
    $name: String!
    $slug: String!
    $id: String!
    $pageFolder: String
    $tenant: String
  ) {
    SpaceAddPage(
      environment: $environment
      branch: $branch
      name: $name
      slug: $slug
      id: $id
      pageFolder: $pageFolder
      tenant: $tenant
    ) {
      id
      definition
      attributes
    }
  }
`;

export default SpaceAddPageMutation;
