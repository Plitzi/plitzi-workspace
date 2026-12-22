import type { InstructionsDraft } from '../../../../../instructions';

export type TSpaceInstructionsQuery = {
  SpaceInstructions: InstructionsDraft;
};

const SpaceInstructionsQuery = /* GraphQL */ `
  query SpaceInstructionsQuery {
    SpaceInstructions {
      files
      version
    }
  }
`;

export default SpaceInstructionsQuery;
