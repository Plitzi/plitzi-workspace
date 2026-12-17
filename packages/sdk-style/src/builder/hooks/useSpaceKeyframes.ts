import { use, useCallback, useMemo } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { SchemaContext } from '@plitzi/sdk-shared/schema/react';
import { useCommonStore } from '@plitzi/sdk-shared/store';
import { handWrittenKeyframes, withoutHandWrittenKeyframes } from '@plitzi/sdk-shared/style';

import type { HandWrittenKeyframes, KeyframesFrames, SpaceKeyframes } from '@plitzi/sdk-shared/style';

export type SpaceKeyframesValue = {
  /** The space's keyframes by name, as its style declares them (`style.keyframes`). */
  keyframes: SpaceKeyframes;
  /** One set whole by its name. */
  setKeyframes: (name: string, frames: KeyframesFrames) => void;
  /** One taken away by its name. */
  removeKeyframes: (name: string) => void;
  /** One given another name, its frames kept. */
  renameKeyframes: (from: string, to: string) => void;
  /** The keyframes written by hand in the space's `customCss`: played as well, edited as CSS. */
  handWritten: HandWrittenKeyframes[];
  /** Every name a class may play: the style's and the hand-written ones. */
  names: string[];
  /** One written by hand moved into the style, to be edited with the rest — when its frames read as such. */
  takeIn: (name: string) => void;
};

/** Module-level, so a space that declares none keeps one reference across every render. */
const NO_KEYFRAMES: SpaceKeyframes = {};

/**
 * The space's own keyframes, global — any class plays one by name —, kept in its style (`style.keyframes`) and written
 * as its fonts are, through the style's actions: the style inspector's animations and the keyframes panel read the
 * one list. Those written by hand in `customCss` are read beside them, and moved in with `takeIn`.
 */
const useSpaceKeyframes = (): SpaceKeyframesValue => {
  const [[keyframes = NO_KEYFRAMES, customCss]] = useCommonStore(['style.keyframes', 'schema.settings.customCss']);
  const { builderHandler } = use(BuilderContext);
  const { schemaUpdateSettings } = use(SchemaContext);
  const css = typeof customCss === 'string' ? customCss : '';
  const handWritten = useMemo(() => handWrittenKeyframes(css), [css]);
  const names = useMemo(
    () => [...new Set([...Object.keys(keyframes), ...handWritten.map(rule => rule.name)])],
    [keyframes, handWritten]
  );

  const setKeyframes = useCallback(
    (name: string, frames: KeyframesFrames) => builderHandler('styleSetKeyframes', name, frames),
    [builderHandler]
  );

  const removeKeyframes = useCallback((name: string) => builderHandler('styleRemoveKeyframes', name), [builderHandler]);

  const renameKeyframes = useCallback(
    (from: string, to: string) => {
      if (Object.hasOwn(keyframes, from)) {
        builderHandler('styleSetKeyframes', to, keyframes[from]);
        builderHandler('styleRemoveKeyframes', from);
      }
    },
    [builderHandler, keyframes]
  );

  const takeIn = useCallback(
    (name: string) => {
      const frames = handWritten.find(rule => rule.name === name)?.frames;
      if (frames) {
        builderHandler('styleSetKeyframes', name, frames);
        schemaUpdateSettings?.(withoutHandWrittenKeyframes(css, name), 'customCss');
      }
    },
    [builderHandler, css, handWritten, schemaUpdateSettings]
  );

  return { keyframes, setKeyframes, removeKeyframes, renameKeyframes, handWritten, names, takeIn };
};

export default useSpaceKeyframes;
