import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { ENVIRONMENTS, isEnvironment, PAGE, STATUSES } from './helpers';
import TenantRow from '../TenantRow';

import type { StatusFilter } from './helpers';
import type { Environment } from '@plitzi/sdk-shared';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

export type TenantListProps = {
  contract: TenantsContract;
};

/**
 * The tenants the space serves in one environment — each keeps its own — a row each, a page at a time, narrowed by
 * where they stand; those waiting are answered from their row. A new one is added from the list's own header, with its
 * first owner invited by address. A tenant may also sign itself up from the space's own pages, where the contract lets
 * it, and the space's own people review it there too.
 */
const TenantList = ({ contract }: TenantListProps) => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const [after, setAfter] = useState<string | undefined>();
  const [environment, setEnvironment] = useState<Environment>('main');
  const [status, setStatus] = useState<StatusFilter>('all');
  const { data, isLoading, mutate } = useGraphQL('SpaceTenants', result => result?.SpaceTenants, {
    environment,
    limit: PAGE,
    ...(status !== 'all' ? { status } : {}),
    ...(after ? { after } : {})
  });
  const [adding, setAdding] = useState(false);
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
      setProblem(messageOf(response.error, 'The tenant could not be created.'));

      return;
    }

    setProblem('');
    setSlug('');
    setName('');
    setOwnerEmail('');
    setAdding(false);
    await mutate();
  }, [environment, mutate, mutateNetwork, name, ownerEmail, slug]);

  const handleEnvironment = useCallback((value: string) => {
    if (isEnvironment(value)) {
      setEnvironment(value);
      setAfter(undefined);
    }
  }, []);

  const handleStatus = useCallback((value: StatusFilter) => {
    setStatus(value);
    setAfter(undefined);
  }, []);

  const handleAdding = useCallback(() => setAdding(state => !state), []);
  const handleNext = useCallback(() => setAfter(data?.next ?? undefined), [data?.next]);
  const handleFirst = useCallback(() => setAfter(undefined), []);
  const none = !isLoading && data?.tenants.length === 0 && !after;

  return (
    <ViewSection
      id="tenant-list"
      title="Your tenants"
      description="Each environment has its own tenants. Use the draft’s to try things here. Production’s are your customers."
      rows
      actions={
        <>
          <Select
            size="xs"
            name="tenantsEnvironment"
            value={environment}
            onChange={handleEnvironment}
            aria-label="Environment"
          >
            {ENVIRONMENTS.map(entry => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
          <Button size="xs" iconPlacement="before" intent={adding ? 'secondary' : 'primary'} onClick={handleAdding}>
            <Button.Icon icon={adding ? 'fa-solid fa-xmark' : 'fa-solid fa-plus'} />
            {adding ? 'Cancel' : 'Add a tenant'}
          </Button>
        </>
      }
    >
      {adding && (
        <div className="bg-ui-raised flex flex-col gap-3 px-5 py-4">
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
              label="Its owner’s email (optional)"
              placeholder="owner@acme.com"
            />
            <Button size="sm" onClick={handleCreate} disabled={slug.trim() === '' || name.trim() === ''}>
              Add tenant
            </Button>
          </div>
          {problem && <Notice tone="danger">{problem}</Notice>}
        </div>
      )}
      <div className="px-5 py-3">
        <FilterChips label="Showing" options={STATUSES} value={status} onChange={handleStatus} />
      </div>
      {isLoading && <div className="text-ui-fg-subtle px-5 py-4 text-sm">Loading…</div>}
      {none && status !== 'all' && <div className="text-ui-fg-subtle px-5 py-4 text-sm">None here.</div>}
      {none && status === 'all' && (
        <EmptyState
          size="panel"
          icon="fa-solid fa-store"
          title="No tenants in this environment yet"
          description="Add the first one with Add a tenant, or let tenants sign up from your pages."
        />
      )}
      {data?.tenants.map(tenant => (
        <TenantRow key={tenant.id} tenant={tenant} contract={contract} environment={environment} onChanged={mutate} />
      ))}
      {(after || data?.next) && (
        <div className="flex gap-2 px-5 py-3">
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
