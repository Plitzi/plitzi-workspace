import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { useCallback } from 'react';

import { authoringCodeEntry, describeSketchProblem } from '@plitzi/sdk-authoring';

import type { SketchIssue } from '@plitzi/sdk-shared/sketch';

export type ProblemRowProps = {
  problem: SketchIssue;
  /** The layer or object it is on, when the list is a page's: named, and a click from being selected. */
  where?: { id: string; label: string };
  /** A check of how it reads or converts may be broken on purpose; what it is made of may not. */
  canIntend: boolean;
  onIntend: (problem: SketchIssue) => void;
  onShow: (nodeId: string) => void;
};

/**
 * One thing that reads wrong, as a card: where, what it means and how to fix it, in the words of its code's row —
 * the line with its code and ids, as an agent reads it, in its title — or that it is so on purpose, and why.
 */
const ProblemRow = ({ problem, where, canIntend, onIntend, onShow }: ProblemRowProps) => {
  const entry = authoringCodeEntry(problem.code);
  const handleIntend = useCallback(() => onIntend(problem), [onIntend, problem]);

  const handleShow = useCallback(() => {
    if (where) {
      onShow(where.id);
    }
  }, [onShow, where]);

  return (
    <li
      className="border-ui-line flex flex-col gap-1.5 rounded-lg border p-2.5 text-xs"
      title={describeSketchProblem(problem)}
    >
      <div className="flex items-start gap-2">
        <i
          className={clsx('fa-solid mt-0.5 text-[11px]', {
            'fa-check text-ui-fg-subtle': problem.intended,
            'fa-triangle-exclamation text-amber-500': !problem.intended
          })}
          aria-hidden
        />
        <span className="flex min-w-0 grow flex-col gap-1">
          {where && (
            <button
              type="button"
              className="text-ui-fg hover:text-primary-700 dark:hover:text-primary-300 cursor-pointer truncate text-left font-semibold"
              title="Select it"
              onClick={handleShow}
            >
              {where.label}
            </button>
          )}
          <span className="text-ui-fg leading-snug first-letter:uppercase">{entry?.means ?? problem.message}</span>
          {entry?.fix && !problem.intended && (
            <span className="text-ui-fg-subtle leading-snug">
              <span className="font-semibold">To fix: </span>
              {entry.fix}
            </span>
          )}
          {problem.intended && <span className="text-ui-fg-subtle">{`Intentional: ${problem.intended}`}</span>}
        </span>
      </div>
      {canIntend && !problem.intended && (
        <Button size="xs" intent="secondary" className="self-end" onClick={handleIntend}>
          It is intentional
        </Button>
      )}
    </li>
  );
};

export default ProblemRow;
