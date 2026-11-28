import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import TenantRow from '../TenantRow';

import type { Environment } from '@plitzi/sdk-shared';
import type { TenantsContract, TenantStatus } from '@plitzi/sdk-shared/tenants';

export type TenantListProps = {
  contract: TenantsContract;
};

const PAGE = 50;

/** Each environment keeps its own businesses: the draft's are what you try here, production's are your customers. */
const ENVIRONMENTS: { value: Environment; label: string }[] = [
  { value: 'main', label: 'The draft — what you try here' },
  { value: 'development', label: 'Development' },
  { value: 'staging', label: 'Staging' },
  { value: 'production', label: 'Production — your customers' }
];

const STATUSES: { value: TenantStatus | ''; label: string }[] = [
  { value: '', label: 'Every one' },
  { value: 'pending', label: 'Waiting for you' },
  { value: 'active', label: 'Served' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'rejected', label: 'Turned down' }
];

const isEnvironment = (value: string): value is Environment => ENVIRONMENTS.some(entry => entry.value === value);

const isStatus = (value: string): value is TenantStatus =>
  STATUSES.some(entry => entry.value !== '' && entry.value === value);

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/**
 * The businesses the space serves in one environment — each keeps its own — by address, a page at a time, those
 * waiting to be taken among them; and a new one, with its first owner invited by address. A business may also sign
 * itself up from the space's own pages, where the contract lets it, and the space's own people review it there too.
 */
const TenantList = ({ contract }: TenantListProps) => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const [after, setAfter] = useState<string | undefined>();
  const [environment, setEnvironment] = useState<Environment>('main');
  const [status, setStatus] = useState<TenantStatus | ''>('');
  const { data, isLoading, mutate } = useGraphQL('SpaceTenants', result => result?.SpaceTenants, {
    environment,
    limit: PAGE,
    ...(status ? { status } : {}),
    ...(after ? { after } : {})
  });
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [problem, setProblem] = useState('');

  const handleCreate = useCallback(async () => {
    const response = await mutateNetwork('SpaceCreateTenant', {
      environment,
      slug: slug.trim(),
      name: name.trim(),
      ownerEmail: ownerEmail.trim() || null
    });
    if (!response.success) {
      setProblem(messageOf(response.error, 'The business was not created.'));

      return;
    }

    setProblem('');
    setSlug('');
    setName('');
    setOwnerEmail('');
    await mutate();
  }, [environment, mutate, mutateNetwork, name, ownerEmail, slug]);

  const handleEnvironment = useCallback((value: string) => {
    if (isEnvironment(value)) {
      setEnvironment(value);
      setAfter(undefined);
    }
  }, []);

  const handleStatus = useCallback((value: string) => {
    setStatus(isStatus(value) ? value : '');
    setAfter(undefined);
  }, []);

  const handleNext = useCallback(() => setAfter(data?.next ?? undefined), [data?.next]);
  const handleFirst = useCallback(() => setAfter(undefined), []);

  return (
    <ViewSection title="Businesses">
      <div className="flex flex-wrap items-end gap-2">
        <Select size="sm" name="tenantsEnvironment" value={environment} onChange={handleEnvironment} label="In">
          {ENVIRONMENTS.map(entry => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </Select>
        <Select size="sm" name="tenantsStatus" value={status} onChange={handleStatus} label="Showing">
          {STATUSES.map(entry => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Input size="sm" name="tenantName" value={name} onChange={setName} label="Name" placeholder="Acme" />
        <Input size="sm" name="tenantSlug" value={slug} onChange={setSlug} label="Address" placeholder="acme" />
        <Input
          size="sm"
          className="grow"
          name="tenantOwner"
          type="email"
          value={ownerEmail}
          onChange={setOwnerEmail}
          label="Its owner (optional, invited)"
          placeholder="owner@acme.com"
        />
        <Button size="sm" onClick={handleCreate} disabled={slug.trim() === '' || name.trim() === ''}>
          Add business
        </Button>
      </div>
      {problem && <Notice tone="danger">{problem}</Notice>}
      {isLoading && <div className="text-ui-fg-subtle text-sm">Loading…</div>}
      {!isLoading && data?.tenants.length === 0 && !after && (
        <span className="text-ui-fg-subtle text-xs">
          {status ? 'None here.' : 'No business in this environment yet: add the first one above.'}
        </span>
      )}
      {data?.tenants.map(tenant => (
        <TenantRow key={tenant.id} tenant={tenant} contract={contract} environment={environment} onChanged={mutate} />
      ))}
      {(after || data?.next) && (
        <div className="flex gap-2">
          {after && (
            <Button size="xs" intent="secondary" onClick={handleFirst}>
              First page
            </Button>
          )}
          {data?.next && (
            <Button size="xs" intent="secondary" onClick={handleNext}>
              Next page
            </Button>
          )}
        </div>
      )}
    </ViewSection>
  );
};

export default TenantList;
