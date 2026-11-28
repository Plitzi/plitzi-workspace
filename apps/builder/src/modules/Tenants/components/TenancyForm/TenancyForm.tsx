import Badge from '@plitzi/plitzi-ui/Badge';
import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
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

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/**
 * How the space serves its businesses: how a request names one, whether a request that names none is served, and which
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
          ? 'Saved: its businesses are served this way from the next request.'
          : 'This space serves no businesses now. They are kept, and served again when you turn this on.'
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

  return (
    <ViewSection
      title="How they are reached"
      actions={
        <Badge intent={tenancy.enabled ? 'success' : 'warning'} size="xs" solid={false}>
          {tenancy.enabled ? 'On' : 'Off'}
        </Badge>
      }
    >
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
      <Checkbox
        size="sm"
        name="tenancyRequired"
        type="checkbox"
        checked={required}
        onChange={handleRequired}
        label=" Only businesses: an address that names none is the 404, not this space's own pages"
      />
      <div className="flex flex-wrap items-end gap-2">
        <Select
          size="sm"
          name="servesEnvironment"
          value={environment}
          onChange={setEnvironment}
          label="Their addresses serve"
        >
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
            label="Revision (none, the latest published)"
          />
        )}
      </div>
      <StoreChoice
        what="businesses"
        kept={{ store: tenancy.store, credential: tenancy.credential }}
        value={where}
        onChange={setWhere}
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={handleSave}>
          {tenancy.enabled ? 'Save' : 'Turn on'}
        </Button>
        {tenancy.enabled && (
          <Button size="sm" intent="secondary" onClick={handleTurnOff}>
            Turn off
          </Button>
        )}
      </div>
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
    </ViewSection>
  );
};

export default TenancyForm;
