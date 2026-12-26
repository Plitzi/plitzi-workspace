import clsx from 'clsx';
import { use, useCallback } from 'react';

import RowAction from '@pmodules/App/components/RowAction';
import StatusBadge from '@pmodules/App/components/StatusBadge';

import { capitalized, deviceNameOf, DEVICES, outdatedText, statusOf } from '../../../../helpers';
import { picturesOf } from '../../../../studio/pictures';
import TestStudioContext from '../../../../studio/TestStudioContext';
import LivePicture from '../../../LivePicture';
import NeedsLook from '../../../NeedsLook';
import StepTrack from '../../../StepTrack';
import TestSteps from '../../../TestSteps';

import type { FlowState } from '../../../../studio/TestStudioContext';
import type { E2eTest } from '@plitzi/sdk-shared';

export type TestRowProps = {
  test: E2eTest;
  state: FlowState;
  /** What is wrong with it as written. */
  problems: readonly string[];
  removable: boolean;
  /** Whether it may be played now: not while the server plays them. */
  playable: boolean;
  /** Whether its steps are read under it. */
  expanded: boolean;
  onExpand: (id: string) => void;
  onPlay: (id: string) => void;
  onStop: (id: string) => void;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
};

/**
 * A test in the list: the page it ends on, what it does step by step, and how it stands — with why, when it fails. The
 * whole row opens it; its ▶ plays it where it is, its steps and its picture followed in the row.
 */
const TestRow = ({
  test,
  state,
  problems,
  removable,
  playable,
  expanded,
  onExpand,
  onPlay,
  onStop,
  onOpen,
  onRemove
}: TestRowProps) => {
  const { allPictures } = use(TestStudioContext);
  const { tone, label } = statusOf(state, test.steps.length);
  const handleOpen = useCallback(() => onOpen(test.id), [onOpen, test.id]);
  const handleExpand = useCallback(() => onExpand(test.id), [onExpand, test.id]);
  const handlePlay = useCallback(() => onPlay(test.id), [onPlay, test.id]);
  const handleStop = useCallback(() => onStop(test.id), [onStop, test.id]);
  const handleRemove = useCallback(() => onRemove(test.id), [onRemove, test.id]);
  const name = test.title || test.id;
  const failed = state.state === 'failed';
  const busy = state.state === 'playing' || state.state === 'queued';
  // Where it is while it plays; else where it broke, or where it ends: the page that says most of it.
  const pictures = picturesOf(allPictures, test);
  const reached = state.state === 'playing' ? pictures.slice(0, state.played + 1) : pictures;
  const picture =
    (failed && state.at !== undefined ? pictures[state.at] : undefined) ??
    reached.findLast(Boolean) ??
    pictures.find(Boolean);
  const device = deviceNameOf(test.width);

  return (
    <li className="flex flex-col">
      <div className="group hover:bg-ui-hover relative flex items-center gap-3 px-4 py-3">
        <span className="border-ui-line bg-ui-raised text-ui-fg-subtle flex h-18 w-29 shrink-0 items-center justify-center overflow-hidden rounded-md border">
          {picture && <LivePicture picture={picture} width={116} height={72} />}
          {!picture && (
            <i className={clsx(DEVICES.find(each => each.name === device)?.icon, 'text-xl')} title={device} />
          )}
        </span>
        <div className="flex min-w-0 grow flex-col gap-1.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <NeedsLook problems={problems} />
            <button
              type="button"
              className="text-ui-fg min-w-0 cursor-pointer truncate text-left text-sm font-medium after:absolute after:inset-0"
              onClick={handleOpen}
            >
              {name}
            </button>
          </span>
          <StepTrack steps={test.steps} state={state} />
          <span
            className={clsx('truncate text-xs', {
              'text-red-700 dark:text-red-400': failed,
              'text-ui-fg-subtle': !failed
            })}
          >
            {failed
              ? capitalized(state.read)
              : state.state === 'server'
                ? `It needs its own browser (${state.why}). Run it on the server.`
                : state.state === 'outdated'
                  ? outdatedText(state.was)
                  : [
                      `${String(test.steps.length)} ${test.steps.length === 1 ? 'step' : 'steps'}`,
                      `from ${test.page}`,
                      device,
                      ...(test.as ? [`as ${test.as}`] : []),
                      ...(test.tags ?? []).map(tag => `#${tag}`)
                    ].join(' · ')}
          </span>
        </div>
        {removable && (
          <span className="relative z-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
            <RowAction danger icon="fa-regular fa-trash-can" title={`Delete “${name}”`} onClick={handleRemove} />
          </span>
        )}
        {playable && (
          <span className="relative z-1">
            {busy ? (
              <RowAction icon="fa-solid fa-stop" title={`Stop “${name}”`} onClick={handleStop} />
            ) : (
              <RowAction icon="fa-solid fa-play" title={`Play “${name}”`} onClick={handlePlay} />
            )}
          </span>
        )}
        <StatusBadge tone={tone}>{label}</StatusBadge>
        <span className="relative z-1">
          <RowAction
            icon={clsx('fa-solid fa-chevron-down transition-transform', { 'rotate-180': expanded })}
            title={expanded ? 'Hide its steps' : 'See its steps'}
            aria-expanded={expanded}
            onClick={handleExpand}
          />
        </span>
      </div>
      {expanded && (
        <div className="border-ui-line border-t px-4 py-3">
          <TestSteps test={test} />
        </div>
      )}
    </li>
  );
};

export default TestRow;
