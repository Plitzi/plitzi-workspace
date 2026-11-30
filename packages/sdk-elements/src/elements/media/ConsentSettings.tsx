import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';

import { CONSENT_LABELS, OPTIONAL_CONSENT_CATEGORIES } from '@plitzi/sdk-shared/consent';

import useSettingsUpdate from '../useSettingsUpdate';

import type { SettingsUpdate } from '../useSettingsUpdate';
import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';

export type ConsentSettingsProps = {
  consent?: OptionalConsentCategory | '';
  consentMessage?: string;
  consentAction?: string;
  onUpdate?: SettingsUpdate;
};

/**
 * What a frame or a video waits for before it loads: the kind of cookie the other site sets, as the site's cookie
 * banner asks about it — and the words it shows while it waits.
 */
const ConsentSettings = ({ consent = '', consentMessage = '', consentAction = '', onUpdate }: ConsentSettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  return (
    <div className="flex flex-col gap-4">
      <Select label="Cookies it sets" size="xs" value={consent} onChange={update.text('consent')}>
        <option value="">None — load it at once</option>
        {OPTIONAL_CONSENT_CATEGORIES.map(category => (
          <option key={category} value={category}>
            {CONSENT_LABELS[category]} — wait until the visitor allows it
          </option>
        ))}
      </Select>
      {consent && (
        <>
          <Input
            label="What it says while it waits"
            size="xs"
            placeholder={`This content sets ${CONSENT_LABELS[consent].toLowerCase()} cookies, which you have not allowed on this site.`}
            value={consentMessage}
            onChange={update.text('consentMessage')}
          />
          <Input
            label="Button"
            size="xs"
            placeholder="Allow and show"
            value={consentAction}
            onChange={update.text('consentAction')}
          />
        </>
      )}
      <span className="text-ui-fg-subtle text-xs">
        A YouTube player or a map sets marketing cookies. In the EU it may load only once the visitor allows them — in
        the site’s cookie banner, or with this button. The builder always shows it.
      </span>
    </div>
  );
};

export default ConsentSettings;
