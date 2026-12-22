import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { useCallback, useMemo, useRef, useState } from 'react';

import { keyframesCss, SDK_KEYFRAMES_PREFIX } from '@plitzi/sdk-shared/style';

import { frameAt, offsetFor, PREVIEW_DURATIONS } from '../../helpers';
import Timeline from './components/Timeline';
import { subjectAnimation } from './helpers';
import usePlayhead from './usePlayhead';

import type { KeyframesFrames } from '@plitzi/sdk-shared/style';

export type KeyframesStageProps = {
  name: string;
  frames: KeyframesFrames;
  /** The frame being edited, by its offset. */
  selected?: string;
  onSelect: (offset: string) => void;
  /** A frame added where the playhead stands, by its offset (`40%`). */
  onAdd: (offset: string) => void;
};

/**
 * The keyframes seen: played on a square, or held at any moment of it — the slider runs it from 0% to 100%, a frame's
 * marker takes it there — and a frame added where it stands. Played linearly, so the playhead is where the frames say;
 * under a name of its own, so the builder's styles and the space's keyframes never meet.
 */
const KeyframesStage = ({ name, frames, selected, onSelect, onAdd }: KeyframesStageProps) => {
  const subject = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  // Where a play started: the playhead moves on while it plays, the animation it started must not.
  const [playFrom, setPlayFrom] = useState(0);
  const [duration, setDuration] = useState<number>(2);
  const [alternate, setAlternate] = useState(false);
  const played = `${SDK_KEYFRAMES_PREFIX}preview-${name}`;
  const css = useMemo(() => keyframesCss({ [played]: frames }), [played, frames]);
  const taken = frameAt(frames, at);

  usePlayhead(subject, playing, setAt);

  const handlePlay = useCallback(() => {
    setPlayFrom(at >= 100 ? 0 : at);
    setPlaying(current => !current);
  }, [at]);

  const handleScrub = useCallback((next: number) => {
    setPlaying(false);
    setAt(next);
  }, []);

  const handleSelect = useCallback(
    (offset: string, markerAt: number) => {
      setPlaying(false);
      setAt(markerAt);
      onSelect(offset);
    },
    [onSelect]
  );

  const handleDuration = useCallback((value: string) => setDuration(Number(value)), []);

  const handleAlternate = useCallback(() => setAlternate(current => !current), []);

  const handleAdd = useCallback(() => onAdd(offsetFor(at)), [at, onAdd]);

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded-md border p-2">
      <style>{css}</style>
      <div
        className="bg-ui-backdrop flex h-24 items-center justify-center overflow-hidden rounded"
        role="img"
        aria-label={`${name}, ${playing ? 'playing' : `held at ${String(at)}%`}`}
      >
        {/* Made anew for each place it is held and each play: a negative delay places an animation exactly only as it
            starts, and changed on one already running it was held a few frames off. */}
        <div
          key={playing ? `play-${String(playFrom)}` : `hold-${String(at)}`}
          ref={subject}
          className="h-10 w-10 rounded-md bg-violet-500"
          style={{
            animation: subjectAnimation({ played, duration, playing, from: playing ? playFrom : at, alternate })
          }}
        />
      </div>
      <Timeline frames={frames} at={at} selected={selected} onScrub={handleScrub} onSelect={handleSelect} />
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`${playing ? 'Pause' : 'Play'} ${name}`}
          title={playing ? 'Pause' : 'Play from here'}
          className="text-ui-fg hover:bg-ui-hover flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded"
          onClick={handlePlay}
        >
          <i className={clsx('fa-solid text-[10px]', playing ? 'fa-pause' : 'fa-play')} aria-hidden />
        </button>
        <button
          type="button"
          aria-pressed={alternate}
          title="Back and forth: every second play runs backwards"
          className={clsx(
            'hover:bg-ui-hover flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded',
            alternate ? 'text-violet-500' : 'text-ui-fg-subtle'
          )}
          onClick={handleAlternate}
        >
          <i className="fa-solid fa-right-left text-[10px]" aria-hidden />
          <span className="sr-only">Back and forth</span>
        </button>
        <div className="w-20 shrink-0">
          <Select value={String(duration)} aria-label="Preview duration" onChange={handleDuration} size="xs">
            {PREVIEW_DURATIONS.map(seconds => (
              <option key={seconds} value={String(seconds)}>
                {`${String(seconds)} s`}
              </option>
            ))}
          </Select>
        </div>
        <span className="text-ui-fg-muted grow text-right text-[11px] tabular-nums">{`${String(at)}%`}</span>
        <Button
          size="xs"
          intent="secondary"
          disabled={taken !== undefined}
          aria-label={`Add a frame at ${String(at)}%`}
          title={taken === undefined ? `Add a frame at ${String(at)}%` : `There is already a frame at ${taken}`}
          onClick={handleAdd}
        >
          <i className="fa-solid fa-plus text-[10px]" aria-hidden /> Frame
        </Button>
      </div>
    </div>
  );
};

export default KeyframesStage;
