import TextArea from '@plitzi/plitzi-ui/TextArea';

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

/** One question of a skill: what it asks, what makes a good answer, and the answer. */
const SkillField = ({ id, label, hint, placeholder, rows, optional = false, value, onChange }: SkillFieldProps) => (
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
      aria-describedby={`${id}-hint`}
      placeholder={placeholder}
      rows={rows}
      value={value}
      onChange={onChange}
    />
  </div>
);

export default SkillField;
