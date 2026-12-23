import { CombinedGraphQLErrors } from '@apollo/client/core';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useMemo } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import useQueueManager from './hooks/useQueueManager';
import QueueContext from './QueueContext';
import QueueHealthContext from './QueueHealthContext';
import QueueStatusContext from './QueueStatusContext';

import type { QueueContextValue } from './QueueContext';
import type { ReactNode } from 'react';

export type QueueContextProviderProps = {
  children: ReactNode;
  includeSubscriptions?: boolean;
};

const QueueContextProvider = ({ children, includeSubscriptions = true }: QueueContextProviderProps) => {
  const { mutate } = useBuilderNetwork();
  const { addToast } = useToast();

  // Asked silently, and said here once it is known lost: a write asked again is not a failure to tell.
  const write = useCallback<typeof mutate>((key, variables) => mutate(key, variables, true), [mutate]);

  const handleLost = useCallback(
    (error: string | Error | undefined) => {
      const said = CombinedGraphQLErrors.is(error)
        ? error.message
        : 'It was not saved: Plitzi did not answer. The change was taken back.';
      addToast(said, { appeareance: 'error', autoDismiss: true, placement: 'top-right' });
    },
    [addToast]
  );

  const { enqueue, whenSaved, processing, stalled, crossings } = useQueueManager({
    delay: 100,
    mutate: write,
    disabled: !includeSubscriptions,
    onLost: handleLost
  });

  const enqueueSchema = useCallback<QueueContextValue['enqueueSchema']>(
    (prevState, state, dispatch, action) => enqueue({ kind: 'schema', action, prevState, state, dispatch }),
    [enqueue]
  );

  const enqueueStyle = useCallback<QueueContextValue['enqueueStyle']>(
    (prevState, state, dispatch, action) => enqueue({ kind: 'style', action, prevState, state, dispatch }),
    [enqueue]
  );

  const queueValue = useMemo(() => ({ enqueueSchema, enqueueStyle }), [enqueueSchema, enqueueStyle]);

  const health = useMemo(() => ({ stalled, crossings, whenSaved }), [stalled, crossings, whenSaved]);

  return (
    <QueueContext value={queueValue}>
      <QueueHealthContext value={health}>
        <QueueStatusContext value={processing}>{children}</QueueStatusContext>
      </QueueHealthContext>
    </QueueContext>
  );
};

export default QueueContextProvider;
