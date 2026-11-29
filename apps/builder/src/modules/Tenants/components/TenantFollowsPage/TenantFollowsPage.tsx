import { useEffect, useRef } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { pageAudienceOf } from '@plitzi/sdk-shared/tenants';

import useTriedTenant from '../../hooks/useTriedTenant';

/**
 * The canvas drawn for the site of the page open, in a space that serves tenants: a tenant's page as the tenant
 * picked last (or the draft's first), a page of the space's own as none — its own address. A page both share keeps what
 * was tried. Done as a page opens, never after: what is picked by hand on a page stays.
 */
const TenantFollowsPage = () => {
  const [[flat, pageFolders, currentPageId]] = useBuilderStore([
    'schema.flat',
    'schema.pageFolders',
    'navigation.currentPageId'
  ]);
  const { declared, tried, preferred, tryAs } = useTriedTenant();
  const page = Object.hasOwn(flat, currentPageId) ? flat[currentPageId] : undefined;
  const site = declared && page ? pageAudienceOf(page.attributes, pageFolders) : undefined;
  const followed = useRef<string | undefined>(undefined);

  useEffect(() => {
    // Once per page opened — and for a tenant's page, once there is a tenant to draw it as.
    if (!currentPageId || followed.current === currentPageId || (site === 'required' && preferred === undefined)) {
      return;
    }

    followed.current = currentPageId;
    if (site === 'required' && tried === undefined) {
      tryAs(preferred);
    } else if (site === 'none' && tried !== undefined) {
      tryAs(undefined);
    }
  }, [currentPageId, site, tried, preferred, tryAs]);

  return null;
};

export default TenantFollowsPage;
