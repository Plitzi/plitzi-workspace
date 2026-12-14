import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import { VARIATIONS } from '../../../../../../helpers/variations';

import type { SketchVariation } from '../../../../../../helpers/variations';

export type AnotherTakeProps = {
  /** Another take made beside the page — or why it cannot be. */
  onVary: (variation: SketchVariation) => string | undefined;
  /** The page has its ground and words swapped: light ↔ dark is pressed. */
  swapped: boolean;
};

type TakeButtonProps = {
  id: SketchVariation;
  label: string;
  what: string;
  pressed?: boolean;
  onTake: (id: SketchVariation) => void;
};

const TakeButton = ({ id, label, what, pressed, onTake }: TakeButtonProps) => {
  const handleClick = useCallback(() => onTake(id), [id, onTake]);

  return (
    <Button
      size="xs"
      intent={pressed ? 'primary' : 'secondary'}
      title={what}
      aria-pressed={pressed}
      onClick={handleClick}
    >
      {label}
    </Button>
  );
};

/** Another take on the page: a copy beside it in another colour or mirrored, or light ↔ dark on the page itself. */
const AnotherTake = ({ onVary, swapped }: AnotherTakeProps) => {
  const [refused, setRefused] = useState<string>();

  const handleTake = useCallback((id: SketchVariation) => setRefused(onVary(id)), [onVary]);

  return (
    <section aria-label="Another take" className="flex flex-col gap-1.5">
      <h4 className="text-ui-fg text-xs font-semibold">Another take</h4>
      <div className="flex flex-wrap gap-1">
        {VARIATIONS.map(variation => (
          <TakeButton
            key={variation.id}
            {...variation}
            pressed={variation.id === 'inverted' && swapped}
            onTake={handleTake}
          />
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
