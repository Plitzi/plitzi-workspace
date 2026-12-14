import { useMemo } from 'react';

import { sketchSpaceOf } from '@plitzi/sdk-authoring';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import type { SketchSpace } from '@plitzi/sdk-authoring';

/** What of the space its sketches are checked against, as the builder holds it: its tokens, fonts, classes, components. */
const useSketchSpace = (): SketchSpace => {
  const [[components, variables, fonts, platform]] = useBuilderStore([
    'schema.components',
    'style.variables',
    'style.fonts',
    'style.platform'
  ]);

  return useMemo(
    () =>
      sketchSpaceOf(
        { components },
        {
          variables,
          fonts,
          platform
        }
      ),
    [components, fonts, platform, variables]
  );
};

export default useSketchSpace;
