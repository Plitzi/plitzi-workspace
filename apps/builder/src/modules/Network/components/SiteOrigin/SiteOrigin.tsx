import { SiteOriginContext } from '@plitzi/sdk-shared/react';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { siteAddressOf } from '../../helpers/siteAddress';
import useBuilderNetwork from '../../hooks/useBuilderNetwork';

import type { ReactNode } from 'react';

export type SiteOriginProps = { children?: ReactNode };

/**
 * Tells everything the builder draws of the space where its functions answer: on the space's address, not here. A host
 * that names no domain for its spaces serves them itself, and nothing is changed.
 */
const SiteOrigin = ({ children }: SiteOriginProps) => {
  const { spacesDomain } = useBuilderNetwork().server;
  const [permanentUrl] = useBuilderStore('schema.definition.permanentUrl');

  return (
    <SiteOriginContext value={spacesDomain && permanentUrl ? siteAddressOf(permanentUrl, spacesDomain) : ''}>
      {children}
    </SiteOriginContext>
  );
};

export default SiteOrigin;
