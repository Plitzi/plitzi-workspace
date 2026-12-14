import { useCallback, useEffect, useRef, useState } from 'react';

import type { UseSketchPresence } from './useSketchPresence';

export type UseSketchMoments = {
  /** The laser is in hand: where the pointer goes, everyone sees it. */
  laser: boolean;
  toggleLaser: () => void;
  /** The box to say something in is open. */
  saying: boolean;
  setSaying: (open: boolean) => void;
  /** The pointer on the sketch, on screen: told to the others, and a laser point while the laser is in hand. */
  pointerAt: (clientX: number, clientY: number) => void;
  say: (text: string) => void;
  react: (emoji: string) => void;
};

export type SketchMomentsOptions = {
  presence: Pick<UseSketchPresence, 'pointer' | 'moment'>;
  toSketch: (clientX: number, clientY: number) => { x: number; y: number };
  /** The middle of the view, on the sketch: where words and reactions go before the pointer was ever on it. */
  middle: () => { x: number; y: number };
};

/**
 * What is shown to everyone in the moment, as on Pizarra: the laser (K) while it is in hand, words said at the
 * cursor (/), a reaction where this person points — none of it kept.
 */
const useSketchMoments = ({ presence, toSketch, middle }: SketchMomentsOptions): UseSketchMoments => {
  const [laser, setLaser] = useState(false);
  const [saying, setSaying] = useState(false);
  const last = useRef<{ x: number; y: number }>(undefined);

  // Escape puts the laser down.
  useEffect(() => {
    if (!laser) {
      return undefined;
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLaser(false);
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [laser]);

  const toggleLaser = useCallback(() => setLaser(current => !current), []);

  const pointerAt = useCallback(
    (clientX: number, clientY: number) => {
      const at = toSketch(clientX, clientY);
      last.current = at;
      presence.pointer(Math.round(at.x), Math.round(at.y));
      if (laser) {
        presence.moment('laser', at.x, at.y);
      }
    },
    [laser, presence, toSketch]
  );

  const say = useCallback(
    (text: string) => {
      const at = last.current ?? middle();
      presence.moment('say', at.x, at.y, text);
    },
    [middle, presence]
  );

  const react = useCallback(
    (emoji: string) => {
      const at = last.current ?? middle();
      presence.moment('react', at.x, at.y, emoji);
    },
    [middle, presence]
  );

  return { laser, toggleLaser, saying, setSaying, pointerAt, say, react };
};

export default useSketchMoments;
