import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, use, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { pageAccessOf } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';

/**
 * The pages that ask who is visiting — each says it in its own settings — and what a visitor who may not see one is
 * shown instead. Saved to the draft as it changes.
 */
const WithheldPage = () => {
  const [[flat, pageIds, withheldSaved]] = useBuilderStore([
    'schema.flat',
    'schema.pages',
    'schema.settings.withheldPage'
  ]);
  const { eventBridge } = use(EventBridgeContext);
  const [withheld, setWithheld] = useState(withheldSaved ?? '');
  const pages = pageIds.filter(id => Object.hasOwn(flat, id));
  // A page with an access of its own would be withheld from the very visitor it is drawn for: never offered.
  const openPages = pages.filter(id => pageAccessOf(flat[id].attributes) === undefined);
  const guarded = pages.filter(id => pageAccessOf(flat[id].attributes) !== undefined);

  const handleChange = useCallback(
    (value: string) => {
      setWithheld(value);
      void eventBridge.emit('main', 'schemaUpdateSettings', value === '' ? undefined : value, 'withheldPage');
    },
    [eventBridge]
  );

  return (
    <ViewSection
      id="guarded-pages"
      title={
        guarded.length === 0
          ? 'No page needs a signed-in visitor'
          : `${String(guarded.length)} page${guarded.length === 1 ? ' needs' : 's need'} a signed-in visitor`
      }
      description={
        guarded.length === 0
          ? 'Choose who can see a page in its own settings, under Access.'
          : `${guarded
              .slice(0, 4)
              .map(id => flat[id].definition.label)
              .join(', ')}${guarded.length > 4 ? '…' : ''}. Change this in each page’s settings, under Access.`
      }
      rows
    >
      <SettingRow
        label="Page for visitors without access"
        description="Shown inside the page’s layout, with the same 401 or 403. Saved as you change it."
        htmlFor="withheldPage"
      >
        <Select size="sm" id="withheldPage" name="withheldPage" value={withheld} onChange={handleChange}>
          <option value="">Plitzi’s own page</option>
          {openPages.map(id => (
            <option key={id} value={id}>
              {flat[id].definition.label}
            </option>
          ))}
        </Select>
      </SettingRow>
    </ViewSection>
  );
};

export default WithheldPage;
