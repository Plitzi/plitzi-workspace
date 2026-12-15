import { createContext } from 'react';

import type { InspectorTab } from './helpers/inspectorTabs';

export type SketchInspect = {
  /**
   * A page, or layers and objects on it, selected and shown in the inspector at the tab asked for: what a mark on the
   * sketch opens — a page's "to look at", a layer's dot (its issues), its count of threads (its comments). `compose`
   * puts the pointer in a new comment's field, as "Comment on it" does.
   */
  inspect: (pageId: string, nodeIds: readonly string[], tab: InspectorTab, options?: { compose?: boolean }) => void;
};

const SketchInspectContext = createContext<SketchInspect>({ inspect: () => undefined });

export default SketchInspectContext;
