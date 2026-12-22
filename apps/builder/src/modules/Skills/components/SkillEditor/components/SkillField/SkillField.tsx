import TextArea from '@plitzi/plitzi-ui/TextArea';
import clsx from 'clsx';

import { blanksIn } from '../../../../skillParts';
import SkillBlanks, { BLANKS_BOX } from '../SkillBlanks';

export type SkillFieldProps = {
  id: string;
  label: string;
  /** What a good answer holds, said before it is written. */
  hint: string;
  placeholder: string;
  rows: number;
  optional?: boolean;
  value: string;
  onChange: (value: string) => void;
};

/**
 * One question of a skill: what it asks, what makes a good answer, and the answer — marked where it is written while
 * something in it is still in brackets.
 */
const SkillField = ({ id, label, hint, placeholder, rows, optional = false, value, onChange }: SkillFieldProps) => {
  const blanks = blanksIn(value);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2">
        <label htmlFor={id} className="text-ui-fg text-sm font-medium">
          {label}
        </label>
        {optional && <span className="text-ui-fg-subtle text-xs">Optional</span>}
      </div>
      <p id={`${id}-hint`} className="text-ui-fg-subtle text-xs leading-relaxed">
        {hint}
      </p>
      <TextArea
        size="sm"
        id={id}
        name={id}
        aria-describedby={clsx(`${id}-hint`, blanks.length > 0 && `${id}-blanks`)}
        className={blanks.length > 0 ? BLANKS_BOX : undefined}
        placeholder={placeholder}
        rows={rows}
        value={value}
        onChange={onChange}
      />
      <SkillBlanks id={`${id}-blanks`} blanks={blanks} />
    </div>
  );
};

export default SkillField;
