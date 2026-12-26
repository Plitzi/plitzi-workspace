import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback, useState } from 'react';

import PlayingRow from './components/PlayingRow';
import TestStudioContext from '../../studio/TestStudioContext';
import StepPause from '../StepPause';
import StudioPane from '../StudioPane';

export type PlayingAllProps = {
  externalStyle: string;
  /** The test the person opened to read its steps, if one is. */
  expanded?: string;
  onExpand: (id: string) => void;
};

/**
 * The tests played in turn on the page, each as a new visitor: how each goes, beside the page as it happens. The one
 * being played is open on its steps and closes as it ends, and the list goes down with it — unless the person has
 * opened one to read.
 */
const PlayingAll = ({ externalStyle, expanded, onExpand }: PlayingAllProps) => {
  const { tests, states, stop } = use(TestStudioContext);
  const playing = (tests.e2e ?? []).flatMap(test => {
    const state = states[test.id];

    return state ? [{ test, state }] : [];
  });
  const current = playing.find(({ state }) => state.state === 'playing')?.test.id;
  // The test closed by hand while it plays: it stays closed.
  const [folded, setFolded] = useState<string>();
  const handlePress = useCallback(
    (id: string) => {
      if (id === current && id !== expanded) {
        setFolded(was => (was === id ? undefined : id));
      } else {
        onExpand(id);
      }
    },
    [current, expanded, onExpand]
  );
  const done = playing.filter(({ state }) => !['queued', 'playing'].includes(state.state)).length;

  return (
    <StudioPane externalStyle={externalStyle} label="Playing all tests">
      <header className="border-ui-line flex items-center gap-3 border-b px-4 py-3">
        <span role="status" className="text-ui-fg grow text-sm font-semibold">
          {`Playing all tests · ${String(done)} of ${String(playing.length)}`}
        </span>
        <Button iconPlacement="before" size="sm" intent="secondary" onClick={stop}>
          <Button.Icon icon="fa-solid fa-stop" />
          Stop
        </Button>
      </header>
      <ol className="divide-ui-line flex min-h-0 grow flex-col divide-y overflow-y-auto">
        {playing.map(({ test, state }) => (
          <PlayingRow
            key={test.id}
            test={test}
            state={state}
            expanded={expanded === test.id || (current === test.id && folded !== test.id)}
            followed={expanded === undefined}
            onExpand={handlePress}
          />
        ))}
      </ol>
      <footer className="border-ui-line shrink-0 border-t px-4 py-2.5">
        <StepPause />
      </footer>
    </StudioPane>
  );
};

export default PlayingAll;
