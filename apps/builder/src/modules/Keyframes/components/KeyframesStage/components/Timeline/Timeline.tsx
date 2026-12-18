import { useCallback } from 'react';

import { markersOf } from '../../../../helpers';
import FrameMarker from '../FrameMarker';

import type { KeyframesFrames } from '@plitzi/sdk-shared/style';
import type { ChangeEvent } from 'react';

export type TimelineProps = {
  frames: KeyframesFrames;
  /** Where the playhead is, 0–100. */
  at: number;
  selected?: string;
  onScrub: (at: number) => void;
  onSelect: (offset: string, at: number) => void;
};

/**
 * The keyframes from 0% to 100%: a marker where each frame plays, the playhead, and the slider that moves it — the
 * animation is seen at any moment of it, frame or not.
 */
const Timeline = ({ frames, at, selected, onScrub, onSelect }: TimelineProps) => {
  const handleScrub = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onScrub(Number(event.target.value)),
    [onScrub]
  );

  return (
    <div className="flex flex-col gap-0.5 px-1.5">
      <div className="relative h-5">
        <span aria-hidden className="bg-ui-line absolute top-1/2 right-0 left-0 h-px" />
        <span
          aria-hidden
          className="absolute top-0 bottom-0 w-px -translate-x-1/2 bg-violet-500"
          style={{ left: `${String(at)}%` }}
        />
        {markersOf(frames).map(marker => (
          <FrameMarker
            key={`${marker.offset}@${String(marker.at)}`}
            offset={marker.offset}
            at={marker.at}
            selected={marker.offset === selected}
            onSelect={onSelect}
          />
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={at}
        aria-label="Position in the animation"
        aria-valuetext={`${String(at)}%`}
        className="h-1.5 w-full cursor-pointer accent-violet-500"
        onChange={handleScrub}
      />
    </div>
  );
};

export default Timeline;
