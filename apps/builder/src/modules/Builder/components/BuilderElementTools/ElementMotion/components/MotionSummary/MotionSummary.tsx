import Button from '@plitzi/plitzi-ui/Button';

export type MotionSummaryProps = {
  /** What the element will do, in words — or why it cannot yet. */
  sentence: string;
  problems: string[];
  /** Whether the canvas is playing the motion, rather than holding it still. */
  playing: boolean;
  onPlay: () => void;
};

/** The choices read back as one sentence, and the way to watch them on the canvas, which is otherwise still. */
const MotionSummary = ({ sentence, problems, playing, onPlay }: MotionSummaryProps) => (
  <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="status" className="text-ui-fg m-0 min-w-0 grow basis-48 text-xs">
        {sentence}
      </p>
      <Button size="xs" intent="secondary" disabled={problems.length > 0} onClick={onPlay}>
        {playing ? 'Play again' : 'Play on the canvas'}
      </Button>
    </div>
    {problems.length > 0 && (
      <span role="alert" className="text-xs text-red-600 dark:text-red-400">
        {problems.join(' · ')}
      </span>
    )}
    <span className="text-ui-fg-subtle text-xs">
      {playing
        ? 'The canvas is playing motion. To stop it, use the motion button in the header.'
        : 'Motion does not play on the canvas while you edit.'}{' '}
      Only opacity and position change. Visitors who prefer less motion see it already in place.
    </span>
  </>
);

export default MotionSummary;
