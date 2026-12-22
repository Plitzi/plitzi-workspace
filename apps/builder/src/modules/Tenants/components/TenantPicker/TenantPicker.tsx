import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import useTriedTenant from '../../hooks/useTriedTenant';

export type TenantPickerProps = {
  /**
   * Where a tenant's pages are listed — the Pages panel's Tenants: the tenant they are drawn as, with no "none"
   * and no help line; a page of the space's own is drawn as none whatever is picked here.
   */
  compact?: boolean;
};

/**
 * The tenant the canvas is tried as, in a space that serves tenants (`useTriedTenant`): one of the draft's, or
 * none, the space's own address.
 */
const TenantPicker = ({ compact = false }: TenantPickerProps) => {
  const { declared, tenants, isLoading, tried, preferred, tryAs } = useTriedTenant();
  const handleChange = useCallback((id: string) => tryAs(id || undefined), [tryAs]);

  if (!declared) {
    return null;
  }

  // Where a tenant's pages are listed: one line at their indent — whom they are drawn as, and nothing else.
  if (compact) {
    return tenants.length === 0 ? (
      <span className="text-ui-fg-subtle py-1 pl-6 text-xs">
        No tenants in the draft yet. Add one in Settings → Tenants to see these pages as that tenant.
      </span>
    ) : (
      <div className="flex items-center gap-2 py-0.5 pl-6">
        <span className="text-ui-fg-subtle shrink-0 text-xs">Drawn as</span>
        <div className="min-w-0 grow">
          <Select
            size="xs"
            name="previewTenant"
            aria-label="See these pages as this tenant"
            value={tried ?? preferred ?? ''}
            onChange={handleChange}
            disabled={isLoading}
          >
            {tenants.map(tenant => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name}
              </option>
            ))}
          </Select>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <Select
        size="xs"
        name="previewTenant"
        label="Tenant"
        value={tried ?? ''}
        onChange={handleChange}
        disabled={isLoading}
      >
        <option value="">None (the space&apos;s own address)</option>
        {tenants.map(tenant => (
          <option key={tenant.id} value={tenant.id}>
            {tenant.name} · {tenant.slug}
          </option>
        ))}
      </Select>
      <span className="text-ui-fg-subtle text-xs">
        {tenants.length === 0
          ? 'No active tenants in the draft yet. Add one in Settings → Tenants to try the pages as that tenant.'
          : 'The canvas uses its colours and its tenant.* values, as its own pages do. These are the draft’s tenants, never your customers.'}
      </span>
    </div>
  );
};

export default TenantPicker;
