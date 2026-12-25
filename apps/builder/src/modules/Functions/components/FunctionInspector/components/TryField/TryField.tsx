import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import Switch from '@plitzi/plitzi-ui/Switch';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useId, useState } from 'react';

import { fieldText } from '../../../../helpers';

import type { FunctionTaskManifest } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

export type TryFieldProps = {
  name: string;
  param: FunctionTaskManifest['params'][string];
  value: unknown;
  onChange: (name: string, value: unknown) => void;
};

/** One param of a task, drawn as its step would draw it: a choice from its options, a switch, or text. */
const TryField = ({ name, param, value, onChange }: TryFieldProps) => {
  const label = param.label ?? name;
  const text = fieldText(value);
  const id = useId();
  // A list as it is being typed: read back from its items, the line or the comma just written was gone at once.
  const [typed, setTyped] = useState<string>();

  const handleText = useCallback((next: string) => onChange(name, next), [name, onChange]);

  const handleSwitch = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onChange(name, e.target.checked),
    [name, onChange]
  );

  const handleItems = useCallback(
    (next: string, separator: string) => {
      setTyped(next);
      onChange(
        name,
        next
          .split(separator)
          .map(item => item.trim())
          .filter(Boolean)
      );
    },
    [name, onChange]
  );

  // A list tried as written, a value a line: what the server reads it as.
  const handleList = useCallback((next: string) => handleItems(next, '\n'), [handleItems]);

  // Element ids, typed as ids are written: separated by commas.
  const handleIds = useCallback((next: string) => handleItems(next, ','), [handleItems]);

  return (
    <div className="flex flex-col gap-1">
      {param.type === 'select' && Array.isArray(param.options) && (
        <Select id={id} size="xs" label={label} value={text} onChange={handleText}>
          {/* With none chosen it says so: the first one shown as chosen was never what the run was given. */}
          {!param.options.some(option => option.value === text) && (
            <option value={text}>{text || 'None chosen'}</option>
          )}
          {param.options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
      {param.type === 'boolean' && (
        <Switch id={id} size="xs" label={label} checked={value === true} onChange={handleSwitch} />
      )}
      {/* A number too: written as text, the server hands the task the number. */}
      {(param.type === 'text' || param.type === 'number' || param.type === 'codemirror-text') && (
        <Input id={id} size="xs" label={label} value={text} onChange={handleText} />
      )}
      {(param.type === 'textarea' || param.type === 'codemirror-json') && (
        <TextArea className="w-full font-mono" id={id} size="xs" label={label} value={text} onChange={handleText} />
      )}
      {param.type === 'list' && (
        <TextArea
          className="w-full"
          id={id}
          size="xs"
          label={label}
          placeholder="One per line"
          value={typed ?? (Array.isArray(value) ? value.join('\n') : text)}
          onChange={handleList}
        />
      )}
      {param.type === 'elements' && (
        <Input
          id={id}
          size="xs"
          label={label}
          placeholder="element ids, separated by commas"
          value={typed ?? (Array.isArray(value) ? value.join(', ') : '')}
          onChange={handleIds}
        />
      )}
    </div>
  );
};

export default TryField;
