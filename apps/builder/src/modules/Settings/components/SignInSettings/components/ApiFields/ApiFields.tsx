import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useMemo } from 'react';

import Disclosure from '@pmodules/App/components/Disclosure';
import SettingRow from '@pmodules/App/components/SettingRow';

import { API_ADDRESSES, API_PATHS, API_SETTINGS } from '../../helpers';

import type { ApiField, ApiSetting, SessionGate } from '../../helpers';

export type ApiFieldsProps = {
  values: Record<ApiSetting, string>;
  sessionGate: SessionGate;
  sessionRevalidateSeconds: string;
  onChange: (setting: ApiSetting, value: string) => void;
  onSessionGate: (value: string) => void;
  onSessionRevalidate: (value: string) => void;
};

/** One field of the API's, as a row: its words on the left, the address or the path on the right. */
const fieldRow = (field: ApiField, value: string, onChange: (value: string) => void) => (
  <SettingRow key={field.setting} label={field.label} description={field.description} htmlFor={field.setting}>
    <Input
      size="sm"
      id={field.setting}
      name={field.setting}
      placeholder={field.placeholder}
      value={value}
      onChange={onChange}
    />
  </SettingRow>
);

/**
 * Your own API, as the site asks it: its addresses first — the three it cannot do without at the top — then, folded,
 * where each value is in its answer (most APIs answer the defaults) and how the session is checked.
 */
const ApiFields = ({
  values,
  sessionGate,
  sessionRevalidateSeconds,
  onChange,
  onSessionGate,
  onSessionRevalidate
}: ApiFieldsProps) => {
  const handlers = useMemo(
    () =>
      Object.fromEntries(API_SETTINGS.map(setting => [setting, (value: string) => onChange(setting, value)])) as Record<
        ApiSetting,
        (value: string) => void
      >,
    [onChange]
  );
  const pathsSet = API_PATHS.filter(field => values[field.setting] !== '').length;

  return (
    <>
      {API_ADDRESSES.map(field => fieldRow(field, values[field.setting], handlers[field.setting]))}
      <Disclosure
        label="Where each value is in your API’s answer"
        summary={pathsSet === 0 ? 'The usual names' : `${String(pathsSet)} named`}
      >
        {API_PATHS.map(field => fieldRow(field, values[field.setting], handlers[field.setting]))}
      </Disclosure>
      <Disclosure
        label="Checking the session"
        summary={sessionGate === 'strict' ? 'Waits for your API' : 'Draws first, checks behind'}
      >
        <SettingRow
          label="Pages that need a session"
          description="Drawn from the session the browser holds while it is checked, or only once your API answers."
          htmlFor="sessionGate"
        >
          <Select size="sm" id="sessionGate" name="sessionGate" value={sessionGate} onChange={onSessionGate}>
            <option value="optimistic">Draw first, check behind</option>
            <option value="strict">Wait for your API</option>
          </Select>
        </SettingRow>
        <SettingRow
          label="Check again after"
          description="Seconds between checks while a page stays open. 300 when left empty."
          htmlFor="sessionRevalidateSeconds"
        >
          <Input
            size="sm"
            type="number"
            id="sessionRevalidateSeconds"
            name="sessionRevalidateSeconds"
            placeholder="300"
            value={sessionRevalidateSeconds}
            onChange={onSessionRevalidate}
          />
        </SettingRow>
        {fieldRow(
          {
            setting: 'sessionHintCookie',
            label: 'Session hint cookie',
            description:
              'Optional — a readable cookie your API sets beside its session (expiry.refreshExpiry, in seconds): pages know who is signed in without asking.',
            placeholder: 'session_hint'
          },
          values.sessionHintCookie,
          handlers.sessionHintCookie
        )}
      </Disclosure>
    </>
  );
};

export default ApiFields;
