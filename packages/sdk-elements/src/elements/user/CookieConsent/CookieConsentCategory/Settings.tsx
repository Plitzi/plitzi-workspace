import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';

import { CONSENT_CATEGORIES, CONSENT_DESCRIPTIONS, CONSENT_LABELS } from '@plitzi/sdk-shared/consent';

import useSettingsUpdate from '../../../useSettingsUpdate';

import type { ConsentCategory } from '@plitzi/sdk-shared/consent';

type SettingsProps = {
  category?: ConsentCategory;
  label?: string;
  description?: string;
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

/** One category of a cookie banner: which, and the words it is shown with. */
const Settings = ({ category = 'analytics', label = '', description = '', onUpdate }: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  return (
    <div className="flex flex-col gap-4 py-2">
      <Select label="Category" size="xs" value={category} onChange={update.text('category')}>
        {CONSENT_CATEGORIES.map(each => (
          <option key={each} value={each}>
            {CONSENT_LABELS[each]}
          </option>
        ))}
      </Select>
      <Input
        label="Name"
        size="xs"
        placeholder={CONSENT_LABELS[category]}
        value={label}
        onChange={update.text('label')}
      />
      <Input
        label="What its cookies are for"
        size="xs"
        placeholder={CONSENT_DESCRIPTIONS[category]}
        value={description}
        onChange={update.text('description')}
      />
      <span className="text-ui-fg-subtle text-xs">
        Necessary is shown ticked and cannot be unticked. A category the banner does not ask about is not shown.
      </span>
    </div>
  );
};

export default Settings;
