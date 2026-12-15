import { useCallback } from 'react';

import { SchemaActions } from '@plitzi/sdk-schema';
import useAgentReplay from '@pmodules/Collaboration/hooks/useAgentReplay';

import type { SchemaReducerActions } from '@plitzi/sdk-schema';
import type { Schema } from '@plitzi/sdk-shared';

/**
 * The document's changes as the canvas takes them while an agent's change plays (`useAgentReplay`): the play's own
 * moments straight to the reducer, and every other change — another person's arriving, or one made here — once the play
 * is ended: what it had yet to show lands whole first, the change on top. One pattern for each, never a play drawn over
 * a change, nor a change under a play still drawing.
 */
const useReplayedDispatch = (dispatchToReducer: (action: SchemaReducerActions) => void) => {
  // Only how an agent's change is shown: the document it ends in is the one the agent saved.
  const applyRemoteSchema = useCallback(
    (next: Schema) => dispatchToReducer({ type: SchemaActions.SCHEMA_UPDATE, schema: next, fromSubscriptions: true }),
    [dispatchToReducer]
  );
  const { play, settle } = useAgentReplay(applyRemoteSchema);

  const dispatchSchema = useCallback(
    (action: SchemaReducerActions) => {
      settle();
      dispatchToReducer(action);
    },
    [dispatchToReducer, settle]
  );

  return { dispatchSchema, playAgentChange: play };
};

export default useReplayedDispatch;
