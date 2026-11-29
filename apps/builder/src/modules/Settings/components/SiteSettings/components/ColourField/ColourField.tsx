import Input from '@plitzi/plitzi-ui/Input';

export type ColourFieldProps = {
  name: string;
  /** For a reader: which scheme's colour this is. */
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
};

/** A colour typed as CSS writes it, beside a swatch of it — empty, the swatch says nothing is set. */
const ColourField = ({ name, label, value, placeholder, onChange }: ColourFieldProps) => (
  <div className="flex min-w-0 grow basis-0 items-center gap-2">
    <span
      aria-hidden="true"
      className="border-ui-line-strong size-6 shrink-0 rounded-md border bg-[repeating-conic-gradient(var(--color-ui-hover)_0_25%,transparent_0_50%)] bg-size-[8px_8px]"
    >
      {value !== '' && <span className="block size-full rounded-[5px]" style={{ background: value }} />}
    </span>
    <Input size="sm" name={name} aria-label={label} placeholder={placeholder} value={value} onChange={onChange} />
  </div>
);

export default ColourField;
