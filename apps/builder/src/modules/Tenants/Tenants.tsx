import { useCallback } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { checkTenantsContract } from '@plitzi/sdk-shared/tenants';
import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import PlanNotice from '@pmodules/Space/components/PlanNotice';

import DataKeyExport from './components/DataKeyExport';
import TenancyForm from './components/TenancyForm';
import TenantContract from './components/TenantContract';
import TenantList from './components/TenantList';

import type { SpaceTenancy } from '@plitzi/sdk-shared';

/**
 * One app, many tenants: what each may brand and the roles their people hold — the space's, in its
 * settings — how they are reached, and the tenants themselves, kept by the platform like the space's domains.
 */
const Tenants = () => {
  const [[declared]] = useBuilderStore(['schema.settings.tenants']);
  const checked = declared === undefined ? undefined : checkTenantsContract(declared);
  const contract = checked?.ok ? checked.contract : undefined;
  const { data: tenancy, mutate } = useGraphQL('SpaceTenancy', result => result?.SpaceTenancy);

  const handleSaved = useCallback(
    (next: SpaceTenancy) => mutate({ SpaceTenancy: next }, { revalidate: false }),
    [mutate]
  );

  return (
    <ViewPage
      title="Tenants"
      description="Serve many tenants from this space. Each has its own brand, people and address, and they all use the pages you build here."
    >
      <PlanNotice
        capability="tenants"
        meanwhile="Existing tenants keep working, but you cannot add new ones until then."
      />
      {checked && !checked.ok && <Notice tone="danger">{checked.problem}</Notice>}
      {/* Once it serves them, the tenants come first: they are what a person comes here for. */}
      {contract && tenancy?.enabled && <TenantList contract={contract} />}
      {contract && tenancy && <TenancyForm key={String(tenancy.enabled)} tenancy={tenancy} onSaved={handleSaved} />}
      <TenantContract key={contract ? 'declared' : 'none'} contract={contract} />
      {tenancy && (tenancy.store === 'database' || tenancy.accounts.store === 'database') && <DataKeyExport />}
    </ViewPage>
  );
};

export default Tenants;
