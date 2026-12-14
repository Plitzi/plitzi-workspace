import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import { describeSketchProblem } from '@plitzi/sdk-authoring';

import type { SketchIssue } from '@plitzi/sdk-shared/sketch';

export type ProblemRowProps = {
  problem: SketchIssue;
  /** A check of how it reads or converts may be broken on purpose; what it is made of may not. */
  canIntend: boolean;
  onIntend: (problem: SketchIssue) => void;
};

/** What reads wrong on the selection, with its fix — marked on purpose when the person means it so. */
const ProblemRow = ({ problem, canIntend, onIntend }: ProblemRowProps) => {
  const handleIntend = useCallback(() => onIntend(problem), [onIntend, problem]);

  return (
    <li className="text-ui-fg-muted flex flex-col gap-1 text-xs">
      <span>{describeSketchProblem(problem)}</span>
      {problem.intended && <span className="text-ui-fg-subtle">{`On purpose: ${problem.intended}`}</span>}
      {canIntend && !problem.intended && (
        <Button size="xs" intent="secondary" className="self-start" onClick={handleIntend}>
          On purpose
        </Button>
      )}
    </li>
  );
};

export default ProblemRow;
