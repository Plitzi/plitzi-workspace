import { useEffect } from 'react';

import type { RefObject } from 'react';

/**
 * Where a preview playing its keyframes is, as a percentage, told every frame while it plays: the playhead follows it.
 * Read off the element's animation, so an alternating one is read going back too.
 */
const usePlayhead = (subject: RefObject<HTMLElement | null>, playing: boolean, onAt: (at: number) => void): void => {
  useEffect(() => {
    if (!playing) {
      return undefined;
    }

    let frame = 0;
    const follow = (): void => {
      const animation = subject.current?.getAnimations().at(0);
      const progress = animation?.effect?.getComputedTiming().progress;
      if (typeof progress === 'number') {
        onAt(Math.round(progress * 100));
      }

      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);

    return () => cancelAnimationFrame(frame);
  }, [onAt, playing, subject]);
};

export default usePlayhead;
