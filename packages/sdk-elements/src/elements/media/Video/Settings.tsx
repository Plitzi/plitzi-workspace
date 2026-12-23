import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Select from '@plitzi/plitzi-ui/Select';

import { useSiteAddress } from '@plitzi/sdk-shared/react';

import AssetField from '../../../components/AssetField';
import useSettingsUpdate from '../../useSettingsUpdate';
import ConsentSettings from '../ConsentSettings';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';

type SettingsProps = {
  src?: string;
  poster?: string;
  autoPlay?: boolean;
  reducedMotion?: 'poster' | 'play';
  playsInline?: boolean;
  loop?: boolean;
  muted?: boolean;
  consent?: OptionalConsentCategory | '';
  consentMessage?: string;
  consentAction?: string;
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({
  src = '',
  poster = '',
  autoPlay = false,
  reducedMotion = 'poster',
  playsInline = false,
  loop = false,
  muted = true,
  consent = '',
  consentMessage = '',
  consentAction = '',
  onUpdate
}: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);
  const address = useSiteAddress(src);

  return (
    <div className="flex h-full flex-col gap-4 py-2">
      <div className="flex flex-col">
        <AssetField value={src} label="URL" kind="video" onChange={update.text('src')} />
        {src && (
          <div className="border-ui-line-strong relative mt-2 flex items-center justify-center rounded-sm border p-2">
            <div className="border-ui-line-strong bg-ui-panel absolute top-2 left-2 rounded-tl rounded-br border p-1 text-xs">
              Preview
            </div>
            <video className="h-full w-full rounded-sm" src={address} autoPlay playsInline loop muted>
              <track kind="captions" />
            </video>
          </div>
        )}
      </div>
      <AssetField
        value={poster}
        label="Poster"
        placeholder="A picture shown until its first frame"
        onChange={update.text('poster')}
      />
      <Checkbox checked={autoPlay} onChange={update.checked('autoPlay')} label="Autoplay" size="xs" />
      {autoPlay && (
        <Select
          label="For visitors who ask for less motion"
          size="xs"
          value={reducedMotion}
          onChange={update.text('reducedMotion')}
        >
          <option value="poster">Stays on its poster — what waits for its end goes on</option>
          <option value="play">Plays anyway — the video is the content</option>
        </Select>
      )}
      <Checkbox checked={playsInline} onChange={update.checked('playsInline')} label="Plays inline" size="xs" />
      <Checkbox label="Loop" checked={loop} onChange={update.checked('loop')} size="xs" />
      <Checkbox checked={muted} onChange={update.checked('muted')} label="Muted" size="xs" />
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
