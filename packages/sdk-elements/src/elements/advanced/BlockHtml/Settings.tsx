import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { CONSENT_LABELS, OPTIONAL_CONSENT_CATEGORIES } from '@plitzi/sdk-shared/consent';

import ElementAdvancedEditor from '../../../components/ElementAdvancedEditor';
import useSettingsUpdate from '../../useSettingsUpdate';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';

type SettingsProps = {
  content?: string;
  consent?: OptionalConsentCategory | '';
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({ content = '', consent = '', onUpdate }: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  const handleChangeContent = useCallback((value: string) => onUpdate?.('content', value), [onUpdate]);

  return (
    <div className="flex h-full flex-col gap-3">
      <Select label="Cookies its scripts set" size="xs" value={consent} onChange={update.text('consent')}>
        <option value="">None — run them at once</option>
        {OPTIONAL_CONSENT_CATEGORIES.map(category => (
          <option key={category} value={category}>
            {CONSENT_LABELS[category]} — wait until the visitor allows it
          </option>
        ))}
      </Select>
      <span className="text-ui-fg-subtle text-xs">
        Its scripts run once on the published page, never here. A domain whose Content-Security-Policy is enforced runs
        none.
      </span>
      <ElementAdvancedEditor className="grow" value={content} mode="html" onChange={handleChangeContent} />
    </div>
  );
};

export default Settings;
