import { sayer } from './types';
import { pendingSchemas, pendingText, staleText } from '../commands/project/databases';

import type { Check } from './types';

const say = sayer('databases');

/**
 * The databases of the project's running servers, against what the packages installed now migrate them to: one a
 * server migrates itself as it starts is a restart away (a warning); one the deployment migrates itself would keep the
 * server from starting until its SQL is applied (an error). No server running, nothing to read: the stores say where
 * they stand at `/health` once one is.
 */
export const checkDatabases: Check = async ({ root }) => {
  const { servers, pending, stale } = await pendingSchemas(root);
  // Said first: until it restarts, what the server draws is the old packages' — a schema read off it says the same.
  const restart = stale
    ? [say.warning('server-runs-older', staleText(stale), { fix: `restart the server on :${String(stale.port)}` })]
    : [];
  if (servers === 0) {
    return [
      say.info(
        'databases-unread',
        'No server of this project is running: its stores migrate their tables as it starts, and say where they stand at /health.'
      )
    ];
  }

  return restart.concat(
    pending.length === 0
      ? [
          say.info(
            'databases-current',
            'Every database a server of this project keeps is at what the packages installed need.'
          )
        ]
      : pending.map(each =>
          each.migrates
            ? say.warning('database-migrates-on-restart', pendingText(each), {
                fix: `restart the server on :${String(each.port)}`
              })
            : say.error('database-behind', pendingText(each), {
                fix: `apply ${each.apply ?? ''}, then restart the server`
              })
        )
  );
};
