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
 * visits and the look of notifications. Each saves to the draft as it changes; the dev tools for visitors are Security's.
 */
const AdvancedSettings = () => {
  const [[settings, styleMode, pageIds]] = useBuilderStore(['schema.settings', 'style.mode', 'schema.pages']);
  const { eventBridge } = use(EventBridgeContext);
  const [wholeDocument, setWholeDocument] = useState(Boolean(settings.wholeDocument));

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

  return (
    <ViewPage
      narrow
      title="Advanced"
      description="Settings that few sites need. The defaults work well, so only change one if you know why."
    >
      <ViewSection id="building" title="Building" rows>
        <SettingRow
          label="Breakpoints start from"
          description="The screen your styles are written for first. Other screens then change them. Switching this changes how your existing styles apply."
          htmlFor="styleMode"
        >
          <Select size="sm" id="styleMode" name="mode" value={styleMode} onChange={handleMode}>
            <option value="desktop-first">Desktop, then smaller screens</option>
            <option value="mobile-first">Phone, then larger screens</option>
          </Select>
        </SettingRow>
        <SettingRow
          label="Load every page at once"
          description={
            wholeDocument && pageIds.length > 1
              ? `Each visitor downloads all ${String(pageIds.length)} pages on arrival. Only needed if pages read each other’s elements while they run.`
              : 'Visitors get the page they open, and the others when they follow a link. Turn it on only if pages read each other’s elements while they run.'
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
    </ViewPage>
  );
};

export default AdvancedSettings;
