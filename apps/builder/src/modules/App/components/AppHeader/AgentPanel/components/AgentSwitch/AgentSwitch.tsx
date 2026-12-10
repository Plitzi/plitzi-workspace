import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback } from 'react';

import type { ChangeEvent } from 'react';

export type AgentSwitchProps = {
  id: string;
  label: string;
  says: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** One of how the agent is shown here, on or off: what it is, what it does, and the switch — the whole row its label. */
const AgentSwitch = ({ id, label, says, checked, onChange }: AgentSwitchProps) => {
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.checked),
    [onChange]
  );

  return (
    <label htmlFor={id} className="border-ui-line flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5">
      <span className="flex min-w-0 grow flex-col gap-0.5">
        <span className="text-ui-fg text-xs font-semibold">{label}</span>
        <span className="text-ui-fg-subtle text-[11px] leading-snug">{says}</span>
      </span>
      <Switch id={id} name={id} size="sm" checked={checked} onChange={handleChange} />
    </label>
  );
};

export default AgentSwitch;
