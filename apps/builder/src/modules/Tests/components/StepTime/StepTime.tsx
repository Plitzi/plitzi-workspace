import type { StepPlay } from '../../studio/TestStudioContext';

export type StepTimeProps = { play?: StepPlay };

/** From how long a step took on it is worth saying. */
const SLOW_MS = 1000;

/** How long a step took, when it was long enough to notice. */
const StepTime = ({ play }: StepTimeProps) =>
  play?.state === 'passed' && play.ms >= SLOW_MS ? (
    <span className="text-ui-fg-subtle shrink-0 pt-0.5 text-[11px]">{(play.ms / 1000).toFixed(1)} s</span>
  ) : null;

export default StepTime;
