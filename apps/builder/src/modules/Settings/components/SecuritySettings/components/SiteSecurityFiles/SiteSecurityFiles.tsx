import Switch from '@plitzi/plitzi-ui/Switch';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { use, useCallback, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';

import type { ChangeEvent } from 'react';

/**
 * What of security the site's document says, published with it: where a flaw is reported (`security.txt`) and whether
 * visitors may open the dev tools. Saved to the draft as it changes, as the rest of Settings is.
 */
const SiteSecurityFiles = () => {
  const [[settings]] = useBuilderStore(['schema.settings']);
  const { eventBridge } = use(EventBridgeContext);
  const [securityTxt, setSecurityTxt] = useState(settings.securityTxt ?? '');
  const [debugMode, setDebugMode] = useState(Boolean(settings.debugMode));

  const handleSecurityTxt = useCallback(
    (value: string) => {
      setSecurityTxt(value);
      void eventBridge.emit('main', 'schemaUpdateSettings', value === '' ? undefined : value, 'securityTxt');
    },
    [eventBridge]
  );

  const handleDebugMode = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setDebugMode(event.target.checked);
      void eventBridge.emit('main', 'schemaUpdateSettings', event.target.checked, 'debugMode');
    },
    [eventBridge]
  );

  return (
    <ViewSection
      id="site-security"
      title="Reporting and debugging"
      rows
      footer={
        <span className="text-ui-fg-subtle text-xs">
          Saved to the draft as you change it; your next publish takes it live.
        </span>
      }
    >
      <SettingRow
        layout="stack"
        label="Where to report a flaw (security.txt)"
        description="Whoever finds a security flaw in the site writes to you here, at /.well-known/security.txt. Empty, that address answers that the site publishes none."
        htmlFor="securityTxt"
      >
        <TextArea
          size="sm"
          id="securityTxt"
          name="securityTxt"
          placeholder={'Contact: mailto:security@example.com\nExpires: 2027-12-31T23:00:00.000Z'}
          rows={3}
          value={securityTxt}
          onChange={handleSecurityTxt}
        />
      </SettingRow>
      <SettingRow
        label="Dev tools on the published site"
        description="Anyone who opens your site — its plitzi.app address, or a domain of yours — can then open them with Shift+F12 and read its elements, state and interactions. Switch it off when you are done."
        htmlFor="debugMode"
      >
        <div className="flex justify-end">
          <Switch id="debugMode" name="debugMode" size="sm" checked={debugMode} onChange={handleDebugMode} />
        </div>
      </SettingRow>
    </ViewSection>
  );
};

export default SiteSecurityFiles;
