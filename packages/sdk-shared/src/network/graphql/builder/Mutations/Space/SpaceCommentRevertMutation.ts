import { COMMENT_THREAD_FIELDS } from '../../Queries/Space/commentThreadFields';

import type { CommentThread } from '../../../../../comments/types';
import type { SchemaRaw } from '../../../../../types';

/** What undoing a thread's changes did: the thread reopened, the space as it is left, and each element's fate. */
export type TSpaceCommentRevertMutation = {
  thread: CommentThread;
  schema: SchemaRaw;
  restored: string[];
  removed: string[];
  skipped: { id: string; why: string }[];
  notUndone: string[];
};

/** What was done for a comment thread, undone in one save — refused when its elements were changed again since. */
const SpaceCommentRevertMutation = /* GraphQL */ `
  mutation SpaceCommentRevertMutation($environment: String!, $branch: String, $threadId: String!) {
    SpaceCommentRevert(environment: $environment branch: $branch, threadId: $threadId) {
      thread {
        ${COMMENT_THREAD_FIELDS}
      }
      schema
      restored
      removed
      skipped {
        id
        why
      }
      notUndone
    }
  }
`;

export default SpaceCommentRevertMutation;
