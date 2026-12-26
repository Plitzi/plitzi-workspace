import { use } from 'react';

import { checkTitleOf, sentenceOf } from '../../studio/sentences';
import TestStudioContext from '../../studio/TestStudioContext';

import type { E2eStep } from '@plitzi/sdk-shared';

export type StepSentenceProps = {
  step: E2eStep;
  /** What a person calls the element it names. */
  nameOf: (target: string) => string;
};

/** A step as a sentence: what is done or checked, its element a chip, its value quoted. */
const StepSentence = ({ step, nameOf }: StepSentenceProps) => {
  const titleOf = checkTitleOf(use(TestStudioContext).tests.unit ?? []);
  const { parts } = sentenceOf(step, nameOf);

  return (
    <p className="text-ui-fg flex min-w-0 grow flex-wrap items-center gap-1 text-sm leading-5">
      {parts.map((part, at) =>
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
  );
};

export default StepSentence;
