import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { homeOfSite, inSite, isPagesSite } from '../components/AppDirectory/sites';

import type { PagesSite } from '../components/AppDirectory/sites';
import type { UrlTest } from '@plitzi/sdk-shared';

/**
 * The site of a space that serves businesses the pages are looked at in — its own, or its businesses' — the same in
 * the Pages panel and in the map of pages, and remembered per space. Nothing in a space that serves none.
 *
 * Choosing a site opens its home on the canvas, unless the page there is of that site already; choosing the space's own
 * leaves no business tried, so the canvas draws the space's own address.
 */
const usePagesSite = (): readonly [PagesSite | undefined, (site: PagesSite) => void] => {
  const [[tenants, flat, pageFolders, currentPageId]] = useBuilderStore([
    'schema.settings.tenants',
    'schema.flat',
    'schema.pageFolders',
    'navigation.currentPageId'
  ]);
  const navigate = useNavigate();
  const [, setUrlTest] = useBuilderStore('urlTest');
  const { webId } = useBuilderNetwork();
  const [sites, setSites] = useStorage<Record<string, PagesSite | undefined>>('builder-state.pages.site', {});
  const stored = sites[String(webId)];
  const site = tenants === undefined ? undefined : isPagesSite(stored) ? stored : 'space';

  const choose = useCallback(
    (next: PagesSite) => {
      setSites(state => ({ ...state, [String(webId)]: next }));
      const current = Object.hasOwn(flat, currentPageId) ? flat[currentPageId] : undefined;
      const home = current && inSite(current, pageFolders, next) ? undefined : homeOfSite(flat, pageFolders, next);
      if (home !== undefined) {
        void navigate(`/${home}`);
      }

      if (next === 'space') {
        setUrlTest(current => {
          if (!current?.tenant) {
            return current;
          }

          const { tenant: _left, ...rest }: UrlTest = current;

          return rest;
        });
      }
    },
    [setSites, setUrlTest, webId, flat, pageFolders, currentPageId, navigate]
  );

  return [site, choose] as const;
};

export default usePagesSite;
