import type { SpaceShareImage } from '../../../../../../types';

/** The picture made again of the space as it is now — its home page, on Plitzi. */
export type TSpaceMakeShareImageMutation = SpaceShareImage;

const SpaceMakeShareImageMutation = /* GraphQL */ `
  mutation SpaceMakeShareImageMutation($environment: String!) {
    SpaceMakeShareImage(environment: $environment) {
      available
      image
      madeAt
    }
  }
`;

export default SpaceMakeShareImageMutation;
