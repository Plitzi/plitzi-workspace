import clsx from 'clsx';
import { use, useCallback, useEffect, useRef } from 'react';

import { checkTitleOf, expectedOf, sentenceOf } from '../../studio/sentences';
import TestStudioContext from '../../studio/TestStudioContext';
import PictureOfPage from '../PictureOfPage';
import StepFailure from '../StepFailure';

import type { PagePicture } from '../../studio/pagePicture';
import type { StepPlay } from '../../studio/TestStudioContext';
import type { E2eStep } from '@plitzi/sdk-shared';

export type StudioStepProps = {
  index: number;
  count: number;
  step: E2eStep;
  /** How it went the last time the test was played; none before. */
  play?: StepPlay;
  /** The page as it was at it, the last time it was played or recorded. */
  picture?: PagePicture;
  /** Whether that page is shown in the canvas' place now. */
  looked: boolean;
  /** What is wrong with it as written: marked, and said on it. */
  problems?: readonly string[];
  /** What a person calls the element it names. */
  nameOf: (target: string) => string;
  /** Editing and moving are off while the test plays or records. */
  locked: boolean;
  onLook: (index: number | undefined) => void;
  onPoint: (step: E2eStep | undefined) => void;
  /** Plays the flow from its start up to this step, and holds there: the page as it stands at it. */
  onPlayTo: (index: number) => void;
  onEdit: (index: number) => void;
  onMove: (index: number, by: number) => void;
  onRemove: (index: number) => void;
};

const StatusMark = ({ index, play, check }: { index: number; play?: StepPlay; check: boolean }) => {
  if (play?.state === 'running') {
    return <i className="fa-solid fa-spinner fa-spin text-primary-text text-xs" title="Playing" />;
  }

  if (play?.state === 'passed') {
    return <i className="fa-solid fa-check text-xs text-emerald-700 dark:text-emerald-400" title="Passed" />;
  }

  if (play?.state === 'failed') {
    return <i className="fa-solid fa-xmark text-xs text-red-600 dark:text-red-400" title="Failed" />;
  }

  return (
    <span
      className={clsx('font-mono text-[11px]', {
        'text-emerald-700 dark:text-emerald-400': check && play === undefined,
        'text-ui-fg-subtle': !check || play !== undefined
      })}
    >
      {index + 1}
    </span>
  );
};

/**
 * One step of the test open in the studio, as a sentence: what is done, or what is checked — its element a chip, its
 * value quoted — with how it went when played. Pointing at it lights its element in the canvas; pressing its picture shows the page as it
 * was then.
 */
