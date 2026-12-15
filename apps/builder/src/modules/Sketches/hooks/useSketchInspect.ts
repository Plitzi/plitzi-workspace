import { useCallback, useMemo, useState } from 'react';

import type { InspectorTab } from '../helpers/inspectorTabs';
import type { SketchSelection } from '../helpers/selection';
import type { SketchInspect } from '../SketchInspectContext';

/**
 * The inspector's tab, kept as the selection changes — a person reading comments reads the next one's too — and what
 * selects something and opens the inspector at a tab, for the sketch's marks (`SketchInspectContext`).
 */
const useSketchInspect = (
  setSelection: (selection: SketchSelection) => void
): { tab: InspectorTab; setTab: (tab: InspectorTab) => void; composing: number; value: SketchInspect } => {
  const [tab, setTab] = useState<InspectorTab>('properties');
  // Each ask for a new comment's field, counted: the same layer asked twice puts the pointer there again.
  const [composing, setComposing] = useState(0);

  const inspect = useCallback(
    (pageId: string, nodeIds: readonly string[], next: InspectorTab, options?: { compose?: boolean }) => {
      setSelection({ kind: 'page', pageId, nodeIds: [...nodeIds] });
      setTab(next);
      if (options?.compose) {
        setComposing(count => count + 1);
      }
    },
    [setSelection]
  );

  const value = useMemo(() => ({ inspect }), [inspect]);

  return { tab, setTab, composing, value };
};

export default useSketchInspect;
