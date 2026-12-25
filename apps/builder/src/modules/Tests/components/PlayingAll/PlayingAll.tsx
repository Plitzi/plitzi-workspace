import Button from '@plitzi/plitzi-ui/Button';
import { use } from 'react';

import StatusBadge from '@pmodules/App/components/StatusBadge';

import { statusOf } from '../../helpers';
import TestStudioContext from '../../studio/TestStudioContext';
import StudioPane from '../StudioPane';

export type PlayingAllProps = { externalStyle: string };

/** The tests played in turn on the page, each as a new visitor: how each goes, beside the page as it happens. */
const PlayingAll = ({ externalStyle }: PlayingAllProps) => {
  const { tests, states, stop } = use(TestStudioContext);
  const playing = (tests.e2e ?? []).flatMap(test => {
    const state = states[test.id];

    return state ? [{ test, state }] : [];
  });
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
        {playing.map(({ test, state }) => {
          const { tone, label } = statusOf(state, test.steps.length);

          return (
            <li key={test.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="text-ui-fg min-w-0 grow truncate text-sm">{test.title || test.id}</span>
              <StatusBadge tone={tone}>{label}</StatusBadge>
            </li>
          );
        })}
      </ol>
    </StudioPane>
  );
};

export default PlayingAll;
