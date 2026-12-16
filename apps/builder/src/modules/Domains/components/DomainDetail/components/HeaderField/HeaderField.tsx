import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback } from 'react';

import type { HeaderRow } from '../../../../security';

export type HeaderFieldProps = {
  row: HeaderRow;
  onChange: (row: HeaderRow) => void;
  onRemove: (id: number) => void;
};

/** One header of the domain's own: its name and its value, and the way to take it off. */
const HeaderField = ({ row, onChange, onRemove }: HeaderFieldProps) => {
  const handleName = useCallback((name: string) => onChange({ ...row, name }), [onChange, row]);

  const handleValue = useCallback((value: string) => onChange({ ...row, value }), [onChange, row]);

  const handleRemove = useCallback(() => onRemove(row.id), [onRemove, row.id]);

  return (
    <li className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-2 px-5 py-2.5">
      <Input
        size="sm"
        name={`header-name-${String(row.id)}`}
        aria-label="Header name"
        placeholder="X-Robots-Tag"
        value={row.name}
        onChange={handleName}
      />
      <Input
        size="sm"
        name={`header-value-${String(row.id)}`}
        aria-label={row.name ? `Value of ${row.name}` : 'Header value'}
        placeholder="noindex"
        value={row.value}
        onChange={handleValue}
      />
      <Button size="xs" intent="secondary" aria-label={`Remove ${row.name || 'this header'}`} onClick={handleRemove}>
        <i className="fa-solid fa-xmark" aria-hidden />
      </Button>
    </li>
  );
};

export default HeaderField;
