import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import { FRAME_FEATURE_LABELS, FRAME_FEATURES, frameFeaturesOf } from '@plitzi/sdk-shared/frames';

import useSettingsUpdate from '../../useSettingsUpdate';
import ConsentSettings from '../ConsentSettings';
import FeatureCheckbox from './components/FeatureCheckbox';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import type { FrameFeature } from '@plitzi/sdk-shared/frames';

type SettingsProps = {
  src?: string;
  title?: string;
  loading?: 'lazy' | 'eager';
  allow?: string;
  sandbox?: string;
  consent?: OptionalConsentCategory | '';
  consentMessage?: string;
  consentAction?: string;
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({
  src = '',
  title = '',
  loading = 'lazy',
  allow = '',
  sandbox = '',
  consent = '',
  consentMessage = '',
  consentAction = '',
  onUpdate
}: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);
  // Only what a frame may be given is offered: what else the field held is not, and is dropped once one is ticked.
  const { kept } = frameFeaturesOf(allow);

  const handleToggle = useCallback(
    (feature: FrameFeature, on: boolean) =>
      onUpdate?.('allow', FRAME_FEATURES.filter(each => (each === feature ? on : kept.includes(each))).join('; ')),
    [kept, onUpdate]
  );

  return (
    <div className="flex h-full flex-col gap-4 py-2">
      <Input size="xs" value={src} label="URL" placeholder="https://…" onChange={update.text('src')} />
      <Input size="xs" value={title} label="Title" placeholder="What the frame shows" onChange={update.text('title')} />
      <Select size="xs" label="Loading" value={loading} onChange={update.text('loading')}>
        <option value="lazy">When it is about to be seen</option>
        <option value="eager">With the page</option>
      </Select>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-ui-fg-muted mb-1 text-xs">What the page inside may use</legend>
        {FRAME_FEATURES.map(feature => (
          <FeatureCheckbox
            key={feature}
            feature={feature}
            label={FRAME_FEATURE_LABELS[feature]}
            checked={kept.includes(feature)}
            onToggle={handleToggle}
          />
        ))}
      </fieldset>
      <Input
        size="xs"
        value={sandbox}
        label="Sandbox"
        placeholder="allow-scripts allow-same-origin"
        onChange={update.text('sandbox')}
      />
      <ConsentSettings
        consent={consent}
        consentMessage={consentMessage}
        consentAction={consentAction}
        onUpdate={onUpdate}
      />
    </div>
  );
};

export default Settings;
