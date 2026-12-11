import { useCallback } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { chainOf } from '@pmodules/Builder/helpers/elementChain';
import useRevealElement from '@pmodules/Builder/hooks/useRevealElement';

import LineLabel from '../LineLabel';
import RestoreButton from '../RestoreButton';

import type { ChangeLine as Line } from '@plitzi/sdk-shared/history';

export type ChangeLineProps = {
  line: Line;
  /** The change it can be restored from, offered on the first line about an element that change can give back. */
  restoreFrom?: number;
};

/**
 * One thing a save did. When it is about an element that is still in the space, the line is the way to it — the same
 * way the problems list takes someone to an element.
 */
const ChangeLine = ({ line, restoreFrom }: ChangeLineProps) => {
  const [flat] = useBuilderStore('schema.flat');
  const revealElement = useRevealElement();
  const { elementId } = line;
  const reachable = elementId !== undefined && elementId in flat;

  const handleReveal = useCallback(() => {
    if (elementId !== undefined) {
      revealElement({ id: elementId, ...chainOf(flat, elementId) });
    }
  }, [elementId, flat, revealElement]);

  return (
    <li className="text-ui-fg flex">
      {reachable && (
        <button
          type="button"
          className="hover:bg-primary-50 hover:text-primary-700 focus-visible:ring-primary-500 dark:hover:bg-primary-400/10 dark:hover:text-primary-300 -mx-1 cursor-pointer rounded px-1 text-left underline-offset-2 hover:underline focus:outline-none focus-visible:ring-1"
          title="Select this element"
          onClick={handleReveal}
        >
          <LineLabel line={line} />
        </button>
      )}
      {!reachable && <LineLabel line={line} />}
      {restoreFrom !== undefined && elementId !== undefined && (
        <RestoreButton seq={restoreFrom} elementId={elementId} />
      )}
    </li>
  );
};

export default ChangeLine;
