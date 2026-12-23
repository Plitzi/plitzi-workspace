import { useCallback } from 'react';

import CategoryOption from '../CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OtherRuleProps = {
  property: string;
  value: StyleValue;
  onChange: (property: string) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
  onRemove: (property: string) => void;
};

/** A property of the frame past its main ones: its value as written, and a way to take it away. */
const OtherRule = ({ property, value, onChange, onRemove }: OtherRuleProps) => {
  const handleRemove = useCallback(() => onRemove(property), [onRemove, property]);

  return (
    <div className="flex items-end gap-1">
      <div className="min-w-0 grow">
        <CategoryOption label={property} type="input" value={value} onChange={onChange(property)} />
      </div>
      <button
        type="button"
        className="text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-sm"
        title={`Remove ${property} from this frame`}
        aria-label={`Remove ${property} from this frame`}
        onClick={handleRemove}
      >
        <i className="fa-solid fa-xmark text-xs" aria-hidden />
      </button>
    </div>
  );
};

export default OtherRule;
