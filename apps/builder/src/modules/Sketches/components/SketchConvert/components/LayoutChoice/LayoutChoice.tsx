import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { LAYOUT_CHOICES, isLayoutChoice } from '../../../../helpers/convert';

import type { SketchLayout } from '@plitzi/sdk-authoring';

export type LayoutChoiceProps = {
  id: string;
  label: string;
  value: SketchLayout | 'found';
  /** Kept positioned as found: it will not adapt to a phone. */
  positioned: boolean;
  onChange: (id: string, value: SketchLayout | 'found') => void;
};

/** How one free layer places what it holds once converted: as the rules found it, or as the person says. */
const LayoutChoice = ({ id, label, value, positioned, onChange }: LayoutChoiceProps) => {
  const handleChange = useCallback(
    (next: string) => {
      if (isLayoutChoice(next)) {
        onChange(id, next);
      }
    },
    [id, onChange]
  );

  return (
    <li className="flex flex-col gap-0.5">
      <Select size="xs" label={label} value={value} onChange={handleChange}>
        {LAYOUT_CHOICES.map(choice => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </Select>
      {positioned && (
        <span className="text-xs text-amber-700 dark:text-amber-300">
          Fixed positions: it will not adapt to a phone
        </span>
      )}
    </li>
  );
};

export default LayoutChoice;
