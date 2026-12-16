import Input from '@plitzi/plitzi-ui/Input';
import { useCallback } from 'react';

import type { DeployProviderField } from '@plitzi/sdk-shared';

export type ProviderFieldProps = {
  field: Pick<DeployProviderField, 'key' | 'label' | 'required' | 'example' | 'hint'>;
  value: string;
  onChange: (key: string, value: string) => void;
};

/** One setting of a domain's provider, as the platform declares it: its label, an example and its hint. */
const ProviderField = ({ field, value, onChange }: ProviderFieldProps) => {
  const handleChange = useCallback((next: string) => onChange(field.key, next), [field.key, onChange]);

  return (
    <div className="flex flex-col gap-1">
      <Input
        size="sm"
        name={field.key}
        label={field.required ? field.label : `${field.label} (optional)`}
        placeholder={field.example}
        value={value}
        onChange={handleChange}
      />
      {field.hint && <span className="text-ui-fg-subtle text-xs">{field.hint}</span>}
    </div>
  );
};

export default ProviderField;
