import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback } from 'react';

import { CONSENT_DESCRIPTIONS, CONSENT_LABELS, OPTIONAL_CONSENT_CATEGORIES } from '@plitzi/sdk-shared/consent';

import useSettingsUpdate from '../../useSettingsUpdate';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import type { ChangeEvent } from 'react';

type SettingsProps = {
  categories?: OptionalConsentCategory[];
  label?: string;
  onUpdate?: (key: string, value: unknown) => void;
};

/** A cookie banner's settings: the categories the site asks about, and its name for a screen reader. */
const Settings = ({ categories = ['preferences', 'analytics', 'marketing'], label = '', onUpdate }: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  const toggle = useCallback(
    (category: OptionalConsentCategory) => (event: ChangeEvent<HTMLInputElement>) => {
      const on = event.target.checked;
      onUpdate?.(
        'categories',
        OPTIONAL_CONSENT_CATEGORIES.filter(each => (each === category ? on : categories.includes(each)))
      );
    },
    [categories, onUpdate]
  );

  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="flex flex-col gap-2">
        <span className="text-ui-fg text-xs font-medium">Cookies the site asks about</span>
        <Checkbox label="Necessary — always on, never asked" size="xs" checked disabled />
        {OPTIONAL_CONSENT_CATEGORIES.map(category => (
          <div key={category} className="flex flex-col gap-0.5">
            <Checkbox
              label={CONSENT_LABELS[category]}
              size="xs"
              checked={categories.includes(category)}
              onChange={toggle(category)}
            />
            <span className="text-ui-fg-subtle pl-6 text-xs">{CONSENT_DESCRIPTIONS[category]}</span>
          </div>
        ))}
        <span className="text-ui-fg-subtle text-xs">
          Only the ones the site sets cookies for. “Accept all” grants these and no other; an embed or a video waiting
          for one the banner does not ask about never loads.
        </span>
      </div>
      <Input label="Name for screen readers" size="xs" value={label} onChange={update.text('label')} />
      <span className="text-ui-fg-subtle text-xs">
        Shown until the visitor decides, then kept out of the page. A “Cookie settings” link anywhere brings it back:
        give it the step “Change cookie choices” of this banner.
      </span>
    </div>
  );
};

export default Settings;
