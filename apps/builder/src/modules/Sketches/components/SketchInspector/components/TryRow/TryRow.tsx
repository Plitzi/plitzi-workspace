import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback } from 'react';

export type TryRowProps = {
  token: string;
  value: string;
  onChange: (token: string, value: string | null) => void;
  onDone: () => void;
};

/** A token of the space given another value on this page only: changed, or tried no more. */
const TryRow = ({ token, value, onChange, onDone }: TryRowProps) => {
  const handleChange = useCallback((next: string) => onChange(token, next), [onChange, token]);

  const handleRemove = useCallback(() => onChange(token, null), [onChange, token]);

  return (
    <li className="flex items-end gap-2">
      <Input size="xs" label={token} value={value} onChange={handleChange} onBlur={onDone} />
      <Button size="xs" intent="secondary" aria-label={`Stop trying ${token}`} onClick={handleRemove}>
        <Button.Icon icon="fa-solid fa-xmark" />
      </Button>
    </li>
  );
};

export default TryRow;
