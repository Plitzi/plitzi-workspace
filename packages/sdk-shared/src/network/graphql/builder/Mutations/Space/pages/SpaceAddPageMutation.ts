import type { Element } from '../../../../../../types';

/** The page, and what it holds when it was made as a copy of another. */
export type TSpaceAddPageMutation = Element & { initialItems?: Element[] | null };

const SpaceAddPageMutation = /* GraphQL */ `
  mutation SpaceAddPageMutation(
    $environment: String!
    $branch: String
    $name: String!
    $slug: String!
    $id: String!
    $pageFolder: String
    $tenant: String
    $from: String
  ) {
    SpaceAddPage(
      environment: $environment
      branch: $branch
      name: $name
      slug: $slug
      id: $id
      pageFolder: $pageFolder
      tenant: $tenant
      from: $from
    ) {
      id
      definition
      attributes
      initialItems
    }
  }
`;

export default SpaceAddPageMutation;
