import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';

import useSettingsUpdate from '../../../useSettingsUpdate';

import type { ConsentAction } from '@plitzi/sdk-shared/consent';

type SettingsProps = {
  action?: ConsentAction;
  content?: string;
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const ACTIONS: { value: ConsentAction; label: string }[] = [
  { value: 'acceptAll', label: 'Accept all' },
  { value: 'rejectOptional', label: 'Only necessary' },
  { value: 'save', label: 'Save the ticked categories' },
  { value: 'settings', label: 'Show or hide the categories' }
];

/** A cookie banner's button: what it decides, and its words. */
const Settings = ({ action = 'acceptAll', content = '', onUpdate }: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  return (
    <div className="flex flex-col gap-4 py-2">
      <Select label="What it does" size="xs" value={action} onChange={update.text('action')}>
        {ACTIONS.map(each => (
          <option key={each.value} value={each.value}>
            {each.label}
          </option>
        ))}
      </Select>
      <Input label="Words" size="xs" value={content} onChange={update.text('content')} />
      <span className="text-ui-fg-subtle text-xs">
        Offer “Only necessary” as plainly as “Accept all”: the EU asks that refusing be as easy as accepting.
      </span>
    </div>
  );
};

export default Settings;
