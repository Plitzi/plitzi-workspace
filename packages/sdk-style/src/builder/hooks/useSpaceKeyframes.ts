import { use, useCallback, useMemo } from 'react';

import { SchemaContext } from '@plitzi/sdk-shared/schema/react';
import { useCommonStore } from '@plitzi/sdk-shared/store';
import {
  handWrittenKeyframes,
  splitKeyframesCss,
  withKeyframesCss,
  withoutHandWrittenKeyframes
} from '@plitzi/sdk-shared/style';

import type { HandWrittenKeyframes, SpaceKeyframes } from '@plitzi/sdk-shared/style';

export type SpaceKeyframesValue = {
  /** The space's keyframes by name, as the block at the top of its `customCss` declares them. */
  keyframes: SpaceKeyframes;
  /** Writes them in place of what it declares, the rest of the space's CSS kept as it is. */
  setKeyframes: (next: SpaceKeyframes) => void;
  /** The keyframes written by hand in the space's CSS, past the block: played as well, edited as CSS. */
  handWritten: HandWrittenKeyframes[];
  /** Every name a class may play: the block's and the hand-written ones. */
  names: string[];
  /** One written by hand moved into the block, to be edited with the rest — when its frames read as such. */
  takeIn: (name: string) => void;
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

  const handWritten = useMemo(() => handWrittenKeyframes(split.customCss), [split.customCss]);
  const names = useMemo(
    () => [...new Set([...Object.keys(split.keyframes), ...handWritten.map(rule => rule.name)])],
    [split.keyframes, handWritten]
  );

  const setKeyframes = useCallback(
    (next: SpaceKeyframes) => schemaUpdateSettings?.(withKeyframesCss(split.customCss, next), 'customCss'),
    [schemaUpdateSettings, split.customCss]
  );

  const takeIn = useCallback(
    (name: string) => {
      const frames = handWritten.find(rule => rule.name === name)?.frames;
      if (frames) {
        schemaUpdateSettings?.(
          withKeyframesCss(withoutHandWrittenKeyframes(split.customCss, name), { ...split.keyframes, [name]: frames }),
          'customCss'
        );
      }
    },
    [handWritten, schemaUpdateSettings, split.customCss, split.keyframes]
  );

  return { keyframes: split.keyframes, setKeyframes, handWritten, names, takeIn };
};

export default useSpaceKeyframes;
