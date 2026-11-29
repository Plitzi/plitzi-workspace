import Select from '@plitzi/plitzi-ui/Select';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, use, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import NotificationsSettings from './components/NotificationsSettings';
import StateSettings from './components/StateSettings';

import type { ChangeEvent } from 'react';

/**
 * What few need and nobody needs first: how styles take a screen's width, how pages are sent, the page's state between
 * visits, the look of notifications, and the dev tools on the published site. Each saves to the draft as it changes.
 */
const AdvancedSettings = () => {
  const [[settings, styleMode, pageIds]] = useBuilderStore(['schema.settings', 'style.mode', 'schema.pages']);
  const { eventBridge } = use(EventBridgeContext);
  const [wholeDocument, setWholeDocument] = useState(Boolean(settings.wholeDocument));
  const [debugMode, setDebugMode] = useState(Boolean(settings.debugMode));

  const handleMode = useCallback(
    (value: string) => void eventBridge.emit('main', 'styleUpdateSettings', 'mode', value),
    [eventBridge]
  );

  const handleWholeDocument = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setWholeDocument(event.target.checked);
      // Left out rather than false: the setting's absence is the default, and the document says only what differs.
      void eventBridge.emit('main', 'schemaUpdateSettings', event.target.checked ? true : undefined, 'wholeDocument');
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
    <ViewPage
      narrow
      title="Advanced"
      description="What few sites need. Every one of these works as it is; change one when you know why."
    >
      <ViewSection id="building" title="Building" rows>
        <SettingRow
          label="Breakpoints start from"
          description="Which screen your styles are written for first, the others changing them. Switching it changes how the styles you have apply."
          htmlFor="styleMode"
        >
          <Select size="sm" id="styleMode" name="mode" value={styleMode} onChange={handleMode}>
            <option value="desktop-first">Desktop, then smaller</option>
            <option value="mobile-first">Phone, then larger</option>
          </Select>
        </SettingRow>
        <SettingRow
          label="Send every page with the first one"
          description={
            wholeDocument && pageIds.length > 1
              ? `Each visitor downloads all ${String(pageIds.length)} pages on arrival. Only for pages that read each other’s elements while they run.`
              : 'A visitor gets the page they open, and the others as they follow a link. Only for pages that read each other’s elements while they run.'
          }
          htmlFor="wholeDocument"
        >
          <div className="flex justify-end">
            <Switch
              id="wholeDocument"
              name="wholeDocument"
              size="sm"
              checked={wholeDocument}
              onChange={handleWholeDocument}
            />
          </div>
        </SettingRow>
      </ViewSection>
      <StateSettings />
      <NotificationsSettings />
      <ViewSection id="debugging" title="Debugging" rows>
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
    </ViewPage>
  );
};

export default AdvancedSettings;
