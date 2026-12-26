import clsx from 'clsx';
import { use, useEffect, useRef } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { elementNameOf } from '../../helpers';
import { picturesOf } from '../../studio/pictures';
import { checkTitleOf, expectedOf, sentenceOf } from '../../studio/sentences';
import TestStudioContext from '../../studio/TestStudioContext';
import PictureOfPage from '../PictureOfPage';
import StepFailure from '../StepFailure';
import StepMark from '../StepMark';
import StepSentence from '../StepSentence';
import StepTime from '../StepTime';

import type { E2eTest } from '@plitzi/sdk-shared';

export type TestStepsProps = {
  test: E2eTest;
  /** Whether the step being played is kept in sight. */
  followed?: boolean;
};

/** What a test does, read under its row: each step, the page as it was at it, and how it went — as it is played too. */
const TestSteps = ({ test, followed = false }: TestStepsProps) => {
  const { tests, stepPlays, allPictures } = use(TestStudioContext);
  const [flat] = useBuilderStore('schema.flat');
  const nameOf = (target: string) => elementNameOf(flat, target);
  const titleOf = checkTitleOf(tests.unit ?? []);
  const plays = stepPlays[test.id] ?? [];
  const pictures = picturesOf(allPictures, test);

  const list = useRef<HTMLOListElement>(null);
  const running = followed ? plays.findIndex(play => play?.state === 'running') : -1;
  useEffect(() => {
    // The first is in sight with its row.
    if (running > 0) {
      list.current?.children[running]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [running]);

  return (
    <ol ref={list} aria-label={`Steps of ${test.title || test.id}`} className="flex flex-col gap-1">
      {test.steps.map((step, index) => {
        const play = plays[index];
        const picture = pictures[index];
        const { check } = sentenceOf(step);

        return (
          <li
            key={index}
            className={clsx('flex flex-col gap-1.5 rounded-md px-2 py-1.5', {
              'ml-4': check,
              'bg-primary-50 dark:bg-primary-400/10': play?.state === 'running',
              'bg-red-50 dark:bg-red-950/40': play?.state === 'failed',
              'opacity-50': play?.state === 'notRun'
            })}
          >
            <div className="flex items-start gap-2">
              <span className="flex h-5 w-4 shrink-0 items-center justify-center">
                <StepMark index={index} play={play} check={check} />
              </span>
              {picture && (
                <span className="border-ui-line-strong shrink-0 overflow-hidden rounded border">
                  <PictureOfPage picture={picture} width={96} height={60} />
                </span>
              )}
              <StepSentence step={step} nameOf={nameOf} />
              <StepTime play={play} />
            </div>
            {play?.state === 'failed' && <StepFailure expected={expectedOf(step, nameOf, titleOf)} found={play.read} />}
          </li>
        );
      })}
    </ol>
  );
};

export default TestSteps;
