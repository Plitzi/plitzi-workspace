import { DISPLAY_MODES } from '@plitzi/sdk-shared/style';

import type { DisplayMode, Style, StyleItem } from '@plitzi/sdk-shared';

/**
 * Every selector of the space as one width sees it: the ones with rules there, then the rest with none. A width stores
 * only what it changes, and a list read from it alone hid from the tablet every class that only the desktop dresses.
 */
export const selectorsAtWidth = (
  platform: Style['platform'] | undefined,
  displayMode: DisplayMode
): Record<string, StyleItem> => {
  if (!platform) {
    return {};
  }

  const selectors: Record<string, StyleItem> = { ...platform[displayMode] };
  for (const mode of DISPLAY_MODES) {
    for (const [name, item] of Object.entries(platform[mode])) {
      if (!(name in selectors)) {
        selectors[name] = { ...item, attributes: { base: { default: {} } }, cache: '' };
      }
    }
  }

  return selectors;
};
