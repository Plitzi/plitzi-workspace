import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';

import useSettingsUpdate from '../../useSettingsUpdate';

import type { ThemeToggleProps } from './ThemeToggle';

type SettingsProps = Omit<ThemeToggleProps, 'ref' | 'className'> & {
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({
  subType = 'switch',
  lightLabel = 'Light',
  darkLabel = 'Dark',
  systemLabel = 'System',
  showSystem = false,
  onUpdate
}: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  return (
    <div className="flex h-full flex-col gap-4 py-2">
      <Select value={subType} label="Mode" onChange={update.text('subType')} size="xs">
        <option value="switch">Switch</option>
        <option value="segmented">Segmented</option>
      </Select>
      <Input size="xs" value={lightLabel} label="Light label" onChange={update.text('lightLabel')} />
      <Input size="xs" value={darkLabel} label="Dark label" onChange={update.text('darkLabel')} />
      {subType === 'segmented' && (
        <Checkbox size="xs" checked={showSystem} onChange={update.checked('showSystem')} label="Offer system" />
      )}
      {subType === 'segmented' && showSystem && (
        <Input size="xs" value={systemLabel} label="System label" onChange={update.text('systemLabel')} />
      )}
    </div>
  );
};

export default Settings;
