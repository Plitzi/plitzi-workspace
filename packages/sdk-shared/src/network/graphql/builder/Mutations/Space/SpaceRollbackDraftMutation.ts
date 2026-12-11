/** What rolling the draft back did: the changes it took back, and the documents it left as they are. */
export type TSpaceRollbackDraftMutation = { undone: number; notUndone: string[] };

/**
 * The draft rolled back to how it stood right after change `seq`, or to snapshot `revision` of `environment` — every
 * builder open on the space is told, and forgets its undo.
 */
const SpaceRollbackDraftMutation = /* GraphQL */ `
  mutation SpaceRollbackDraftMutation($seq: Int, $environment: String, $revision: Int) {
    SpaceRollbackDraft(seq: $seq, environment: $environment, revision: $revision) {
      undone
      notUndone
    }
  }
`;

export default SpaceRollbackDraftMutation;
