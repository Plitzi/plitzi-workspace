import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useMemo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import type { UrlTest } from '@plitzi/sdk-shared';

/** As many businesses as are listed to try the canvas as: past them, it is tried as one of the first. */
const LISTED = 100;

/**
 * The business the canvas is tried as, in a space that serves businesses: one of the draft's — never production's
 * customers — kept in the URL being tried (`urlTest.tenant`), and the last one picked remembered per space, so a
 * business's page opened again is drawn as the business it was.
 */
const useTriedBusiness = () => {
  const [[urlTest, declared]] = useBuilderStore(['urlTest', 'schema.settings.tenants']);
  const [, setUrlTest] = useBuilderStore('urlTest');
  const { webId } = useBuilderNetwork();
  const [remembered, setRemembered] = useStorage<Record<string, string | undefined>>('builder-state.tenants.tried', {});
  const { data, isLoading } = useGraphQL(
    declared === undefined ? null : 'SpaceTenants',
    result => result?.SpaceTenants.tenants,
    { environment: 'main', status: 'active', limit: LISTED }
  );
  const businesses = useMemo(() => data ?? [], [data]);
  const tried = urlTest?.tenant?.id;
  const kept = remembered[String(webId)];
  // The one a business's page is drawn as: the one picked last, while the draft still has it, else its first.
  const preferred = businesses.find(business => business.id === kept)?.id ?? businesses.at(0)?.id;

  /** The canvas tried as this business — remembered — or as none: the space's own address. */
  const tryAs = useCallback(
    (id: string | undefined) => {
      const picked = id === undefined ? undefined : businesses.find(business => business.id === id);
      if (picked) {
        setRemembered(state => ({ ...state, [String(webId)]: picked.id }));
      }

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
    [businesses, setRemembered, setUrlTest, webId]
  );

  return { declared: declared !== undefined, businesses, isLoading, tried, preferred, tryAs };
};

export default useTriedBusiness;
