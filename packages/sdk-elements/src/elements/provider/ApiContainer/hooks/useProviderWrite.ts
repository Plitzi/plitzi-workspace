import { useCallback } from 'react';

import { authFailureFromResponse, reportAuthFailure } from '@plitzi/sdk-shared/auth';
import { csrfFetch } from '@plitzi/sdk-shared/csrf';
import { maintenanceAnswered, reportSpaceMaintenance } from '@plitzi/sdk-shared/maintenance';
import { invalidateQueries } from '@plitzi/sdk-shared/queries';
import { useServerCredential, withServerCredential } from '@plitzi/sdk-shared/server';
import { useCommonStore } from '@plitzi/sdk-shared/store';

/** Values a write callback receives from the interaction step, minus the keys the endpoint reads itself. */
type WriteParams = Record<string, unknown> & { action?: unknown; recordId?: string };

export type UseProviderWriteProps = {
  elementId: string;
  enabled: boolean;
  onDone?: () => Promise<void> | void;
};

/**
 * Write callbacks for a server-driven provider.
 *
 * The browser posts an **element id and an action name** — never a URL, a connector or a credential. The server
 * resolves the target from the published schema and refuses anything the connector has not declared, so a form can
 * only ever reach the backend its own page is already wired to.
 *
 * There is one callback rather than one per CRUD verb because a connector's write endpoints are named by whoever
 * wrote the manifest: `escalate` and `sendInvoice` are as legitimate as `create`, and three fixed verbs would only
 * be able to reach a connector that happened to use them.
 *
 * It posts where the server said its writes are (`actions.endpoint`) — its own origin or the actions' (`action.origin`),
 * with the visitor's cookies either way.
 */
const useProviderWrite = ({ elementId, enabled, onDone }: UseProviderWriteProps) => {
  const [endpoint] = useCommonStore('actions.endpoint');
  // What names the space there, for a page that renders it itself with its key on another origin.
  const credential = useServerCredential();
  const writeRecord = useCallback(
    async (params: WriteParams = {}) => {
      const { action, recordId, ...values } = params;
      if (!enabled || typeof action !== 'string' || !action) {
        return undefined;
      }

      if (!endpoint) {
        throw new Error(`Write "${action}" was not sent: this page is served without a server that takes its writes`);
      }

      const response = await csrfFetch(
        endpoint,
        withServerCredential(credential, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ elementId, action, recordId, values })
        })
      );
      if (!response.ok) {
        // A write is where an expired session hurts most, so the refusal is passed to auth before it is thrown: it
        // renews and the retry succeeds, or the visitor is signed out now instead of on the next timer.
        const body: unknown = await response.json().catch(() => undefined);
        // The space went under maintenance since the page was drawn: the page is told, and loads that page.
        if (maintenanceAnswered(response.status, body)) {
          reportSpaceMaintenance({ url: endpoint });
        }

        const reason = authFailureFromResponse(response.status, body);
        if (reason) {
          void reportAuthFailure({ reason, url: endpoint });
        }

        throw new Error(`Write failed with status ${response.status}`);
      }

      const payload = (await response.json()) as { record: unknown };
      // Which backend the connector wrote to is the server's to know, so every request of the page — browser and
      // server-driven alike — may now be answering from before the write. This provider is among them; its own
      // refresh is the one awaited, and the two ask the same question, which goes out once.
      void invalidateQueries();
      await onDone?.();

      return payload.record;
    },
    [endpoint, credential, elementId, enabled, onDone]
  );

  return { writeRecord };
};

export default useProviderWrite;
