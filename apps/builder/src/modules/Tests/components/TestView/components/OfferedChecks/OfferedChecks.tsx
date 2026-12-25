import { useCallback, useEffect, useRef } from 'react';

import { sentenceText } from '../../../../studio/sentences';

import type { OfferedChecks as Offered } from '../../../../studio/TestStudioContext';
import type { E2eExpectation, E2eStep } from '@plitzi/sdk-shared';

export type OfferedChecksProps = {
  offered: Offered;
  nameOf: (target: string) => string;
  onAccept: (check: E2eExpectation) => void;
  /** Lights on the page what a check is about. */
  onPoint: (step: E2eStep | undefined) => void;
};

type OfferedCheckProps = Omit<OfferedChecksProps, 'offered'> & { check: E2eExpectation };

const OfferedCheck = ({ check, nameOf, onAccept, onPoint }: OfferedCheckProps) => {
  const handleAccept = useCallback(() => onAccept(check), [check, onAccept]);
  const handleEnter = useCallback(() => onPoint(check), [check, onPoint]);
  const handleLeave = useCallback(() => onPoint(undefined), [onPoint]);

  return (
    <li>
      <button
        type="button"
        className="border-ui-line-strong bg-ui-panel hover:bg-ui-hover text-ui-fg flex w-full cursor-pointer items-start gap-2 rounded-md border px-2 py-1.5 text-left text-sm"
        onClick={handleAccept}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
      >
        <i className="fa-solid fa-plus mt-1 text-[11px] text-emerald-700 dark:text-emerald-400" aria-hidden />
        <span className="min-w-0 break-words">{sentenceText(check, nameOf)}</span>
      </button>
    </li>
  );
};

/** Checks proposed as the test is recorded: of what the last step changed, or of the element pressed. One press adds one. */
const OfferedChecks = ({ offered, nameOf, onAccept, onPoint }: OfferedChecksProps) => {
  const box = useRef<HTMLDivElement>(null);
  // In a block: a browser that answers `scrollIntoView` with a promise had it taken for the effect's cleanup.
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' });
  }, [offered]);

  return (
    <div
      ref={box}
      role="group"
      aria-label="Suggested checks"
      className="flex flex-col gap-1.5 rounded-lg bg-emerald-50 p-2 dark:bg-emerald-950/40"
    >
      <span className="px-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        {offered.from === 'change' ? 'The page changed. What must be true?' : 'What must be true of it?'}
      </span>
      <ul className="flex flex-col gap-1">
        {offered.checks.map(check => (
          <OfferedCheck
            key={JSON.stringify(check)}
            check={check}
            nameOf={nameOf}
            onAccept={onAccept}
            onPoint={onPoint}
          />
        ))}
      </ul>
    </div>
  );
};

export default OfferedChecks;
