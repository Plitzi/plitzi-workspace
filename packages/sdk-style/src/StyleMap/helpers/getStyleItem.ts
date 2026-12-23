import { isDisplayMode } from '@plitzi/sdk-shared/style';

import type { DisplayMode, Style, StyleItem } from '@plitzi/sdk-shared';

/** A selector as a width holds it — its own, by a name a request may have sent: `constructor` names no class. */
const getStyleItem = (
  platform: Style['platform'],
  displayMode: DisplayMode,
  selector: string
): StyleItem | undefined => {
  const selectors = isDisplayMode(displayMode) ? (platform as Partial<Style['platform']>)[displayMode] : undefined;

  return selectors && Object.hasOwn(selectors, selector) ? selectors[selector] : undefined;
};

export default getStyleItem;
