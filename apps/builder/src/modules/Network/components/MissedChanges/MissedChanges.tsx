import { useApolloClient } from '@apollo/client/react';
import { use, useEffect, useState } from 'react';

import { SchemaActions } from '@plitzi/sdk-schema';
import { schemaFromWire } from '@plitzi/sdk-shared/schema';
import { SchemaContext } from '@plitzi/sdk-shared/schema/react';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { StyleContext } from '@plitzi/sdk-style';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import QueueStatusContext from '@pmodules/Queue/QueueStatusContext';

import { documentsDiffer } from '../../helpers/documentsDiffer';
import useBuilderNetwork from '../../hooks/useBuilderNetwork';

import type { ApolloClient } from '@apollo/client/core';
import type { SchemaReducerActions } from '@plitzi/sdk-schema';
import type { Style } from '@plitzi/sdk-shared';
import type { Client } from 'graphql-ws';

/** How long nothing is edited or saved before the documents are read: past the save queue's own wait. */
export const SETTLED_MS = 1000;

/**
 * What the others changed while this builder's subscriptions were down. The stream sends nothing again: the canvas went
 * on without those changes, and the next undo or whole-document save wrote over them. Once connected again the place's
 * documents are read, and taken as anybody else's change is — which ends the undo history — only when they say
 * something the canvas does not.
 *
 * Read while nothing is being edited or saved, and read again when anything moved meanwhile: an answer from before an
 * edit would take it off the canvas.
 */
const MissedChanges = () => {
  const client: ApolloClient & { subscriptionClient?: Client } = useApolloClient();
  const { query } = useBuilderNetwork();
  const { reload } = use(WorkingPlaceContext);
  // The shared contexts name these as `unknown`, for the SDK's page to go without; the builder's providers put them
  // there. The reducer itself, not `schemaUpdate`: who may not edit the space is to see what others changed all the same.
  const { dispatchSchema } = use(SchemaContext) as { dispatchSchema?: (action: SchemaReducerActions) => void };
  const { styleUpdate } = use(StyleContext) as { styleUpdate?: (style: Style, fromSubscriptions?: boolean) => void };
  const saving = use(QueueStatusContext);
  const [[schema, style]] = useBuilderStore(['schema', 'style']);
  // The reconnection still to be caught up with; none, while the stream has not been down.
  const [reconnection, setReconnection] = useState(0);
  const [caughtUp, setCaughtUp] = useState(0);

  useEffect(
    () =>
      client.subscriptionClient?.on('connected', (_socket, _payload, wasRetry) => {
        if (wasRetry) {
          setReconnection(count => count + 1);
        }
      }),
    [client]
  );

  useEffect(() => {
    if (reconnection === caughtUp || saving) {
      return undefined;
    }

    let live = true;
    const read = async () => {
      const answer = await query('Init', {}, 'network-only', true);
      if (!live || !answer.success) {
        return;
      }

      setCaughtUp(reconnection);
      const space = answer.result?.Space;
      // Its branch merged or removed meanwhile, which was not heard either: opened anew, the builder says so.
      if (!space) {
        reload();

        return;
      }

      const current = schemaFromWire(space.schema);
      if (documentsDiffer(schema, current)) {
        dispatchSchema?.({ type: SchemaActions.SCHEMA_UPDATE, schema: current, fromSubscriptions: true });
      }

      if (documentsDiffer(style, space.style)) {
        styleUpdate?.(space.style, true);
      }
    };
    const timer = setTimeout(() => void read(), SETTLED_MS);

    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [caughtUp, dispatchSchema, query, reconnection, reload, saving, schema, style, styleUpdate]);

  return null;
};

export default MissedChanges;
