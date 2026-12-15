import { styleVariablesToCss } from '@plitzi/sdk-shared/style';

import type { StyleVariables } from '@plitzi/sdk-shared';
import type { SketchScheme } from '@plitzi/sdk-shared/sketch';

/**
 * A page drawn light or dark whatever the canvas is (`scheme`): every token of the space as it is in that scheme, said
 * outright on the page's frame, and its `color-scheme` with them — so what follows the scheme (`light-dark()`, the
 * element defaults) follows the page. Neither the machine's `prefers-color-scheme` nor a class answer inside the frame:
 * they are the canvas's, and a page set dark on a light canvas stayed light. Written stronger than the space's own
 * per-scheme rules (`:root:not(.dark)` inside its media queries), which it overrides.
 */
export const pageSchemeCss = (variables: Partial<StyleVariables>, scheme: SketchScheme): string => {
  const chosen = Object.fromEntries(
    Object.entries(variables).map(([group, values]) => [
      group,
      Object.fromEntries(
        Object.entries(values).flatMap(([name, value]) => {
          if (typeof value !== 'object') {
            return [[name, value]];
          }

          const said = value[scheme] ?? value.default;

          return said === undefined ? [] : [[name, said]];
        })
      )
    ])
  );

  return `${styleVariablesToCss(chosen, ':root:root:root')}\n:root:root:root{color-scheme:${scheme}}`;
};
