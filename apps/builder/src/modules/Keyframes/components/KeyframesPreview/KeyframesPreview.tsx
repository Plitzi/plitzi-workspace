import { useMemo } from 'react';

import { keyframesCss, SDK_KEYFRAMES_PREFIX } from '@plitzi/sdk-shared/style';

import type { KeyframesFrames } from '@plitzi/sdk-shared/style';

export type KeyframesPreviewProps = {
  name: string;
  frames: KeyframesFrames;
};

/**
 * The keyframes played on a square, back and forth, as it is edited: what each frame does, seen. Under a name of its
 * own, so the builder's styles and the space's keyframes never meet.
 */
const KeyframesPreview = ({ name, frames }: KeyframesPreviewProps) => {
  const played = `${SDK_KEYFRAMES_PREFIX}preview-${name}`;
  const css = useMemo(() => keyframesCss({ [played]: frames }), [played, frames]);

  return (
    <div
      className="border-ui-line bg-ui-backdrop flex h-24 items-center justify-center overflow-hidden rounded-md border"
      role="img"
      aria-label={`${name}, played`}
    >
      <style>{css}</style>
      <div
        className="h-10 w-10 rounded-md bg-violet-500"
        style={{ animation: `${played} 1.6s ease-in-out infinite alternate` }}
      />
    </div>
  );
};

export default KeyframesPreview;
