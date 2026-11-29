import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import SaveBar from '@pmodules/App/components/SaveBar';
import SettingRow from '@pmodules/App/components/SettingRow';
import StatusBadge from '@pmodules/App/components/StatusBadge';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import StoreChoice from '../StoreChoice';

import type { StoreValue } from '../StoreChoice';
import type { SpaceTenancy } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

export type TenancyFormProps = {
  tenancy: SpaceTenancy;
  /** Called with what the server kept. */
  onSaved: (tenancy: SpaceTenancy) => void;
};

type Addressing = SpaceTenancy['addressing'][number];

const ADDRESSINGS: { value: Addressing; label: (host: string) => string }[] = [
  { value: 'path', label: host => `By path — ${host}/acme` },
  { value: 'subdomain', label: host => `By sub-domain — acme--${host}` },
  { value: 'domain', label: () => 'By a domain of its own — acme.com, once it is proven' }
];

const ENVIRONMENTS = [
  { value: '', label: 'The draft — what you see here' },
  { value: 'production', label: 'Production' },
  { value: 'staging', label: 'Staging' },
  { value: 'development', label: 'Development' }
];

/**
 * How the space serves its tenants: how a request names one, whether a request that names none is served, and which
 * version their addresses serve. Kept by the platform beside the space's domains, never in the document: it is read
 * before the document is.
 */
const TenancyForm = ({ tenancy, onSaved }: TenancyFormProps) => {
  const { mutate } = useBuilderNetwork();
  const [addressing, setAddressing] = useState<Addressing[]>(
    tenancy.addressing.length > 0 ? tenancy.addressing : ['path']
  );
  const [required, setRequired] = useState(tenancy.required);
  const [environment, setEnvironment] = useState(tenancy.servesEnvironment ?? '');
  const [revision, setRevision] = useState(tenancy.servesRevision === null ? '' : String(tenancy.servesRevision));
  const [where, setWhere] = useState<StoreValue>({ store: tenancy.store, credential: tenancy.credential });
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; text: string } | undefined>();

  const save = useCallback(
    async (enabled: boolean) => {
      const response = await mutate('SpaceSetTenancy', {
        enabled,
        addressing,
        required,
        servesEnvironment: environment || null,
        servesRevision: environment && revision ? Number(revision) : null,
        store: where.store,
        credential: where.credential
      });
      if (!response.success || !response.result) {
        setSaid({ tone: 'danger', text: messageOf(response.error, 'Nothing was saved.') });

        return;
      }

      setSaid({
        tone: 'success',
        text: enabled
          ? 'Saved: its tenants are served this way from the next request.'
          : 'This space serves no tenants now. They are kept, and served again when you turn this on.'
      });
      onSaved(response.result);
    },
    [addressing, environment, mutate, onSaved, required, revision, where]
  );

  const handleSave = useCallback(() => save(true), [save]);
  const handleTurnOff = useCallback(() => save(false), [save]);

  const handleAddressing = useCallback(
    (value: Addressing) => (event: ChangeEvent<HTMLInputElement>) =>
      setAddressing(current =>
        event.target.checked ? [...new Set([...current, value])] : current.filter(entry => entry !== value)
      ),
    []
  );

  const handleRequired = useCallback((event: ChangeEvent<HTMLInputElement>) => setRequired(event.target.checked), []);

  const dirty =
    !tenancy.enabled ||
    [...addressing].sort().join() !== [...tenancy.addressing].sort().join() ||
    required !== tenancy.required ||
    environment !== (tenancy.servesEnvironment ?? '') ||
    revision !== (tenancy.servesRevision === null ? '' : String(tenancy.servesRevision)) ||
    where.store !== tenancy.store ||
    where.credential !== tenancy.credential;

  return (
    <ViewSection
      id="tenancy"
      title="How they are reached"
      description="Kept beside the space’s domains: a request is read before the space is."
      rows
      actions={
        <>
          <StatusBadge tone={tenancy.enabled ? 'success' : 'neutral'}>{tenancy.enabled ? 'On' : 'Off'}</StatusBadge>
          {tenancy.enabled && (
            <Button size="xs" intent="secondary" onClick={handleTurnOff}>
              Turn off
            </Button>
          )}
        </>
      }
      footer={
        <SaveBar
          dirty={dirty}
          note={tenancy.enabled ? 'Its tenants are served this way from the next request.' : undefined}
          result={said && <Notice tone={said.tone}>{said.text}</Notice>}
          saveLabel={tenancy.enabled ? 'Save' : 'Turn on'}
          onSave={handleSave}
        />
      }
    >
      <SettingRow
        layout="stack"
        label="A tenant’s address"
        description="Any of these opens its pages; tick each your tenants may use."
      >
        <div className="flex flex-col gap-2">
          {ADDRESSINGS.map(entry => (
            <Checkbox
              key={entry.value}
              size="sm"
              name={`addressing-${entry.value}`}
              type="checkbox"
              checked={addressing.includes(entry.value)}
              onChange={handleAddressing(entry.value)}
              label={` ${entry.label(tenancy.spaceHost)}`}
            />
          ))}
        </div>
      </SettingRow>
      <SettingRow
        label="Only tenants"
        description="An address that names no tenant answers the 404, instead of this space’s own pages."
        htmlFor="tenancyRequired"
      >
        <div className="flex justify-end">
          <Switch id="tenancyRequired" name="tenancyRequired" size="sm" checked={required} onChange={handleRequired} />
        </div>
      </SettingRow>
      <SettingRow
        label="Their addresses serve"
        description="The draft while you build; a published environment once they are your customers."
        htmlFor="servesEnvironment"
      >
        <Select size="sm" id="servesEnvironment" name="servesEnvironment" value={environment} onChange={setEnvironment}>
          {ENVIRONMENTS.map(entry => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </Select>
        {environment && (
          <Input
            size="sm"
            name="servesRevision"
            type="number"
            min={1}
            value={revision}
            onChange={setRevision}
            placeholder="Revision — the latest published when empty"
            aria-label="Revision"
          />
        )}
      </SettingRow>
      <SettingRow layout="stack" label="Where they are kept">
        <StoreChoice
          what="tenants"
          kept={{ store: tenancy.store, credential: tenancy.credential }}
          value={where}
          onChange={setWhere}
        />
      </SettingRow>
    </ViewSection>
  );
};

export default TenancyForm;
