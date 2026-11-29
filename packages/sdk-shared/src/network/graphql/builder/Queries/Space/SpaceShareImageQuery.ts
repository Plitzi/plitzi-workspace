import type { SpaceShareImage } from '../../../../../types';

export type TSpaceShareImageQuery = { SpaceShareImage: SpaceShareImage };

const SpaceShareImageQuery = /* GraphQL */ `
  query SpaceShareImageQuery($environment: String!) {
    SpaceShareImage(environment: $environment) {
      available
      image
      madeAt
    }
  }
`;

export default SpaceShareImageQuery;
