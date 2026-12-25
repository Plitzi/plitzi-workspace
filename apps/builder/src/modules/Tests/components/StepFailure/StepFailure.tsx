import { capitalized } from '../../helpers';

export type StepFailureProps = {
  /** What the step wanted of the page, in words; none for something done, which wants only to be done. */
  expected?: string;
  /** What the page answered. */
  found: string;
};

/** Why a step failed, as a person compares it: what was expected and what was found. */
const StepFailure = ({ expected, found }: StepFailureProps) => (
  <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
    {expected && (
      <>
        <dt className="text-ui-fg-subtle">Expected</dt>
        <dd className="text-ui-fg break-words">{expected}</dd>
      </>
    )}
    <dt className="text-ui-fg-subtle">Found</dt>
    <dd className="font-medium break-words text-red-700 dark:text-red-400">{capitalized(found)}</dd>
  </dl>
);

export default StepFailure;
