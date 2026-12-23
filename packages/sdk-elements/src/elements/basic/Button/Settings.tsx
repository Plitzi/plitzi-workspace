import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import IconField from '../../../components/IconField';

import type { ChangeEvent } from 'react';

type SettingsProps = {
  content?: string;
  contentPlacement?: 'before' | 'after' | 'elements';
  icon?: string;
  iconPlacement?: 'before' | 'after';
  subType?: 'button' | 'reset' | 'submit';
  disabled?: boolean;
  title?: string;
  label?: string;
  onUpdate?: (key: string, value: string | number | boolean) => void;
};

const Settings = ({
  content = '',
  contentPlacement = 'after',
  icon = '',
  iconPlacement = 'before',
  subType = 'button',
  disabled = false,
  title = '',
  label = '',
  onUpdate
}: SettingsProps) => {
  const handleChangeContent = useCallback((value: string) => onUpdate?.('content', value), [onUpdate]);

  const handleChangeContentPlacement = useCallback(
    (value: string) => onUpdate?.('contentPlacement', value),
    [onUpdate]
  );

  const handleChangeSubType = useCallback((value: string) => onUpdate?.('subType', value), [onUpdate]);

  const handleChangeTitle = useCallback((value: string) => onUpdate?.('title', value), [onUpdate]);

  const handleChangeLabel = useCallback((value: string) => onUpdate?.('label', value), [onUpdate]);

  const handleChangeDisabled = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('disabled', e.target.checked),
    [onUpdate]
  );

  return (
    <div className="flex h-full flex-col gap-4 py-2">
      <Input value={content} label="Content" onChange={handleChangeContent} size="xs" />
      <Input
        value={title}
        label="Tooltip"
        placeholder="What the button does, for an icon-only one"
        onChange={handleChangeTitle}
        size="xs"
      />
      <Input
        value={label}
        label="Accessible name"
        placeholder="When its words do not say what it does"
        onChange={handleChangeLabel}
        size="xs"
      />
      <Select value={contentPlacement} label="Its words go" onChange={handleChangeContentPlacement} size="xs">
        <option value="before">Before what is inside</option>
        <option value="after">After what is inside</option>
        <option value="elements">Nowhere: only what is inside</option>
      </Select>
      <Select value={subType} label="Button type" onChange={handleChangeSubType} size="xs">
        <option value="button">Button</option>
        <option value="submit">Submit</option>
        <option value="reset">Reset</option>
      </Select>
      <Checkbox checked={disabled} label="Disabled" onChange={handleChangeDisabled} size="xs" />
      <IconField icon={icon} iconPlacement={iconPlacement} onUpdate={onUpdate} />
    </div>
  );
};

export default Settings;
