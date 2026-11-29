import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useEffect } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import type { UrlTest } from '@plitzi/sdk-shared';

/** As many businesses as a picker lists: past them, the canvas is tried as one of the first. */
const LISTED = 100;

export type TenantPickerProps = {
  /**
   * A business is always tried: none tried, the first of the draft's is — what the Pages panel's businesses' site does,
   * whose pages are drawn for one. Without one, the space's own address is a choice too.
   */
  required?: boolean;
};

/**
 * The business the canvas is tried as, in a space that serves businesses: one of the draft's — the businesses the
 * builder tries the space with, never production's customers — or none, the space's own address. Kept in the URL
 * being tried (`urlTest.tenant`), so a scenario remembers it with the rest.
 */
const TenantPicker = ({ required = false }: TenantPickerProps) => {
  const [[urlTest, declared]] = useBuilderStore(['urlTest', 'schema.settings.tenants']);
  const [, setUrlTest] = useBuilderStore('urlTest');
  const { data, isLoading } = useGraphQL(
    declared === undefined ? null : 'SpaceTenants',
    result => result?.SpaceTenants.tenants,
    { environment: 'main', status: 'active', limit: LISTED }
  );

  const handleChange = useCallback(
    (id: string) => {
      const picked = data?.find(tenant => tenant.id === id);
      setUrlTest(current => {
        const { tenant: _previous, ...rest }: UrlTest = current ?? { routeParams: {}, queryParams: {}, hostname: '' };

        return picked
          ? {
              ...rest,
              tenant: { id: picked.id, slug: picked.slug, name: picked.name, brand: picked.brand, plan: picked.plan }
            }
          : rest;
      });
    },
    [data, setUrlTest]
  );

  const first = data?.[0]?.id;
  const tried = urlTest?.tenant?.id;
  useEffect(() => {
    if (required && tried === undefined && first !== undefined) {
      handleChange(first);
    }
  }, [required, tried, first, handleChange]);

  if (declared === undefined) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1">
      <Select
        size="xs"
        name="previewTenant"
        label="Business"
        value={urlTest?.tenant?.id ?? ''}
        onChange={handleChange}
        disabled={isLoading}
      >
        {!required && <option value="">None — the space&apos;s own address</option>}
        {data?.map(tenant => (
          <option key={tenant.id} value={tenant.id}>
            {tenant.name} · {tenant.slug}
          </option>
        ))}
      </Select>
      <span className="text-ui-fg-subtle text-xs">
        {data?.length === 0
          ? 'No business is served in the draft yet: add one in Settings → Tenants to try the pages as it.'
          : required
            ? 'Its pages are drawn as this business’s: one of the draft’s, never your customers’.'
            : 'The canvas reads it as tenant.* and wears its colours, as a page at its address does. One of the draft’s businesses, never your customers’.'}
      </span>
    </div>
  );
};

export default TenantPicker;
