import { use, useCallback, useMemo } from 'react';

import { SchemaContext } from '@plitzi/sdk-shared/schema/react';
import { useCommonStore } from '@plitzi/sdk-shared/store';
import { splitKeyframesCss, withKeyframesCss } from '@plitzi/sdk-shared/style';

import type { SpaceKeyframes } from '@plitzi/sdk-shared/style';

export type SpaceKeyframesValue = {
  /** The space's keyframes by name, as the block at the top of its `customCss` declares them. */
  keyframes: SpaceKeyframes;
  /** Writes them in place of what it declares, the rest of the space's CSS kept as it is. */
  setKeyframes: (next: SpaceKeyframes) => void;
};

/**
 * The space's own keyframes, global — any class plays one by name —, read and written where every surface keeps them:
 * the block at the top of its `customCss` (`withKeyframesCss`). The style inspector's animations, the keyframes panel
 * and the advanced CSS editor read the one block, so a name renamed in one is the name the others show.
 */
const useSpaceKeyframes = (): SpaceKeyframesValue => {
  const [stored] = useCommonStore('schema.settings.customCss');
  const { schemaUpdateSettings } = use(SchemaContext);
  const split = useMemo(() => splitKeyframesCss(typeof stored === 'string' ? stored : ''), [stored]);

  const setKeyframes = useCallback(
    (next: SpaceKeyframes) => schemaUpdateSettings?.(withKeyframesCss(split.customCss, next), 'customCss'),
    [schemaUpdateSettings, split.customCss]
  );

  return { keyframes: split.keyframes, setKeyframes };
};

export default useSpaceKeyframes;
