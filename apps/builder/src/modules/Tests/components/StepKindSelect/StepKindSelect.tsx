import Select from '@plitzi/plitzi-ui/Select';

import { kindGroups, STEP_KINDS } from '../../helpers';

import type { SelectProps } from '@plitzi/plitzi-ui/Select';

export type StepKindSelectProps = Pick<SelectProps, 'label' | 'size' | 'name' | 'value'> & {
  'aria-label'?: string;
  /** Said first, with nothing chosen: "Add a step…". */
  placeholder?: string;
  onChange: (kind: string) => void;
};

/** What a step may be: what a visitor does, what must hold of the page, and what few tests need — each apart. */
const StepKindSelect = ({ placeholder, ...select }: StepKindSelectProps) => (
  <Select {...select}>
    {placeholder && <option value="">{placeholder}</option>}
    {kindGroups(STEP_KINDS).map(({ group, kinds }) => (
      <optgroup key={group} label={group}>
        {kinds.map(([kind, { label }]) => (
          <option key={kind} value={kind}>
            {label}
          </option>
        ))}
      </optgroup>
    ))}
  </Select>
);

export default StepKindSelect;
