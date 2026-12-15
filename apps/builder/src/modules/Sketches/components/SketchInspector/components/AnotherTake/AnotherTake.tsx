import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import { VARIATIONS } from '../../../../helpers/variations';

import type { SketchVariation } from '../../../../helpers/variations';

export type AnotherTakeProps = {
  /** Another take made beside the page — or why it cannot be. */
  onVary: (variation: SketchVariation) => string | undefined;
};

type TakeButtonProps = {
  id: SketchVariation;
  label: string;
  short: string;
  icon: string;
  what: string;
  onTake: (id: SketchVariation) => void;
};

const TakeButton = ({ id, label, short, icon, what, onTake }: TakeButtonProps) => {
  const handleClick = useCallback(() => onTake(id), [id, onTake]);

  return (
    <Button size="xs" intent="secondary" iconPlacement="before" aria-label={label} title={what} onClick={handleClick}>
      <Button.Icon icon={icon} />
      {short}
    </Button>
  );
};

/** Another take on the page, made beside it to compare: in another colour, or mirrored. */
const AnotherTake = ({ onVary }: AnotherTakeProps) => {
  const [refused, setRefused] = useState<string>();

  const handleTake = useCallback((id: SketchVariation) => setRefused(onVary(id)), [onVary]);

  return (
    <section aria-label="Another take" className="flex flex-col gap-1.5">
      <h4 className="text-ui-fg text-xs font-semibold">Another take</h4>
      <div className="grid grid-cols-3 gap-1">
        {VARIATIONS.map(variation => (
          <TakeButton key={variation.id} {...variation} onTake={handleTake} />
        ))}
      </div>
      {refused && (
        <p className="text-ui-fg-subtle text-xs" aria-live="polite">
          {refused}
        </p>
      )}
    </section>
  );
};

export default AnotherTake;
