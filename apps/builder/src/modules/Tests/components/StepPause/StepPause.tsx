import Input from '@plitzi/plitzi-ui/Input';
import { use, useCallback } from 'react';

import TestStudioContext from '../../studio/TestStudioContext';

/** How long a play waits between two steps: the person's own, the same for one test and for all, changed mid-play too. */
const StepPause = () => {
  const { stepDelay, setStepDelay } = use(TestStudioContext);

  const handleChange = useCallback(
    (text: string) => {
      const ms = Number.parseInt(text, 10);
      if (Number.isFinite(ms)) {
        setStepDelay(ms);
      }
    },
    [setStepDelay]
  );

  return (
    <div
      className="text-ui-fg-muted flex items-center gap-2 text-xs"
      title="How long to wait between steps, so that you can follow them on the page. 0 plays them at once."
    >
      <span className="grow">Pause between steps</span>
      <span className="w-20 shrink-0">
        <Input
          size="xs"
          type="number"
          name="stepDelay"
          aria-label="Pause between steps, in milliseconds"
          min={0}
          step={50}
          value={String(stepDelay)}
          onChange={handleChange}
        />
      </span>
      <span aria-hidden>ms</span>
    </div>
  );
};

export default StepPause;
