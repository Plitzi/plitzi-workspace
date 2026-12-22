import type { InstructionsProblem, InstructionsRefusal } from '../../../../../../instructions';

/** As GraphQL carries it: one shape with every field, `ok` saying which of them mean something. */
export type TSpaceSaveInstructionsMutation = {
  ok: boolean;
  version: string | null;
  problems: InstructionsProblem[];
  refusal: InstructionsRefusal | null;
};

const SpaceSaveInstructionsMutation = /* GraphQL */ `
  mutation SpaceSaveInstructionsMutation($files: Json!, $base: String!) {
    SpaceSaveInstructions(files: $files, base: $base) {
      ok
      version
      problems {
        file
        message
      }
      refusal {
        status
        error
        limit
      }
    }
  }
`;

export default SpaceSaveInstructionsMutation;
