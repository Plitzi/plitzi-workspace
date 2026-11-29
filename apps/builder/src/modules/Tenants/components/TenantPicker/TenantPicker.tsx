import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import useTriedBusiness from '../../hooks/useTriedBusiness';

export type TenantPickerProps = {
  /**
   * Where a business's pages are listed — the Pages panel's Businesses: the business they are drawn as, with no "none"
   * and no help line; a page of the space's own is drawn as none whatever is picked here.
   */
  compact?: boolean;
};

/**
 * The business the canvas is tried as, in a space that serves businesses (`useTriedBusiness`): one of the draft's, or
 * none, the space's own address.
 */
const TenantPicker = ({ compact = false }: TenantPickerProps) => {
  const { declared, businesses, isLoading, tried, preferred, tryAs } = useTriedBusiness();
  const handleChange = useCallback((id: string) => tryAs(id || undefined), [tryAs]);

  if (!declared) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1">
      <Select
        size="xs"
        name="previewTenant"
        label={compact ? 'Drawn as' : 'Business'}
        value={(compact ? (tried ?? preferred) : tried) ?? ''}
        onChange={handleChange}
        disabled={isLoading}
      >
        {!compact && <option value="">None — the space&apos;s own address</option>}
        {businesses.map(tenant => (
          <option key={tenant.id} value={tenant.id}>
            {tenant.name} · {tenant.slug}
          </option>
        ))}
      </Select>
      {(!compact || businesses.length === 0) && (
        <span className="text-ui-fg-subtle text-xs">
          {businesses.length === 0
            ? 'No business is served in the draft yet: add one in Settings → Tenants to try the pages as it.'
            : 'The canvas reads it as tenant.* and wears its colours, as a page at its address does. One of the draft’s businesses, never your customers’.'}
        </span>
      )}
    </div>
  );
};

export default TenantPicker;
