import clsx from 'clsx';
import { use } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { elementNameOf } from '../../helpers';
import { checkTitleOf, sentenceOf, sentenceText } from '../../studio/sentences';
import TestStudioContext from '../../studio/TestStudioContext';

import type { FlowState } from '../../studio/TestStudioContext';
import type { E2eStep } from '@plitzi/sdk-shared';

export type StepTrackProps = {
  steps: readonly E2eStep[];
  /** How the test stands: how far down the track it went. */
  state: FlowState;
};

/** How many steps the track draws: what is past them is counted. */
const DRAWN = 14;

/** What a test does, at a glance: a mark for each step, what is done and what is checked, as far as it went. */
const StepTrack = ({ steps, state }: StepTrackProps) => {
  const { tests } = use(TestStudioContext);
  const [flat] = useBuilderStore('schema.flat');
  const titleOf = checkTitleOf(tests.unit ?? []);
  const running = state.state === 'playing' ? state.played : undefined;
  const nameOf = (target: string) => elementNameOf(flat, target);
  const broken = state.state === 'failed' ? state.at : undefined;
  const passed = state.state === 'passed' ? steps.length : state.state === 'playing' ? state.played : (broken ?? 0);

  return (
    <span className="flex min-w-0 items-center overflow-hidden" aria-hidden>
      {steps.slice(0, DRAWN).map((step, at) => {
        const { icon, check } = sentenceOf(step);

        return (
          <span key={at} className="flex shrink-0 items-center" title={sentenceText(step, nameOf, titleOf)}>
            {at > 0 && (
              <span
                className={clsx('h-0.5 w-2', { 'bg-emerald-500': at < passed, 'bg-ui-line-strong': at >= passed })}
              />
            )}
            <span
              className={clsx('flex size-5 items-center justify-center rounded-full border text-[11px]', {
                'border-red-500 bg-red-500 text-white': at === broken,
                'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-400':
                  at < passed && at !== broken,
                'border-primary-500 bg-primary-50 text-primary-text dark:bg-primary-400/10': at === running,
                'border-ui-line-strong text-ui-fg-subtle': at >= passed && at !== broken && at !== running
              })}
            >
              <i
                className={clsx(
                  at === broken
                    ? 'fa-solid fa-xmark'
                    : at === running
                      ? 'fa-solid fa-spinner fa-spin'
                      : check
                        ? 'fa-solid fa-check'
                        : icon
                )}
              />
            </span>
          </span>
        );
      })}
      {steps.length > DRAWN && (
        <span className="text-ui-fg-subtle ml-2 shrink-0 text-xs">{`+${String(steps.length - DRAWN)}`}</span>
      )}
    </span>
  );
};

export default StepTrack;
