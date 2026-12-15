import { useEffect } from 'react';

import { applyThemeClass } from '@plitzi/sdk-shared/theme';

import type { ColorScheme } from '@plitzi/sdk-shared/types';
import type { RefObject } from 'react';

/**
 * The canvas's theme worn by the space inside its frame, as a published page wears its visitor's: the class on its
 * root (`dark` or `light`), which the space's stylesheet reads before its `prefers-color-scheme` queries. Without it
 * the frame's document had no class, so its queries answered with the machine's scheme — a canvas set dark on a
 * light machine drew the space half light, whatever the canvas header's switch said. Put on again each time the frame
 * loads a document, which replaces the root.
 */
const useFrameTheme = (frame: RefObject<HTMLIFrameElement | null>, theme: ColorScheme): void => {
  useEffect(() => {
    const element = frame.current;
    const wear = (): void => {
      // A frame mounted anew holds a document still being made, with no root yet: its `load` brings the one that stays.
      // Read as an `Element`, never checked against this window's `HTMLElement`: the root is of the frame's realm.
      const root = element?.contentDocument?.querySelector(':root');
      if (root) {
        applyThemeClass(theme, root);
      }
    };
    wear();
    element?.addEventListener('load', wear);

    return () => element?.removeEventListener('load', wear);
  }, [frame, theme]);
};

export default useFrameTheme;
