import { useCallback, useRef, useState } from 'react';

/** What a stretch of frames measured: their rate, and the longest one — a hitch a rate averages away. */
export type FrameReading = { fps: number; worstMs: number; frames: number };

export type UseFrameMeter = {
  reading: FrameReading | undefined;
  /** Count frames from now: a drag, a pan, a zoom began. */
  start: () => void;
  /** Stop counting, and read what was counted. */
  stop: () => void;
};

/**
 * Counts the browser's frames while something moves — what this prototype is for (RFC 0022: does a page of real
 * elements stay smooth to drag at ~200 of them?). A reading is kept until the next.
 */
const useFrameMeter = (): UseFrameMeter => {
  const [reading, setReading] = useState<FrameReading>();
  const frame = useRef(0);
  const times = useRef<number[]>([]);

  const tick = useCallback((time: number) => {
    times.current.push(time);
    frame.current = requestAnimationFrame(tick);
  }, []);

  const start = useCallback(() => {
    cancelAnimationFrame(frame.current);
    times.current = [];
    frame.current = requestAnimationFrame(tick);
  }, [tick]);

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const measured = times.current;
    if (measured.length < 3) {
      return;
    }

    const gaps = measured.slice(1).map((time, index) => time - measured[index]);
    const total = measured[measured.length - 1] - measured[0];
    setReading({
      fps: Math.round((gaps.length / total) * 1000),
      worstMs: Math.round(Math.max(...gaps)),
      frames: gaps.length
    });
  }, []);

  return { reading, start, stop };
};

export default useFrameMeter;