const StudioStep = ({
  index,
  count,
  step,
  play,
  picture,
  looked,
  problems = [],
  nameOf,
  locked,
  onLook,
  onPoint,
  onPlayTo,
  onEdit,
  onMove,
  onRemove
}: StudioStepProps) => {
  const titleOf = checkTitleOf(use(TestStudioContext).tests.unit ?? []);
  const sentence = sentenceOf(step, nameOf);
  const row = useRef<HTMLLIElement>(null);
  const reached = play?.state === 'running' || play?.state === 'next' || play?.state === 'failed';
  useEffect(() => {
    if (reached) {
      row.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [reached]);

  const handleLook = useCallback(() => onLook(looked ? undefined : index), [index, looked, onLook]);

  const handleEnter = useCallback(() => onPoint(step), [onPoint, step]);
  const handleLeave = useCallback(() => onPoint(undefined), [onPoint]);
  const handleEdit = useCallback(() => onEdit(index), [index, onEdit]);
  const handlePlayTo = useCallback(() => onPlayTo(index), [index, onPlayTo]);
  const handleUp = useCallback(() => onMove(index, -1), [index, onMove]);
  const handleDown = useCallback(() => onMove(index, 1), [index, onMove]);
  const handleRemove = useCallback(() => onRemove(index), [index, onRemove]);

  return (
    <li
      ref={row}
      className={clsx(
        'group relative flex flex-col gap-1 rounded-md border px-2 py-1.5 transition-colors duration-150',
        {
          'border-primary-ui bg-primary-50 dark:bg-primary-400/10': play?.state === 'running' || play?.state === 'next',
          'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40': play?.state === 'failed',
          'border-amber-400 bg-amber-50 dark:border-amber-700/70 dark:bg-amber-950/30':
            problems.length > 0 && play?.state !== 'failed',
          'border-ui-line-strong hover:bg-ui-hover':
            play?.state !== 'running' && play?.state !== 'next' && play?.state !== 'failed' && problems.length === 0,
          'opacity-50': play?.state === 'notRun',
          'ring-primary-500 ring-2': looked
        }
      )}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <div className="flex items-start gap-2">
        {picture && (
          <button
            type="button"
            aria-label={`See the page at step ${String(index + 1)}`}
            title="See the page at this step"
            aria-pressed={looked}
            disabled={locked}
            className="border-ui-line-strong shrink-0 cursor-pointer overflow-hidden rounded border after:absolute after:inset-0 disabled:cursor-default"
            onClick={handleLook}
          >
            <PictureOfPage picture={picture} width={128} height={80} />
          </button>
        )}
        {/* On the picture's corner, so the words keep the width. */}
        <span
          className={clsx('flex h-5 shrink-0 items-center justify-center', {
            'w-4': !picture,
            'bg-ui-panel border-ui-line-strong absolute top-1 left-1 w-5 rounded-full border': picture
          })}
        >
          <StatusMark index={index} play={play} check={sentence.check} />
        </span>
        <i
          className={clsx(sentence.icon, 'mt-1 w-3.5 shrink-0 text-center text-[11px]', {
            'text-emerald-700 dark:text-emerald-400': sentence.check,
            'text-ui-fg-subtle': !sentence.check
          })}
        />
        <p className="text-ui-fg flex min-w-0 grow flex-wrap items-center gap-1 text-sm leading-5">
          {sentence.parts.map((part, at) =>
            'element' in part ? (
              <span
                key={at}
                title={part.element}
                className="bg-primary-100 text-primary-700 dark:bg-primary-400/15 dark:text-primary-200 max-w-full truncate rounded px-1.5 text-xs leading-5 font-medium"
              >
                {nameOf(part.element)}
              </span>
            ) : 'value' in part ? (
              <span key={at} className="text-ui-fg max-w-full font-medium break-words">
                “{part.value}”
              </span>
            ) : 'check' in part ? (
              <span
                key={at}
                title={`Element check ${part.check}`}
                className="max-w-full truncate rounded bg-emerald-100 px-1.5 text-xs leading-5 font-medium text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200"
              >
                {titleOf(part.check)}
              </span>
            ) : (
              <span key={at}>{part.text}</span>
            )
          )}
        </p>
        {play?.state === 'passed' && play.ms >= SLOW_MS && (
          <span className="text-ui-fg-subtle shrink-0 pt-0.5 text-[11px]">{(play.ms / 1000).toFixed(1)} s</span>
        )}
        {!locked && (
          <span className="border-ui-line-strong bg-ui-raised absolute top-1 right-1 z-1 flex gap-0.5 rounded-md border p-0.5 opacity-0 shadow-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <button type="button" className={ICON} title="Play up to this step and pause" onClick={handlePlayTo}>
              <i className="fa-solid fa-play" />
            </button>
            <button type="button" className={ICON} title="Change this step" onClick={handleEdit}>
              <i className="fa-solid fa-pen" />
            </button>
            <button type="button" className={ICON} title="Move up" disabled={index === 0} onClick={handleUp}>
              <i className="fa-solid fa-arrow-up" />
            </button>
            <button
              type="button"
              className={ICON}
              title="Move down"
              disabled={index === count - 1}
              onClick={handleDown}
            >
              <i className="fa-solid fa-arrow-down" />
            </button>
            <button type="button" className={ICON} title="Delete this step" onClick={handleRemove}>
              <i className="fa-regular fa-trash-can" />
            </button>
          </span>
        )}
      </div>
      {problems.length > 0 && (
        <p className="flex gap-1.5 pl-1 text-xs text-amber-800 dark:text-amber-200">
          <i className="fa-solid fa-circle-exclamation mt-0.5 text-amber-500" />
          {problems.join(' ')}
        </p>
      )}
      {play?.state === 'failed' && <StepFailure expected={expectedOf(step, nameOf, titleOf)} found={play.read} />}
      {play?.state === 'next' && <p className="text-primary-text pl-1 text-xs">Next: press “Next step” to play it.</p>}
    </li>
  );
};

/** From how long a step took on it is worth saying. */
const SLOW_MS = 1000;

const ICON =
  'flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[11px] text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg disabled:cursor-default disabled:opacity-30';

export default StudioStep;
