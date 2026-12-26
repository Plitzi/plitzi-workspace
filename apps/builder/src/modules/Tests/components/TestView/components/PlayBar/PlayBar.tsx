import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback } from 'react';

import useMayTest from '../../../../hooks/useMayTest';
import TestStudioContext from '../../../../studio/TestStudioContext';
import StepPause from '../../../StepPause';

/**
 * What can be done with the test open, at the foot of its column — only what makes sense now: while it records, to stop
 * or to check something; while it plays, to hold it or stop it; else to play it, and go on writing it.
 */
const PlayBar = () => {
  const { flow, dirty, mode, paused, checking, play, pause, resume, next, stop, record, check } =
    use(TestStudioContext);
  const { mayTest } = useMayTest();
  const empty = !flow || flow.steps.length === 0;

  const handlePlay = useCallback(() => play(), [play]);

  const handleStepping = useCallback(() => play({ stepping: true }), [play]);

  const handleRecord = useCallback(() => record(true), [record]);

  const handleStopRecording = useCallback(() => record(false), [record]);

  const handleCheck = useCallback(() => check(!checking), [check, checking]);

  const checkButton = (
    <Button
      iconPlacement="before"
      size="sm"
      intent="secondary"
      disabled={!mayTest}
      title="Choose something on the page, and what must be true of it"
      onClick={handleCheck}
    >
      <Button.Icon icon="fa-solid fa-circle-check" />
      {checking ? 'Cancel' : 'Check'}
    </Button>
  );

  return (
    <footer className="border-ui-line flex shrink-0 flex-wrap items-center gap-2 border-t px-3 py-2.5">
      {mode !== 'recording' && !empty && (
        <div className="w-full">
          <StepPause />
        </div>
      )}
      {mode === 'playing' && (
        <>
          {paused && (
            <>
              <Button size="sm" onClick={next}>
                Next step
              </Button>
              <Button size="sm" intent="secondary" onClick={resume}>
                Continue
              </Button>
            </>
          )}
          {!paused && (
            <Button size="sm" intent="secondary" onClick={pause}>
              Pause
            </Button>
          )}
          <Button size="sm" intent="secondary" onClick={stop}>
            Stop
          </Button>
        </>
      )}
      {mode === 'recording' && (
        <>
          <Button iconPlacement="before" size="sm" onClick={handleStopRecording}>
            <Button.Icon icon="fa-solid fa-stop" />
            Stop recording
          </Button>
          {checkButton}
        </>
      )}
      {mode === 'idle' && (
        <>
          <Button
            iconPlacement="before"
            size="sm"
            intent={dirty && !empty ? 'secondary' : 'primary'}
            disabled={empty}
            title="Play every step on the page, as a new visitor"
            onClick={handlePlay}
          >
            <Button.Icon icon="fa-solid fa-play" />
            Play
          </Button>
          <Button
            size="sm"
            intent="secondary"
            disabled={empty}
            title="Play one step at a time"
            aria-label="Step by step"
            onClick={handleStepping}
          >
            <Button.Icon icon="fa-solid fa-forward-step" />
          </Button>
          {!checking && (
            <Button
              iconPlacement="before"
              size="sm"
              intent="secondary"
              disabled={!mayTest}
              title={
                empty
                  ? 'Use the page: each thing you do is a step'
                  : 'Add steps after the last: it is played up to there first'
              }
              onClick={handleRecord}
            >
              <Button.Icon icon="fa-solid fa-circle" className="text-red-600 dark:text-red-400" />
              Record
            </Button>
          )}
          {checkButton}
        </>
      )}
    </footer>
  );
};

export default PlayBar;
