import { use, useMemo } from 'react';

import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { brandOf, checkTenantsContract, tenantCss, tenantFeaturesOf, tenantPlanOf } from '@plitzi/sdk-shared/tenants';

import type { ServerTenant } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type TenantPreviewProps = {
  children?: ReactNode;
};

/** The business the canvas is tried as (Variables → URL), as its pages read it — none, or a space serving none. */
const useTenantPreview = (): ServerTenant | undefined => {
  const [[urlTest, declared]] = useBuilderStore(['urlTest', 'schema.settings.tenants']);
  const tenant = urlTest?.tenant;

  return useMemo(() => {
    const checked = declared === undefined ? undefined : checkTenantsContract(declared);
    if (!tenant || !checked?.ok) {
      return undefined;
    }

    // Tried on its own plan: a field its plan holds back reads its default, as its pages do.
    const features = tenantFeaturesOf(checked.contract, tenant.plan);
    const plan = tenantPlanOf(checked.contract, tenant.plan);

    return {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      brand: brandOf(checked.contract, tenant.brand, features),
      ...(plan === undefined ? {} : { plan }),
      features
    };
  }, [declared, tenant]);
};

/**
 * The canvas drawn for one business of the space, as a page asked at its address is: the server's `tenant` — what the
 * `tenant` source, the head and every binding read — is the business tried. Nothing is published: it is the editor's,
 * like the rest of the URL it tries.
 */
const TenantPreview = ({ children }: TenantPreviewProps) => {
  const network = use(NetworkContext);
  const tenant = useTenantPreview();
  const value = useMemo(
    () => (tenant ? { ...network, server: { ...network.server, tenant } } : network),
    [network, tenant]
  );

  return <NetworkContext value={value}>{children}</NetworkContext>;
};

/**
 * The tried business's tokens over the space's, in the canvas's own document — the rules its pages carry after the
 * space's stylesheet (`tenantCss`, `<style data-plitzi-tenant>` on the server). Nothing for a brand that drives none.
 */
export const TenantPreviewStyle = () => {
  const [[declared]] = useBuilderStore(['schema.settings.tenants']);
  const tenant = useTenantPreview();
  const css = useMemo(() => {
    const checked = declared === undefined ? undefined : checkTenantsContract(declared);

    return tenant && checked?.ok ? tenantCss(checked.contract, tenant.brand) : '';
  }, [declared, tenant]);

  return css ? <style data-plitzi-tenant="">{css}</style> : null;
};

export default TenantPreview;
