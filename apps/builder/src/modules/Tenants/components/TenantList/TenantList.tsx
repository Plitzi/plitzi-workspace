import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useMemo, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';
import ViewSection from '@pmodules/App/components/ViewSection';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { ENVIRONMENTS, isEnvironment, PAGE, STATUSES } from './helpers';
import NewTenant from '../NewTenant';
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

  const handleAdded = useCallback(() => {
    setAdding(false);
    void mutate();
  }, [mutate]);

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
  // Marked only while somebody waits: always marked, it asked for an answer nobody was waiting for.
  const waiting = data?.tenants.some(tenant => tenant.status === 'pending') ?? false;
  const filters = useMemo(
    () => STATUSES.map(option => (option.value === 'pending' ? { ...option, attention: waiting } : option)),
    [waiting]
  );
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
      {adding && <NewTenant contract={contract} environment={environment} onAdded={handleAdded} />}
      {!(none && status === 'all') && (
        <div className="px-5 py-3">
          <FilterChips label="Showing" options={filters} value={status} onChange={handleStatus} />
        </div>
      )}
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
