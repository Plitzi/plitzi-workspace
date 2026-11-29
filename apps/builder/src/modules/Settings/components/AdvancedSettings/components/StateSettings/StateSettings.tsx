import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, use, useMemo, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import Disclosure from '@pmodules/App/components/Disclosure';
import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';

import { parseStateKeys, stateKeyProblems } from './helpers';

import type { StateKeySetting } from './helpers';
import type { ChangeEvent } from 'react';

/** Each list of keys: its words, and an example of what it takes. */
const KEY_FIELDS: { setting: StateKeySetting; label: string; description: string; placeholder: string }[] = [
  {
    setting: 'transientState',
    label: 'Never keep',
    description: 'What a visit uses and forgets — a filter, a step of a tour.',
    placeholder: 'filter, tourStep, panelOpen'
  },
  {
    setting: 'keptState',
    label: 'Keep only',
    description: 'The opposite: only these are kept. Say one of the two.',
    placeholder: 'dismissedNotice'
  },
  {
    setting: 'paintedState',
    label: 'Drawn on the server',
    description:
      'For what the first paint shows — the tool a toolbar shows, a name in an avatar. Kept in a cookie too, so a page arrives with them. Small values only.',
    placeholder: 'toolPick, name'
  },
  {
    setting: 'browserState',
    label: 'The browser’s, whoever signs in',
    description:
      'A choice made of the browser, not of a person — the cookie consent. The rest goes when somebody else signs in; these stay.',
    placeholder: 'consent'
  }
];

/** Whether the page's state outlives a visit, where, and which of its keys — with what the lists say of each other. */
const StateSettings = () => {
  const [[settings]] = useBuilderStore(['schema.settings']);
  const { eventBridge } = use(EventBridgeContext);
  const [keepState, setKeepState] = useState(Boolean(settings.keepState));
  const [stateStorage, setStateStorage] = useState(settings.stateStorage ?? 'localStorage');
  // Each field's own text, so a comma being typed is not normalised away under the cursor.
  const [texts, setTexts] = useState<Record<StateKeySetting, string>>({
    transientState: (settings.transientState ?? []).join(', '),
    keptState: (settings.keptState ?? []).join(', '),
    paintedState: (settings.paintedState ?? []).join(', '),
    browserState: (settings.browserState ?? []).join(', ')
  });
  const problems = stateKeyProblems(texts);
  const named = KEY_FIELDS.filter(field => parseStateKeys(texts[field.setting]).length > 0).length;

  const save = useCallback(
    (name: string, value: unknown) => void eventBridge.emit('main', 'schemaUpdateSettings', value, name),
    [eventBridge]
  );

  const handleKeep = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setKeepState(event.target.checked);
      save('stateStorage', undefined);
      save('keepState', event.target.checked);
    },
    [save]
  );

  const handleStorage = useCallback(
    (value: string) => {
      const next = value === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
      setStateStorage(next);
      save('stateStorage', next);
    },
    [save]
  );

  const handlers = useMemo(
    () =>
      Object.fromEntries(
        KEY_FIELDS.map(({ setting }) => [
          setting,
          (value: string) => {
            setTexts(state => ({ ...state, [setting]: value }));
            save(setting, parseStateKeys(value));
          }
        ])
      ) as Record<StateKeySetting, (value: string) => void>,
    [save]
  );

  return (
    <ViewSection id="state" title="State" rows>
      <SettingRow
        label="Keep the page’s state between visits"
        description="What Set State steps write stays when the page is opened again."
        htmlFor="keepState"
      >
        <div className="flex justify-end">
          <Switch id="keepState" name="keepState" size="sm" checked={keepState} onChange={handleKeep} />
        </div>
      </SettingRow>
      {keepState && (
        <SettingRow
          label="Kept"
          description="Across tabs and visits, or only while the tab stays open."
          htmlFor="stateStorage"
        >
          <Select size="sm" id="stateStorage" name="stateStorage" value={stateStorage} onChange={handleStorage}>
            <option value="localStorage">Across visits</option>
            <option value="sessionStorage">While the tab stays open</option>
          </Select>
        </SettingRow>
      )}
      {keepState && (
        <Disclosure
          label="Which keys"
          summary={named === 0 ? 'Every key' : `${String(named)} list${named === 1 ? '' : 's'} named`}
        >
          {KEY_FIELDS.map(field => (
            <SettingRow key={field.setting} label={field.label} description={field.description} htmlFor={field.setting}>
              <Input
                size="sm"
                id={field.setting}
                name={field.setting}
                placeholder={field.placeholder}
                value={texts[field.setting]}
                onChange={handlers[field.setting]}
              />
            </SettingRow>
          ))}
        </Disclosure>
      )}
      {keepState && problems.length > 0 && (
        <div className="flex flex-col gap-2 px-5 py-4">
          {problems.map(problem => (
            <Notice key={problem} tone="caution">
              {problem}
            </Notice>
          ))}
        </div>
      )}
    </ViewSection>
  );
};

export default StateSettings;
