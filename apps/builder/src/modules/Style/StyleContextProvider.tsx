import { use, useMemo } from 'react';

import { NetworkInternalContext } from '@plitzi/sdk-shared/network/react';
import { BuilderStyleContextProvider } from '@plitzi/sdk-style/builder';
import { queueHears } from '@pmodules/Queue/helpers';
import QueueContext from '@pmodules/Queue/QueueContext';
import UndoableContext from '@pmodules/Undoable/UndoableContext';

import type { BuilderStyleMiddleware } from '@plitzi/sdk-style/builder';

export type StyleContextProviderProps = {
  children: React.ReactNode;
  includeSubscriptions?: boolean;
};

const StyleContextProvider = ({ children, includeSubscriptions = true }: StyleContextProviderProps) => {
  const { style } = use(NetworkInternalContext);
  const { enqueueStyle } = use(QueueContext);
  const { undoableStyle } = use(UndoableContext);

  // The history middleware is deliberately unfiltered: it has to SEE another session's edit to know its snapshots are
  // stale (it drops them). The queue hears it too, and never sends it: a refused edit is taken out from under it.
  const middlewares = useMemo<BuilderStyleMiddleware[]>(
    () => [
      { middleware: undoableStyle },
      {
        middleware: enqueueStyle,
        filterCallback: queueHears
      }
    ],
    [enqueueStyle, undoableStyle]
  );

  return (
    <BuilderStyleContextProvider style={style} middlewares={middlewares} includeSubscriptions={includeSubscriptions}>
      {children}
    </BuilderStyleContextProvider>
  );
};

export default StyleContextProvider;
